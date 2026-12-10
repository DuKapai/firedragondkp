const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "firedragondkp-build-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const files = {
    "index.html": "<h1>Website</h1>",
    "css/style.css": "body { color: red; }",
    "media/HeadSkin/player.png": "image fixture",
    "arena-war/index.html": "<meta http-equiv=\"refresh\" content=\"0;url=/#season-3\">",
    "arena-war/season-3/index.html": "<meta http-equiv=\"refresh\" content=\"0;url=/#season-3\">",
    "arena-war/dang-ky/index.html": "<meta http-equiv=\"refresh\" content=\"0;url=/#arena-registration\">",
    "arena-war/huong-dan/index.html": "<h1>Arena War guide</h1>",
    "scripts/arenawar-runtime-config.js": "window.ARENA_SUPABASE_RUNTIME_CONFIG = {};",
    "scripts/arenawar-config.js": "window.ARENA_SUPABASE_CONFIG = {};",
    "scripts/arenawar.js": "console.log('arena');",
    "scripts/arenawar-roster-snapshot.json": "{\"teams\":[]}",
    ".env": "PRIVATE_VALUE=not-for-publication",
    "angular-app/src/main.ts": "not the production website",
    "scripts/generate-arena-config.js": "not a browser script",
  };
  for (const [name, content] of Object.entries(files)) {
    const destination = path.join(root, name);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, content);
  }
  fs.copyFileSync(
    path.join(__dirname, "build-site.js"),
    path.join(root, "scripts", "build-site.js"),
  );
  return { root, files };
}

function build(root) {
  return spawnSync(process.execPath, [path.join(root, "scripts", "build-site.js")], {
    cwd: os.tmpdir(),
    encoding: "utf8",
  });
}

test("founder portrait and local media references resolve to existing assets", () => {
  const root = path.resolve(__dirname, "..");
  const mediaRoot = path.join(root, "media");
  const sourceFiles = ["index.html", "css/style.css", "css/arenawar-styles.css"];
  const mediaReference = /(?:\.\.\/)?media\/[A-Za-z0-9._/-]+/g;
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");

  assert.match(index, /class="main5_admins_img" src="media\/community\/people\/Dung\.jpg"/);

  for (const source of sourceFiles) {
    const sourcePath = path.join(root, source);
    const contents = fs.readFileSync(sourcePath, "utf8");
    for (const match of contents.matchAll(mediaReference)) {
      const assetPath = path.resolve(path.dirname(sourcePath), match[0]);
      assert.ok(
        assetPath.startsWith(`${mediaRoot}${path.sep}`),
        `${source} references a path outside media/: ${match[0]}`,
      );
      assert.ok(fs.existsSync(assetPath), `${source} references a missing asset: ${match[0]}`);
    }
  }
});

test("publishes browser assets unchanged without publishing private or build files", (t) => {
  const { root, files } = fixture(t);
  const result = build(root);
  assert.equal(result.status, 0, result.stderr);
  const output = path.join(root, "_site");
  for (const [name, content] of Object.entries(files)) {
    if (name === "index.html" || name.startsWith("css/") ||
        name.startsWith("media/") || name.startsWith("arena-war/") ||
        name.startsWith("scripts/arenawar")) {
      assert.equal(fs.readFileSync(path.join(output, name), "utf8"), content);
    } else {
      assert.equal(fs.existsSync(path.join(output, name)), false, name);
    }
  }
  assert.equal(fs.existsSync(path.join(output, "scripts", "build-site.js")), false);
});

test("rebuilds updated source and removes files left over from an earlier build", (t) => {
  const { root } = fixture(t);
  assert.equal(build(root).status, 0);
  fs.writeFileSync(path.join(root, "_site", "stale.txt"), "old deployment");
  fs.writeFileSync(path.join(root, "index.html"), "<h1>Updated</h1>");
  const result = build(root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(root, "_site", "index.html"), "utf8"), "<h1>Updated</h1>");
  assert.equal(fs.existsSync(path.join(root, "_site", "stale.txt")), false);
});

test("fails explicitly when a required runtime asset is missing", (t) => {
  const { root } = fixture(t);
  fs.unlinkSync(path.join(root, "scripts", "arenawar-runtime-config.js"));
  const result = build(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ENOENT/);
  assert.match(result.stderr, /arenawar-runtime-config\.js/);
  assert.doesNotMatch(result.stdout, /Built static website/);
  assert.equal(fs.existsSync(path.join(root, "_site")), false);
});

test("public roster snapshot contains only member display fields", () => {
  const snapshot = JSON.parse(
    fs.readFileSync(path.join(__dirname, "arenawar-roster-snapshot.json"), "utf8"),
  );
  assert.deepEqual(Object.keys(snapshot).sort(), ["teams", "updatedAt"]);
  assert.ok(snapshot.teams.length > 0);
  for (const team of snapshot.teams) {
    assert.deepEqual(Object.keys(team).sort(), ["members", "team_code", "team_name"]);
    assert.ok(team.members.every((member) => typeof member === "string"));
  }
});
