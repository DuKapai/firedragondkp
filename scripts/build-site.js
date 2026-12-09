const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "_site");
const sources = [
  "index.html",
  "css",
  "media",
  "arena-war",
  "scripts/arenawar-runtime-config.js",
  "scripts/arenawar-config.js",
  "scripts/arenawar.js",
  "scripts/arenawar-roster-snapshot.json",
];

for (const source of sources) {
  fs.statSync(path.join(root, source));
}

fs.rmSync(output, { recursive: true, force: true });
for (const source of sources) {
  const destination = path.join(output, source);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(path.join(root, source), destination, { recursive: true });
}

console.log("Built static website in _site.");
