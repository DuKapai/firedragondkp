
![Logo](https://imgur.com/VE1nWC7.png)


# FQQD's MCServer Website Template 1.0

A template for a modern looking website to promote your Minecraft server.

Written with HTML and a lot of CSS and the minimal usage of JavaScript.

Test it out: https://fqqd.github.io/MCServer-Web-Template/index.html


## Features

- Server adress copy button
- Modern design
- Discord server embed
- Team member cards
- Bedrock and Java IP cards
- Navbar
- Mobile support
- Simple Configuration
- Hover animations

## Production hosting: Cloudflare Pages

The canonical website is **https://firedragondkp.asia/**. The production source
is the root `index.html`, `css/`, `media/`, and the three Arena War browser
scripts, not `angular-app/`.

The intended deployment flow is:

```text
git push origin main -> Cloudflare Pages Git integration -> firedragondkp.asia
```

### One-time project setup

1. In Cloudflare **Workers & Pages**, choose **Create application > From Git
   repository > Continue with GitHub**. In **Create an app**, choose
   **Continue to Pages** under "Need to use the legacy Pages workflow?",
   then **Import an existing Git repository > Get started**. If the method
   selection is collapsed, go back to **Select a method** to find the Pages
   link. Use Git integration, not Direct Upload or a Workers deployment.
2. Authorize the Cloudflare GitHub app for `DuKapai/firedragondkp` and use:

   | Setting | Value |
   | --- | --- |
   | Project name | `firedragondkp` (or an available name; also update `wrangler.jsonc`) |
   | Production branch | `main` |
   | Automatic production deployments | Enabled |
   | Framework preset | None |
   | Root directory | Repository root (leave empty) |
   | Build command | `node --test scripts/build-site.test.js && node scripts/build-site.js` |
   | Build output directory | `_site` |
   | Environment variable | `NODE_VERSION=22` |

   The build needs no npm dependencies. `wrangler.jsonc` records the output
   directory; the Git connection and build command still need this dashboard
   setup. The GitHub Actions workflow only checks the build and no longer
   publishes a second website.
3. Deploy and verify the generated `pages.dev` site before changing live DNS.
   Check images, navigation, and the Arena War registration dialog without
   submitting test registrations to the production database.
4. In the same Cloudflare account that owns the DNS zone, open the Pages
   project's **Custom domains** and add `firedragondkp.asia`. The domain
   already uses Cloudflare nameservers, but the zone must belong to this
   account. If it belongs to the previous developer's account, first add the
   zone to your own account, review/import its DNS records, and change the
   nameservers at PikaMC to the new pair assigned by Cloudflare. Check DNSSEC
   and remove an old DS record at the registrar before changing nameservers,
   then enable DNSSEC again after activation. No registrar transfer is needed.
   If the zone is already in your account, keep its nameservers unchanged.
   Save the existing Vercel DNS records for rollback,
   then replace only the conflicting website records as prompted by Pages.
   Do not merely add a CNAME without associating the domain with the project.
5. Wait for the custom domain and HTTPS certificate to become active, then
   verify the site is served by Pages and matches the deployed Git commit.
   Keep the old hosting available until this succeeds.

### Serve only the canonical domain

After the custom domain works:

- Follow [Cloudflare's Bulk Redirect instructions](https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/)
  to redirect the actual `<project>.pages.dev` hostname to
  `https://firedragondkp.asia` with status **301**, preserving the query string
  and path suffix, enabling subpath matching and including subdomains. This
  also redirects deployment-specific URLs instead of exposing a second site.
- If `www.firedragondkp.asia` is used, configure its DNS/HTTPS and a redirect
  to the apex using [Cloudflare's www redirect guide](https://developers.cloudflare.com/pages/how-to/www-redirect/).
- In GitHub repository **Settings > Pages**, unpublish the existing GitHub
  Pages site. Removing its deploy workflow alone does **not** remove the
  already published `https://dukapai.github.io/firedragondkp/` site. Do not
  re-enable branch-based Pages publishing. The old URL should stop serving
  the website after unpublishing.
- Disconnect the old Vercel Git integration/project after successful cutover
  so pushes cannot keep publishing a separate copy there. This may require
  the owner of the previous hosting account.

For subsequent updates, push to `main` and check the Cloudflare deployment
result and commit SHA. Local edits or a local commit without a push do not
update production. A failed build must be fixed; it does not replace the last
successful deployment.

### Local build check

```sh
node --test scripts/build-site.test.js
node scripts/build-site.js
```

Only `_site/` is published. It is rebuilt from an explicit set of browser
assets; `.env`, Git metadata, Angular sources, tests, and build scripts are
not published. Do not use the repository root as the upload directory.

The build copies the existing public Supabase runtime configuration unchanged.
If that configuration changes, regenerate it as described below and commit
the generated browser file before pushing. No database migration is needed
just to change the website host.

## Arena War registration (Supabase)

The Season 3 registration form uses the existing `public.arena_teams` and
`public.arena_registrations` tables. Keep the Supabase Project URL and public
anon/publishable key in a local `.env` file (start from `.env.example`), then
run `node scripts/generate-arena-config.js` to generate
`scripts/arenawar-runtime-config.js`. That generated file is included in the
static-site deployment because a browser-based website needs the public anon
key to call Supabase. It is not a secret; never use a `service_role` key in
the frontend. `.env` remains ignored by Git.

The static build copies browser scripts from `scripts/` and site
stylesheets from `css/` to `_site/`. The separate Angular app keeps
its component styles under `angular-app/src/`.
The public anon key will be visible to visitors in browser requests, so
protect data with Row Level Security and column grants.

Before opening registration publicly, run these grants after creating the
tables and RLS policies. They remove any table-wide grants (including grants
inherited from `PUBLIC`), allow the site to read team names and approved
Minecraft usernames, and allow visitors to insert registration fields only.
RLS must still enforce that inserted registrations have `status = 'PENDING'`.

```sql
revoke select on public.arena_teams from public, anon, authenticated;
grant select (id, team_code, team_name)
on public.arena_teams to anon, authenticated;

revoke select, insert on public.arena_registrations
from public, anon, authenticated;

grant select (minecraft_username, team_id, status, created_at)
on public.arena_registrations to anon, authenticated;

grant insert (minecraft_username, discord_username, phone_number, team_id, status)
on public.arena_registrations to anon, authenticated;
```

To check registrations in every status and show the appropriate message, create
this RPC in Supabase. It returns only the matching team name and registration
status (not the registrant's phone number or Discord name). Because it accepts
a public username lookup, visitors can check whether a guessed Minecraft name
is registered, which team it chose, and whether it is pending/approved/rejected.

```sql
drop function if exists public.lookup_arena_registration_team(text);

create or replace function public.lookup_arena_registration_team(
  p_minecraft_username text
)
returns table (team_name text, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.team_name::text, r.status::text
  from public.arena_registrations as r
  join public.arena_teams as t on t.id = r.team_id
  where p_minecraft_username is not null
    and length(btrim(p_minecraft_username)) between 1 and 100
    and lower(btrim(r.minecraft_username)) = lower(btrim(p_minecraft_username))
  order by r.created_at asc
  limit 1;
$$;

revoke all on function public.lookup_arena_registration_team(text) from public;
grant execute on function public.lookup_arena_registration_team(text)
to anon, authenticated;

notify pgrst, 'reload schema';
```

Keep the database unique constraint as the final protection against concurrent
submissions. To reject usernames that differ only by case or surrounding
spaces, also run:

```sql
create unique index if not exists idx_arena_registrations_username_ci
on public.arena_registrations (lower(btrim(minecraft_username)));
```

If this index cannot be created, first resolve any existing usernames that
become duplicates after trimming and ignoring case.

When a username already has a registration, the form uses its status to explain
whether it is awaiting review, approved, or rejected, and does not insert
another row.

The Season 3 team cards open a registration dialog for the selected team. The
form requires a Minecraft username, Discord username, and contact phone number;
the user must also select a team by opening the form from a team card. The
phone field accepts a 10-digit Vietnamese number starting with `0` or an
international number in `+` country-code format. Valid numbers are normalized
to international format before storage. The website submits new rows as `PENDING` and
only requests Minecraft usernames and team IDs for approved rows. An admin can
approve or reject a registration by changing its `status` to `APPROVED` or
`REJECTED` in the Supabase Table Editor. The public team list refreshes every
minute. This integration does not add an admin login/dashboard; approval is
done in Supabase.


## FAQ

#### How do I personalize this website?

To edit this website, simply fork the repository and edit "index.html" and
"css/style.css".
Reading through the code should be enough to understand what you are able to edit.

#### How do I make the Discord Embed work?

-  Go to Discord Server Settings
- "Widget"
- Enable Server Widget
- Select an Invite Channel (e.g. the main chat)
- Manually copy ONLY THE LINK ("https://discord.com/widget?id=[SERVER-ID]&theme=dark")
- Replace the imgur link in the Discord Section with the Discord Widget link

#### Where can I host this website?

I recommend hosting the website on your own Linux VServer with Caddyserver, but if you need to have a free hosting service, I recommend Neocities or GitHub Pages.

#### Why would I need such a website?

This website can help to provide additional information about your Minecraft Server and get people to join it.

#### Can I use this freely without copyright?

You can use and edit the website as much as you want, as long as the "Made by FQQD 2023" stays on the bottom of the site unchanged.

## Screenshots

![App Screenshot](https://imgur.com/zOqKk56.png)


![App Screenshot](https://imgur.com/Th7NzCh.png)


![App Screenshot](https://imgur.com/dhUnvAK.png)


![App Screenshot](https://imgur.com/hgX2Ztd.png)


![App Screenshot](https://imgur.com/aSpvshJ.png)


![App Screenshot](https://imgur.com/v01GJAw.png)


## Usage/Examples

![App Screenshot](https://imgur.com/8ic4MS7.png)

## Authors

- [@FQQD](https://fqqd.de)
- Originally made for [@HerrFisch](https://www.github.com/HerrFisch)


## Lastly...
If you have any further question or want to help and contribute, the best ways to do this are
- Creating an [issue report](https://github.com/FQQD/MCServer-Web-Template/issues)
- Joining [my discord](https://dc.fqqd.de) and asking for help

Here's a cookie for reading this far: 🍪
