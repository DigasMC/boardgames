# Tablist — Tabletop Collection Tracker

Next.js app for personal board game collections, local gaming sessions, scores, and filtered/random game picking — backed by Supabase and BoardGameGeek XML API2. UI based on the Google Stitch project **Tabletop Collection Tracker**.

## Features

- Auth (Supabase email/password + Google Sign-in)
- Collection CRUD via BGG search + cached game metadata
- Import owned games from a public BoardGameGeek collection (profile)
- Filters (# players, play time, category), sorting (name, most played, weight, BGG score) + random pick
- Sessions with players and score tracking; duplicate a session with the current date and time
- Stitch-inspired “Tablist” design system

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind CSS v4
- Supabase (Auth + Postgres + RLS)
- BoardGameGeek XML API2 (`/xmlapi2/search`, `/xmlapi2/thing`, `/xmlapi2/collection`)
- Vercel hosting

## Setup

1. **Install**

```bash
npm install
```

2. **Environment** — copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Recommended | Server-only; session writes and account deletion (Supabase → Settings → API → service_role) |
| `BGG_API_KEY` | **Yes** | BoardGameGeek Application Token (`Authorization: Bearer …`). Required — XML API2 returns 401 without it. Create at [boardgamegeek.com/applications](https://boardgamegeek.com/applications) after app approval. |

3. **Database** — schema is already applied on Supabase project `boardgames-vault`. For a new project, run the SQL in `supabase/migrations/` (including `bgg_username` on profiles), or use Supabase MCP `apply_migration`.

4. **Auth** — in Supabase Dashboard → Authentication:
   - Enable **Email** provider. For local testing you may disable “Confirm email”.
   - Enable **Google** provider (Client ID + Secret from a Google Cloud OAuth Web client). Authorized redirect URI for the OAuth client: `https://xsveiryoqitarwgtizim.supabase.co/auth/v1/callback`.
   - Under URL configuration, allow app redirects: `http://localhost:3000/auth/callback` and your production `https://<domain>/auth/callback`.

5. **Run**

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the landing page; sign in at `/login` to reach the app.

## Routes

| Path | Description |
|---|---|
| `/` | Landing page |
| `/login`, `/auth/signup` | Auth (`/auth/login` redirects to `/login`) |
| `/collection` | My Collection (Stitch-based UI) |
| `/games/[id]` | Game details, start session, per-game history |
| `/games/add` | BGG search + add to collection |
| `/sessions` | Recent sessions |
| `/sessions/new` | Create session |
| `/sessions/[id]` | Session detail + scores |
| `/profile` | Display name, BGG import, Agents (MCP PAT + Connect) |
| `/u/[username]` | Profile page: public to anyone; private to owner and accepted friends |
| `/api/bgg/search`, `/api/bgg/thing` | Server-side BGG proxy |
| `/api/bgg/files` | Community file metadata (rulebooks) + cache |
| `/api/bgg/import-collection` | Import owned games from a BGG username |
| `/api/collection` | Collection list / add / remove (Bearer PAT/JWT) |
| `/api/collection/random` | Filtered random pick + `tablist.random_game_reel` UI |
| `/api/collection/random/spin` | Animated SVG stand-in for chat hosts |
| `/reel/spin` | Cover reel page for chat deep-links |
| `/api/sessions` | Sessions CRUD + scores (+ `q` / `latest` for agents) |
| `/api/sessions/first-player` | Ephemeral first-player pick |
| `/api/tokens` | Personal access tokens for MCP |
| `/api/mcp` | Hosted Streamable HTTP MCP (Bearer `tab_…`) |
| `/api/me` | Auth + profile summary for MCP |
| `/api/profile` | Update display name / BGG username |
| `/api/users/[username]` | Profile, collection, and play stats when the viewer is allowed |
| `/api/users/search` | Signed-in friend search |

### Tablist MCP

**Recommended (no install):** create a `tab_…` PAT under **Profile → Agents**, then connect remote MCP:

- URL: `https://www.tablist.app/api/mcp` (use **www** — apex redirects break some clients)
- Header: `Authorization: Bearer tab_…`

Claude.ai: Customize → Connectors → custom connector → No sign-in → Required header `authorization`.  
Cursor: paste the same URL + Bearer header into MCP settings (or use **Copy prompt for agent** on Profile).

**Local stdio** (only if the host has no remote MCP): see `packages/mcp-server` README.

PAT migrations `api_tokens` / `create_session_pat_host` are applied on project `xsveiryoqitarwgtizim`.

## Schema (summary)

- `profiles` ← `auth.users` (display name, optional `bgg_username`, avatar; trigger creates profile + default collection)
- `games` — cached BGG metadata (`bgg_id` unique; optional `bgg_files` community file cache)
- `collections` / `collection_items`
- `sessions` / `session_games` / `session_players` / `session_scores`
- `filter_presets` (optional presets table)
- RLS: users only access their own rows; `games` readable/writable by authenticated users for cache upserts

## Design assets

Stitch exports live in `design/stitch/`:

- `DESIGN.md` — design tokens
- `html/` — screen HTML
- `screenshots/` — PNGs
- `manifest.json` — screen index

## Deploy (Vercel)

Existing Vercel project: `boardgames` (`prj_bB5F5dsKYx6vAdf46NlUiWWjfYbf`), linked to `DigasMC/boardgames`.

1. Commit and push this branch to `master` (or open a PR) — Vercel deploys from GitHub.
2. In the Vercel project settings, add env vars:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `BGG_API_KEY` (required Application Token)
3. In Supabase Auth → URL configuration, add the Vercel domain to Site URL / Redirect URLs.

Local CLI deploy also works after `npx vercel login` + `npx vercel link` + `npx vercel env pull`.

> Note: anonymous/`--temporary` CLI deploys are blocked for Edge middleware and older Next.js CVEs; use the linked Git project or an authenticated CLI session.

## BGG notes

Per [BGG XML API terms](https://boardgamegeek.com/wiki/page/BGG_XML_API2): requests are made by our servers, results are cached, and we keep outbound call volume low.

- **Server-side only** — browsers call our `/api/bgg/*` and `/api/collection` routes; never `boardgamegeek.com/xmlapi2`. `BGG_API_KEY` stays on the server.
- **XML response cache** — outbound XML is wrapped in Next `unstable_cache` (search 24h, thing 7d, collection 1h) so repeat queries reuse cached bodies.
- **Durable game metadata** — full `/thing` data is stored in Supabase `games` after first fetch; add/import/`/api/bgg/thing` read that table before hitting BGG.
- **Search minimization** — search thumbnails prefer `games` image URLs; BGG `/thing` runs only for IDs still missing media (batched ≤20). Pagination reuses the cached `/search` XML.
- **Community rules files** — game detail loads file *metadata* from the unofficial Geekdo JSON API (`api.geekdo.com/api/files`), caches it on `games.bgg_files` (7d), and links out to BGG file pages. We do **not** download, proxy, or host PDFs. Fetches are lazy (per game open), not bulk on collection import.
- Retries on HTTP 202/429; identifying `User-Agent`.
- Cover images may load from BGG’s CDN (`cf.geekdo-images.com`) in the browser — that is separate from the XML API.
- Profile import uses `/xmlapi2/collection?own=1` and merges into the user’s collection (no deletes). The BGG collection must be publicly visible.
- Do not commit API keys; use env vars only.
