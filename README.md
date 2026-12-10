
![Logo](https://imgur.com/VE1nWC7.png)


# FQQD's MCServer Website Template 1.0

A template for a modern looking website to promote your Minecraft server.

Written with HTML and a lot of CSS and the minimal usage of JavaScript.

Test it out: https://fqqd.github.io/MCServer-Web-Template/index.html


## Features

- Server adress copy button
- Modern design
- Community information section
- Team member cards
- Bedrock and Java IP cards
- Navbar
- Mobile support
- Simple Configuration
- Hover animations

## Production hosting: GitHub Pages

The canonical website is **https://firedragondkp.asia/**. The production source
is the root `index.html`, `css/`, `media/`, and the three Arena War browser
scripts, not `angular-app/`.

The deployment flow is:

```text
git push origin main -> GitHub Actions -> GitHub Pages -> firedragondkp.asia
```

DNS stays in the existing PikaMC panel; no nameserver or registrar transfer
is needed. Cloudflare Pages was evaluated, but its apex-domain setup requires
the DNS zone in the same Cloudflare account as the Pages project. GitHub Pages
works with the DNS-record access already available for this domain.

### Arena War links

The Arena War short links are published with the static site:

- `https://firedragondkp.asia/arena-war/` — current Arena War season
- `https://firedragondkp.asia/arena-war/season-3/` — Season 3
- `https://firedragondkp.asia/arena-war/dang-ky/` — Season 3 team selection and registration
- `https://firedragondkp.asia/arena-war/huong-dan/` — beginner-friendly participation guide

The first three paths redirect to the relevant section of the single-page site.
The registration link opens the Season 3 team cards; participants choose a
team before opening its registration form. Direct hash navigation activates
the Arena War page and the requested season. The guide is a standalone page
with links to the event. Update the `arena-war/` pages and the
static build allowlist together when adding or changing public links.

### One-time domain setup

1. In GitHub **Profile settings > Pages**, verify `firedragondkp.asia` using
   the DNS TXT record GitHub supplies. Keep this record after verification
   to protect the domain against another GitHub account claiming it.
2. In `DuKapai/firedragondkp` **Settings > Pages**, set **Source** to
   **GitHub Actions**, not **Deploy from a branch**. The
   `.github/workflows/deploy-pages.yml` workflow tests and builds `_site`
   with Node.js 22, then publishes only that artifact. Pull requests run the
   checks but cannot deploy. The build needs no npm dependencies.
3. Set **Custom domain** to `firedragondkp.asia` and save it before pointing
   DNS to GitHub. With the Actions publishing source, a repository `CNAME`
   file is not required.
4. In PikaMC **Ten mien cua ban > FiredragonDKP.asia > Nang cao**, replace
   only the website records with the following DNS-only records:

   | Type | Name | Value |
   | --- | --- | --- |
   | CNAME | `@` | `dukapai.github.io` |
   | CNAME | `www` | `dukapai.github.io` |

   PikaMC's existing Cloudflare DNS uses
   [CNAME flattening at the apex](https://developers.cloudflare.com/dns/cname-flattening/).
   Its apex CNAME therefore resolves to GitHub Pages A/AAAA addresses, like
   an ALIAS record. Edit the existing CNAME targets in place; do not add
   conflicting apex A records or include `/firedragondkp` in either target.
   Keep Cloudflare proxying disabled so GitHub can validate DNS and HTTPS.

   The previous apex and `www` CNAME target was
   `e0984be80ea5ba5b.vercel-dns-017.com`. Keep that value for rollback until
   HTTPS and the published source have been verified.

   **Preserve the Minecraft records and hosting attachments:**

   | Type | Name | Value |
   | --- | --- | --- |
   | CNAME | `blood` | `photon.pikamc.vn` (DNS only) |
   | SRV | `_minecraft._tcp.blood` | `0 0 25566 photon.pikamc.vn` |
   | SRV | `_minecraft._tcp` | `10 5 27501 hyper.pikamc.vn` |

5. Wait for GitHub's DNS check and HTTPS certificate, then enable
   **Enforce HTTPS**. Verify the apex site, `www` redirect, images,
   navigation, and Arena War dialog without submitting test registrations
   to the production database. DNS propagation and certificate issuance
   can take up to 24 hours; keep the old hosting available during cutover.

See GitHub's [custom domain setup](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
and [domain verification](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)
documentation for the current provider instructions.

### Keep one public website

- GitHub Pages must stay published: it now hosts the canonical domain.
  `https://dukapai.github.io/firedragondkp/` and
  `https://www.firedragondkp.asia/` redirect to `https://firedragondkp.asia/`.
- The earlier `firedragondkp.pages.dev` project is not the production host.
  Cloudflare Bulk Redirects now sends its production and preview URLs to the
  canonical domain, preserving paths and query strings. Automatic production
  and preview branch deployments are disabled for that project.
  `wrangler.jsonc` only describes that earlier Cloudflare project.
- After cutover, the website DNS no longer points to Vercel. Removing the
  old Vercel project or its Git integration requires access to its owner's
  account and is separate from changing these DNS records.

For subsequent updates, push to `main` and check the **Deploy static site to
GitHub Pages** workflow result and commit SHA. Local edits or a local commit
without a push do not update production. A failed build must be fixed; it
does not replace the last successful deployment.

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

### Media asset layout

Keep browser assets grouped under `media/`: `branding/`, `arena-war/teams/`,
`community/people/`, `community/contact/`, `features/`, and `ui/`. The static
build publishes the tree unchanged; the build tests check that HTML and CSS
media references resolve to existing files.

## Arena War registration (Supabase)

The Season 3 registration form uses the existing `public.arena_teams` and
`public.arena_registrations` tables. Keep the Supabase Project URL and public
anon/publishable key in a local `.env` file (start from `.env.example`), then
run `node scripts/generate-arena-config.js` to generate
`scripts/arenawar-runtime-config.js`. That generated file is included in the
static-site deployment because a browser-based website needs the public anon
key to call Supabase. It is not a secret; never use a `service_role` key in
the frontend. `.env` remains ignored by Git.

The site also publishes `scripts/arenawar-roster-snapshot.json` as a read-only
fallback. It contains only approved Minecraft usernames and team codes. If the
Supabase API is unavailable, the page displays this dated snapshot and keeps
registration disabled until the live API is reachable. Refresh the snapshot
after approving registrations so the fallback stays current.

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
status (not the registrant's private contact details). Because it accepts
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
form requires a Minecraft username and contact phone number;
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
- Asking for help by creating an issue report

Here's a cookie for reading this far: 🍪
