# MoT+++ Site Architecture

> Single source of truth for how motplusplusplus.com works.
> Audited 2026-06-11 against live Sanity data and the production site.
> Reconciled 2026-06-13 with the post-matchParts codebase (name-matching deleted, refs-only linking).
> **Read this in full before changing profiles, events, profile↔event linking, Sanity schema, or routing.**

---

## 1. System overview

| Layer | Technology | Where |
|---|---|---|
| Frontend | Next.js (App Router), **static export** (`output: "export"`, `trailingSlash: true`, unoptimized images) | `app/`, builds to `out/` |
| Hosting | Cloudflare **Worker** (`worker.js`) with an `[assets]` binding serving `out/` | `wrangler.toml`, account `f2a86349…` (see dashboard) |
| Domains | `motplusplusplus.com` + `www.` (custom domains on the Worker), plus `motplusplus-site.motplusplusplus.workers.dev` | `wrangler.toml` routes |
| CMS | Sanity, project `t5nsm79o`, dataset `production` | Studio repo: `~/Documents/motplus-sanity` (live: studio.motplusplusplus.com — see §11) |
| Images | Cloudflare R2 bucket `mot-assets` (MoT+++ account, same as Workers) | public URL `https://pub-136b7c559e56403eb674c24e717611c6.r2.dev` |
| Legacy data | `events-data.json`, `artists-data.json`, `studios-data.json` | repo root |

**Critical hosting detail — asset-first routing.** `wrangler.toml` does not set
`run_worker_first`, so Cloudflare serves a matching static asset **before**
`worker.js` ever executes. Worker code (all the 301 redirects below) only runs
for paths with **no** matching file in `out/`. Consequence: a static page at a
path "shadows" any worker redirect for that exact path. This is why
`/residents/` serves the static redirect stub (soft redirect) while
`/residents/anything-else/` gets the worker's 301.

**There is no server runtime.** Every page is HTML generated at build time.
All Sanity fetching happens during `npm run build`. Nothing on the live site
talks to Sanity at request time.

### Deploy pipeline

1. `npm run build` (= `next build --webpack`) → static export to `out/` (fails
   without `NEXT_PUBLIC_MAPBOX_TOKEN`, kept in `.env.local`). **Must use
   webpack** — Turbopack (the Next.js 16 default for `next build`) does not
   inline `NEXT_PUBLIC_*` env vars at build time; see §9.5.
2. `npm run deploy` → `predeploy` token check → `wrangler deploy` →
   `verify-deploy` (checks large JS chunks are actually served — Workers
   Assets has a known bug silently 404ing files >500KB; this broke the museum
   map twice).
3. GitHub Action `.github/workflows/deploy.yml`: **push trigger is disabled**;
   it fires on `workflow_dispatch` / `repository_dispatch` only. It checks out
   `origin/main`, validates Sanity images, builds, deploys.

**The deploy-reversion hazard:** external automation periodically fires the
workflow. If a local `wrangler deploy` shipped commits that were never pushed
to `origin/main`, the next workflow run silently reverts the live site to the
older `origin/main` state. This has happened (pages disappeared — e.g.
`/afarm/retreat` vanishing was this, not a routing bug). **Every deploy must
be preceded by commit + push to `origin/main`.** `npm run deploy` does not yet
enforce this mechanically; it should be extended to refuse when the tree is
dirty or the branch is ahead of/behind `origin/main`.

---

## 2. Route map

### Static routes (one `page.tsx` each)

```
/            /about        /advisory      /collective    /contact
/contemporary /directexperience /museum   /museum/inquire /performance
/press       /search       /sound        /trash
/events      /profiles     /studios
/afarm       /afarm/apply  /afarm/hotel   /afarm/retreat  /afarm/studios
/afarm/track-record  ← funder-facing record; filters in the URL (?country=CH&role=resident&year=2019&q=); country matches nationality only
/residents   ← stub only: server redirect() to /profiles (meta-refresh in static export)
```

### Dynamic routes and their `generateStaticParams` sources

| Route | Slug source |
|---|---|
| `/events/[slug]` | union of Sanity event slugs (`active == true`) + `events-data.json` slugs, **minus** `BIO_SLUGS` (bio entries are not built as events) |
| `/profiles/[slug]` | union of `artists-data.json` slugs + `BIO_SLUGS` stubs + Sanity artist slugs (`getArtistSlugs()` ∪ `getAllSanityArtistSlugs()`) |
| `/studios/[slug]` and `/afarm/studios/[slug]` | Sanity `afarmHost` slugs (12 docs) |

Coverage is correct: every profile/event/studio that any page links to is
generated. (Verified 2026-06-11; the past disappearance of `/afarm/retreat`
was the deploy-reversion problem above, not a `generateStaticParams` gap.)

### Redirects

**worker.js** (runs only when no static asset matches — see §1):

1. `/events/[slug]` for 94 hardcoded legacy "introducing resident X" slugs
   (`EVENT_TO_PROFILE_SLUGS`) → 301 `/profiles/[slug]/`. These are old event
   URLs still indexed by search engines.
2. `/residents/*` → 301 `/profiles/*`
3. `/artists/*` → 301 `/profiles/*`
4. Old WordPress URLs `/YYYY/MM/DD/slug` → 301 `/events/slug`

**`public/_redirects`** (processed by the assets layer): favicon rewrite, and
studio rename `saola-dalat` → `curu`.

**Naming history:** the canonical artist page namespace is `/profiles/[slug]`.
It was `/residents/`, then `/artists/`, then `/profiles/` (commit `ab9e70c`).
`app/residents/page.tsx` survives as a redirect stub; `app/artists/` and
`app/residents/[slug]/` were deleted. No internal links to the legacy paths
remain in `app/` or `components/` (verified by grep). Minor wart: because of
asset-first routing, the exact path `/residents/` is a soft (meta-refresh)
redirect, not a 301 — deleting the stub would make the worker's 301 take over.

---

## 3. Data layer

### Sources of truth

| Data | Primary | Supplement | Counts (2026-06-11) |
|---|---|---|---|
| Events | Sanity `event` | `events-data.json` fills events not yet migrated | 216 active in Sanity (57 of them bio pages); 339 in JSON; **134 JSON-only, of which 82 are real publicly-listed events** (mostly pre-2020 a.Farm / performance plus 2018–19) |
| Artists | Sanity `artist` | `artists-data.json` (133 entries) supplies artists not in Sanity **and** the flags `resident` / `studioHost` / `curator` / `collective` / `performancePlus`, which Sanity doesn't model | 219 active in Sanity |
| Studios | Sanity `afarmHost` (12 docs) | `studios-data.json` supplies fields Sanity doesn't store: `hostSlug`, `locationKeywords`, `portraitPairs`, walkthrough `videoUrl`; also used **directly** (sync, no Sanity) by the `/afarm/*` pages via the `allStudios` export | |
| Museum / Trash | Sanity only (`museumLocation`, `trashItem`) | — | |

### Where the canonical Sanity schemas live

`~/Documents/motplus-sanity/schemaTypes/` (the Studio repo) — six types:
`event`, `artist`, `afarmHost`, `museumLocation`, `trashItem`, `inquiry`.
The site repo's `sanity-schemas/` folder (a stale partial copy of two of the
six types) was deleted (2026-06-12) — see §8 for the full schema reference,
cross-referenced against `lib/sanity.ts`.

### The merge pattern (used identically in every context)

```
sanity = await getAllX()                  // Sanity wins
sanitySlugs = new Set(sanity.map(slug))
jsonOnly = jsonData.filter(e => !sanitySlugs.has(e.slug))
all = [...sanity, ...jsonOnly]            // JSON fills gaps only
```

Used in: events listing (`app/events/page.tsx`), event detail
(`app/events/[slug]/page.tsx`), profiles listing (`app/profiles/page.tsx`),
search. On slug collision Sanity always wins; the JSON entry is ignored
*except* for images (below).

### Event image assembly (`toSanityEvent` in `lib/sanity.ts`)

Per event, images = `uploadedImages` (Sanity assets) + `legacyImageUrls`
(R2 URLs stored in Sanity) + `events-data.json` images for the same slug —
junk-filtered against `JUNK_STEMS` (logos/brand files), merged across
duplicate slugs via `SLUG_ALIASES`, then deduplicated by URL **and** filename
(same photo in EN/VN R2 folders). The junk-filename list is duplicated in
three places (`lib/sanity.ts`, `app/events/[slug]/page.tsx`,
`app/profiles/[slug]/page.tsx`) — keep in sync or extract.

### Known merge weaknesses

- **JSON-only events are archived (resolved).** All 82 public JSON-only events
  were migrated into Sanity with `artists[]` refs (commit `6a0524e`).
  `toEventFromJson` still hardcodes `artists: []`, but `events-data.json` is now
  an archive / legacy-image source only, so this no longer affects linking (§4).
- **Sanity client unified (resolved).** Every build-time query uses the non-CDN
  `buildClient`; only `MuseumMap.tsx`'s runtime fetch uses the CDN
  `sanityClient` (commit `44df4f3`; §6 issue 4).
- **Profiles listing vs. profile pages disagree on sources.** Detail pages
  build for `artists-data.json ∪ BIO_SLUGS ∪ Sanity`, but the listing only
  shows `Sanity ∪ artists-data.json`. A `BIO_SLUGS` entry in neither source
  would get an orphan page that exists but is unlisted. The one instance of
  this (`pug-alex-williams`) is resolved: `lib/artists.ts` excludes it via
  `CONSOLIDATED_BIO_SLUGS`, and `worker.js` 301s `/profiles/pug-alex-williams`
  → `/profiles/alex-williams/` (its canonical profile).
- **Resident-status logic is split:** the listing treats JSON `resident: true`
  as authoritative ("Sanity `isAfarmResident` is often not set") and overlays
  the `HOSTING_SLUGS` set in `lib/badges.ts` (which duplicates the
  hosting-artist list in CLAUDE.md and `studios-data.json`).
- Next.js caches Sanity responses in `.next/cache` between builds —
  `rm -rf .next && npm run build` after significant Sanity content changes.

---

## 4. Profile ↔ event linking

Linking is now **entirely via explicit Sanity references**. The legacy
name-matching layer was **deleted** (commit `b75bc83`, 2026-06-12) once the
JSON-only event migration (§3) gave every public event a home in Sanity with
populated `artists[]` refs. `matchParts`, `MATCH_BLOCKLIST`,
`SINGLE_NAME_WHITELIST`, and `getRelatedResidents` / `getRelatedEvents` /
`getArtistEvents` no longer exist anywhere in the codebase.

### How linking works now

The `event` schema has an `artists[]` array of references to `artist` docs.

- **Event page → profiles:** `event.artists`, dereferenced in `EVENT_FIELDS`
  to `{_id, name, "slug": slug.current}`.
- **Profile page → events:** `getEventsByArtistRef(artistId)` — GROQ
  `*[_type == "event" && active == true && !isBioPage && references($artistId)]`,
  ordered by `dateISO desc`.
- **MoTsound editions** (badge input, §5): `getMotsoundPerformerEditions()`
  derives performer → edition numbers from the `artists[]` refs on
  `mot-sound-*` events.

There is no name normalization, blocklist, or whitelist in the linking path.
`stripDiacritics` survives in `lib/events.ts` but is used only for incidental
display/search normalization. `BIO_SLUGS` (`lib/events.ts`) is retained for its
one remaining job — excluding bio-page slugs from `/events/` static generation
and listings (`getListingEvents`); `CONSOLIDATED_BIO_SLUGS` (`lib/artists.ts`)
still excludes consolidated bios (e.g. `pug-alex-williams`) from standalone
profile generation.

### Why refs, not name matching

The deleted approach was fundamentally wrong for this corpus: Vietnamese names
are short, share extremely common fragments, and appear inside ordinary prose,
forcing an arms race of blocklists/whitelists that at its end silently disabled
linking for ~46% of bios while still risking false positives. Explicit
references — the model Sanity always supported — replaced it wholesale. **Any
missing profile↔event link is now fixed by adding an `artists[]` ref on the
event in the Studio, never by reintroducing fuzzy matching.**

### Remaining ref gaps

Fix in the Studio by adding an `artists[]` ref (create the artist doc first
where noted):
- `the-calligraphic-regimes-…-pamela-n-corey` — the one non-bio Sanity event
  historically missing refs, if still unset.
- `bert-nguyen-san`, `montez-press` — 2 bio-page events with no corresponding
  Sanity `artist` doc; the doc must be created before a ref can point at it.

### Profile portrait-slot fallback (2026-11-12)

When an artist has no `portrait` (and no local `artists-data.json` photo), the
profile page shows a borrowed image in the portrait slot, captioned
"from: <source>" so it is never read as a portrait. Display logic only — nothing
is written to Sanity. Order: a photo from an event that references them (solo
events first, then newest; `isPoster` uploads and `*poster*` legacy files only if
nothing else exists) → an image of one of their active trash works → their
a.Farm host page (exact case-insensitive name match, `visibility != "hidden"`).
Candidates come back in `getArtistBySlug`'s projection; the choice is made at
build time in `lib/profileImageFallback.ts`, so it is deterministic and costs the
browser nothing. Bio-page events are captioned "from: documentation" (no event
page exists to link to). Dry run: `node scripts/report-profile-image-fallback.mjs`
(`--all` for every profile). OG/JSON-LD images still use the real portrait only.

---

## 5. Profile badge taxonomy

`lib/badges.ts` is the single source of truth for which badges and filters a
profile gets. `computeBadges(p: PersonSignals): BadgeResult` is called from
both the profiles listing (`app/profiles/page.tsx` → `ArtistsShell.tsx`) and
the bio page (`app/profiles/[slug]/page.tsx`).

**Inputs (`PersonSignals`)** — assembled per-profile from Sanity + JSON:

- `slug` — checked against the curated sets below.
- `role` — Sanity free-text `role`, falling back to `"curator"` if the JSON
  `curator` flag is set.
- `hasResidency` — `true` if Sanity `residencyStartDate` or
  `isAfarmResident` is set, or JSON `resident: true`.
- `isPerformancePlus` — JSON `performancePlus` flag.
- `motsoundEditions` — edition numbers from `getMotsoundPerformerEditions()`.

**Curated slug sets** (hardcoded — not yet Sanity fields):

- `HOSTING_SLUGS` — current a.Farm studio hosts (7).
- `COLLECTIVE_SLUGS` — MoT+++ collective members (7, matches `/collective`).
- `FOUNDER_SLUGS` — founder/director (`cam-xanh` only).
- `PLUS1_MUSEUM_SLUGS` — artists with work placed in the decentralized "+1
  museum by any other name" collection — currently empty (no `museumLocation`
  docs with an `artistRef` yet).

**Outputs (`BadgeResult`)**:

- `primary` — single primary identity for the listing sub-label, in priority
  order: founder/director → hosting artist → curator/writer/researcher (if no
  residency) → a.Farm → +1 residency → +1 performance → "artist".
- `isFounder` — drives red founder styling on the bio hero.
- `isPlus1Museum` — whether this profile has work in the +1 museum collection.
- `filters[]` — every tag this person matches, consumed by the listing's
  filter bar (`ArtistsShell.tsx`); a profile can match several at once (e.g.
  a.Farm + +1 collective + MoTsound).
- `bioBadges[]` — ordered badges rendered on the bio-page hero; a superset of
  `filters` in places (e.g. "+1 collective" only appears here, not on the
  listing card).

**Remaining gaps:** Sanity `role` is still free-text (no enum); the curated
slug sets above are still hardcoded (relocated here from
`app/profiles/page.tsx`, not retired); `artists-data.json` flags still feed
`PersonSignals`. The "+1 residency" and "+1 museum" badges currently never
render — both curated sets are empty.

---

## 6. Known issues, root causes, and status

| # | Issue | Root cause | Status |
|---|---|---|---|
| 1 | Live site silently reverts to older code; pages disappear after deploys. | GitHub Action redeploys `origin/main` on `workflow_dispatch`; local wrangler deploys of unpushed commits get overwritten. | **Resolved.** `npm run deploy` (`scripts/deploy.js`) now refuses to run if the working tree is dirty or local `main` isn't in sync with `origin/main` (commit `cf7ab9b`). |
| 2 | Bios got zero name-matched event links. | Name-matching architecture vs. Vietnamese name corpus. | **Resolved.** Name matching deleted entirely (commit `b75bc83`, 2026-06-12); all profile↔event links now come from explicit Sanity `artists[]` refs (§4). The failure mode — fuzzy matching silently failing for short Vietnamese names — no longer exists. A missing link is now a missing ref, fixed in the Studio. |
| 3 | `sanity-schemas/` in this repo is stale (2 of 6 types). | Schemas moved to the Studio repo; copy never updated. | **Resolved.** Deleted (2026-06-12) — see `~/Documents/motplus-sanity/schemaTypes/` and §8. |
| 4 | Artist queries can hit stale CDN data at build. | `getArtists`/`getArtistBySlug` used the `useCdn: true` client. | **Resolved** (commit `44df4f3`; re-verified 2026-06-13 against `lib/sanity.ts`). Every build-time query (`getArtists`, `getArtistBySlug`, `getAllSanityArtistSlugs`, `getMuseumLocations`, events, afarmHost) uses `buildClient` (`useCdn: false`). The CDN `sanityClient` is retained for exactly one caller — `MuseumMap.tsx`'s runtime client-side fetch (the only `sanityClient` usage left in the repo). |
| 5 | Pages show stale Sanity content after deploy. | `.next/cache` persists fetch responses across builds. | Workaround documented: clean build. |
| 6 | Large JS chunks intermittently 404 after deploy (museum map broke twice). | Cloudflare Workers Assets bug with files >500KB marked "already uploaded". | Mitigated: `npm run verify-deploy` runs after every deploy; if it fails, touch `components/MuseumMap.tsx`, rebuild, redeploy. |
| 7 | `/residents/` exact path is a soft meta-refresh redirect, not 301. | Static stub asset shadows the worker (asset-first routing, §1). | Cosmetic/SEO; delete `app/residents/page.tsx` to let the worker 301. |
| 8 | One orphan profile page (`pug-alex-williams`) existed but was unlisted. | Listing and detail pages use different slug-source unions (§3). | **Resolved.** `lib/artists.ts` excludes it from standalone generation via `CONSOLIDATED_BIO_SLUGS`; `worker.js` 301s `/profiles/pug-alex-williams` → `/profiles/alex-williams/`. |
| 9 | Curators/researchers displayed as artists. | No taxonomy field; flags not fully surfaced. | **Resolved.** `roleCategory()` in `lib/badges.ts` maps Sanity `role` values (`curator`/`writer`/`researcher`) to a primary identity and filter tag (§5). |
| 10 | Stale doc counts elsewhere (e.g. "244 events"). | Data has grown: `events-data.json` = 339, Sanity = 216 active. | This file is now the reference. |
| 11 | `/afarm` shares a different image for `og:image` vs. `twitter:image`. | `app/afarm/page.tsx` sets a deliberate custom `openGraph.images` (a studio photo) but never sets `twitter`, so `twitter:image` falls through to the root layout default (the MoT+++ logo, `lib/og.ts`). | Open, low priority — pre-existing, out of scope for the 2026-06-17 OG-image fix (which addressed the sitewide default + event/profile/museum images). Fix by adding a matching `twitter` block to `app/afarm/page.tsx`'s `metadata` export. |

---

## 7. Recommended next steps (priority order)

### Completed (2026-06-11)

- ~~**Fix `/submit-inquiry`**~~ — **Done.** All three contact forms now
  submit via `mailto:` links instead of a POST endpoint (commit `299adc5`),
  not the `worker.js` + Sanity write-token approach originally proposed here.
  `functions/submit-inquiry.js` was DELETED on 2026-09-07: it was never
  invoked (wrangler.toml sets `main = "worker.js"` with an assets binding,
  so this is a Workers deploy, not Pages — `functions/` is not built), yet
  it contained plausible-looking per-type notification code sending from
  `inquiries@motplusplus.com` (wrong domain). Reading it as live is why it
  went unnoticed that `/api/inquiry` emails NOBODY — it only writes a Sanity
  `inquiry` doc. Recover the old logic at blob 997e23bd if wiring up
  notifications in `handleInquiry`.
- ~~**Harden the deploy script**~~ — **Done.** `scripts/deploy.js` now
  refuses to run if the working tree is dirty or local `main` isn't in sync
  with `origin/main` (commit `cf7ab9b`).
- ~~**Profile badge taxonomy**~~ — **Done.** Badges/filters now derive from
  `lib/badges.ts` and `computeBadges()` (§5), covering founder/director,
  hosting artist, a.Farm, +1 residency, +1 museum, +1 performance, +1
  collective, MoTsound, and curator/writer/researcher (commits `5354c73`,
  `babaea2`). Remaining schema/data work is tracked below.
- ~~**Orphan profile (`pug-alex-williams`)**~~ — **Resolved**, see §6 issue 8.
- ~~**Luke Schneider purged**~~ from all pages and data; he should never
  reappear (commit `5354c73`).
- ~~**`dinh-q-le` and `sao-la` profiles created**~~, including deceased
  treatment for Dinh Q. Lê (1968–2024) matching the existing Lan Anh Lê
  pattern (commits `5354c73`, `752575f`).
- ~~**Renamed the profiles listing to "MoTcyclopedia"**~~ (commit `83c8444`).
- ~~**Deleted the `/residents` stub**~~ so the worker's `/residents/*` →
  `/profiles/*` 301 fires for the exact path too (commit `b89ec98`); see §6
  issue 7.

### Completed (2026-06-12)

- ~~**Finish the Sanity event migration**~~ — **Done.** All 82 JSON-only public
  events migrated into Sanity with `artists[]` refs (commit `6a0524e`);
  `events-data.json` is now archive-only.
- ~~**Delete name-matching (the §4 endgame)**~~ — **Done.** `matchParts`,
  `MATCH_BLOCKLIST`, `SINGLE_NAME_WHITELIST`, and `getRelatedResidents` /
  `getRelatedEvents` / `getArtistEvents` removed entirely (commit `b75bc83`).
  Profile↔event linking is now refs-only (§4). The name-matching endgame is
  **complete**.
- ~~**Add a Sanity export script**~~ — **Done.** `scripts/export-sanity-backup.mjs`
  snapshots all Sanity data to `sanity-backup/` (commit `16e103d`).
- ~~**Unify Sanity clients on `useCdn: false`**~~ — **Done.** All build-time
  queries use `buildClient`; the CDN `sanityClient` remains only for
  `MuseumMap.tsx`'s runtime fetch (commit `44df4f3`; §6 issue 4).

### Completed (2026-06-14)

- ~~**Populate `deathYear`/`birthYear`**~~ — **Done.** Both fields are in
  `ARTIST_FIELDS` (`lib/sanity.ts`), `getArtistBySlug` returns them with no
  `active` filter (so deceased docs resolve), and
  `app/profiles/[slug]/page.tsx` derives `deceasedDates` directly from
  `sanityArtist.deathYear`/`birthYear` — no hardcoded `DECEASED_DATES` map
  remains. Verified live for `lan-anh-le` (1993–2020) and `dinh-q-le`
  (1968–2024). See RESOLVED-008.
- ~~**Housekeeping**~~ — **Done.** The junk-image filename list now lives in
  `lib/junk-images.ts` (`JUNK_IMAGE_STEMS`/`isJunkImage`), shared by
  `lib/sanity.ts`, `app/profiles/[slug]/page.tsx`, and
  `app/events/[slug]/page.tsx` — no longer duplicated. `getTrashItems()` has
  no dead `uploadedImageUrls` field (it returns `directImageUrls`, which
  `app/trash/page.tsx` consumes); the `uploadedImageUrls` fields elsewhere in
  `lib/sanity.ts` belong to `EVENT_FIELDS`/`AFARM_HOST_FIELDS` and are live.

### Remaining

1. **Populate `PLUS1_MUSEUM_SLUGS`** once Sanity `museumLocation` documents
   carry artist refs. Confirmed 2026-06-15: Sanity currently has **zero**
   `museumLocation` documents (the live map renders `DEMO_LOCATIONS` with
   `isDemo=true` by design until real docs are added) — this item has no
   data to consume yet. See §12 for how the demo layer and the
   empty/few/many presentation fit together.
2. **Add a role enum to the Sanity `artist` schema** — role is still
   free-text. See ISSUE-005.
3. **Retire the JSON flags** (`resident`, `curator`, `performancePlus`, etc.)
   and the curated slug sets in `lib/badges.ts` once Sanity is the sole
   source of truth for badge data. See ISSUE-006 (audited 2026-06-14, not yet
   retirable).

---

## 8. Sanity schema reference

Canonical schemas live at `~/Documents/motplus-sanity/schemaTypes/`
(`event.ts`, `artist.ts`, `afarmHost.ts`, `museumLocation.ts`, `trashItem.ts`,
`inquiry.ts`, wired up in `index.ts`). This section cross-references every
field against the GROQ field lists in `lib/sanity.ts` (`ARTIST_FIELDS`,
`EVENT_FIELDS`, `AFARM_HOST_FIELDS`, and the inline lists in
`getMuseumLocations`/`getTrashItems`).

### `artist`

| Field | Type | Queried? |
|---|---|---|
| `name` | string (required) | ✓ |
| `slug` | slug | ✓ (`slug.current`) |
| `pronouns` | string | ✓ |
| `birthYear` | number | ✓ |
| `nationalities` | array of ISO 3166-1 alpha-2 codes (2026-10; replaced the free-text `nationality`, retired) | ✓ — profile origin line; `/afarm/track-record`. Names/flags from `lib/countries.ts` (copy of the Studio's `ISO_COUNTRY_LIST`) |
| `heritage` | array of `heritageCountry {code}` / `heritageOther {label}` | ✓ `/afarm/track-record` cards only ("Vietnamese heritage"); never filtered on |
| `originCity` | string | ✓ |
| `currentCity` | string | ✓ |
| `role` | string (free text) | ✓ |
| `isAfarmResident` | boolean | ✓ |
| `season` | string (hidden unless resident) | ✓ |
| `period` | string (hidden unless resident) | ✓ |
| `residencyStartDate` | date | ✓ |
| `bio` | text | ✓ — `coalesce(pt::text(bio), bio)` (defensive against a future portable-text migration; field is currently plain text) |
| `vnBio` | text | ✓ — same coalesce |
| `instagram` | string | ✓ |
| `links` | array of `{label,url}` | ✓ |
| `portrait` | image | ✓ (`.asset->url`) |
| `uploadedImages` | array of images | ✓ (returned as `images`) |
| `legacyImageUrls` | array of strings | ✓ |
| `active` | boolean, default true ("Listed on residents page") | filter only in `getArtists`/`getAllSanityArtistSlugs`. **`getArtistBySlug` does not filter on `active`** — a doc with `active: null`/`false` is invisible to listings and `generateStaticParams`, but still resolvable by direct slug. (`nguyen-thuy-hang` had `active: null`; fixed to `true` 2026-06-12.) |
| `deathYear` | number | ✗ not yet queried — field added 2026-06-12 (§7 item 6), not yet populated or consumed |

Computed, not schema fields (derived via `*[...references(^._id)]`):
`trashItems[]`, `museumItems[]`.

**`deathYear` field added to schema (2026-06-12)** — `artist.ts` now has a
`deathYear` number field alongside `birthYear`. `app/profiles/[slug]/page.tsx`
still hardcodes the `DECEASED_DATES` map (`lan-anh-le`, `dinh-q-le`);
populating `deathYear`/`birthYear` for those two docs, querying it in
`lib/sanity.ts`, and removing the hardcoded map remains outstanding (§7 item 6).

### `event`

| Field | Type | Queried? |
|---|---|---|
| `slug` | slug (required) | ✓ |
| `title` | string (required) | ✓ |
| `vnTitle` | string | ✓ |
| `dateISO` | date (required) | ✓ |
| `endDateISO` | date | ✓ |
| `displayDate` | string | ✓ |
| `category` | string, `options.list`: `MoT+++`, `+a.Farm`, `MoTsound`, `+1 contemporary project`, `+1 performance`, `+1 nice place for experimentation` | ✓ |
| `location` | string | ✓ |
| `description` | text | ✓ |
| `vnDescription` | text | ✓ |
| `vnAutoTranslated` | boolean | ✗ not queried |
| `uploadedImages` | array of images, each with an `isPoster` boolean | ✓ as `.asset->url` only — **`isPoster` is never queried**, so there's no way to pin a specific image as the cover/thumbnail; `images[0]` after merge always wins |
| `legacyImageUrls` | array of strings | ✓ |
| `videoUrl` | url | ✓ |
| `bandcampAlbumId` | string | ✓ |
| `wpLink` | url | ✓ |
| `artists` | array of references to `artist` | ✓ — dereferenced to `{_id, name, "slug": slug.current}` |
| `active` | boolean, default true | filter only |
| `isBioPage` | boolean, default false | ✓ |

**Category taxonomy reconciled (2026-06-12)**: the Sanity `category` field's
`options.list` now matches the `categories` export in `lib/events.ts` exactly
(`+a.Farm`, `+1 contemporary project`, `+1 performance`, `+1 nice place for
experimentation`, `MoTsound`, `MoT+++`). Previously the list had `MoTsound`
(capital S, 0 docs), `Performance` (3 `isBioPage:true` docs), and
`Collaborative` (0 docs), and was missing the three `+1 …` values used by 72
of 216 active event docs. Fix: removed `MoTsound`/`Collaborative` from
`options.list`, added the three `+1 …` values, and retagged the 3
`category:"Performance"` bio-page docs (`ngo-thanh-bac`, `lap-xuan`,
`enkhbold-togmidshiirev` — all performance plus 2018–2019 program artists) to
`+1 performance`. `toSanityEvent`/`toEventFromJson` still normalize
`'+a.farm'` → `'+a.Farm'` for the ~103 docs using lowercase `+a.farm`; left
as-is since runtime normalization already handles it and bulk-editing those
docs' raw values is a separate low-priority cleanup.

### `afarmHost`

All fields are queried via `AFARM_HOST_FIELDS` — full 1:1 match, grouped in
the schema as `identity`, `profile_en`, `profile_vi`, `practical`, `images`,
`settings`:

- identity: `name`, `slug`, `studioName`, `neighbourhood`, `mapLat`, `mapLng`
- profile_en: `practiceBio`, `welcomeBio`, `collaboration`, `languages`,
  `availability`, `environment`, `transport`, `amenities`,
  `livingArrangement`, `residentRoom`, `smoking`, `smokingDetail`, `guests`,
  `guestsDetail`, `rules`
- profile_vi: `*Vi` mirrors of the above (except the `smoking`/`guests`
  booleans, which aren't localized)
- practical: `floor`, `ac`, `bathrooms`, `privateBathroom`, `kitchenAccess`,
  `internet`, `petsInResidence`, `laundry`
- images: `portrait`, `images` (returned as `uploadedImageUrls`), `imageUrls`
- settings: `visibility` (required, `visible`/`historical`/`hidden`),
  `hostType`

No unused fields, no missing-but-expected fields.

### `museumLocation`

| Field | Type | Queried? |
|---|---|---|
| `active` | boolean, default true | filter only |
| `locationEnd` | date | filter only (`!defined(locationEnd) \|\| locationEnd >= today`) |
| `isPast` | boolean, default false | ✓ |
| `title` | string (required) | ✓ |
| `titleVi` | string | ✗ not queried |
| `artistRef` | reference to `artist`, `options.filter: active==true` | ✓ (returned as `artistSlug`) |
| `artist` | string (required, display name) | ✓ |
| `medium` | string | ✓ |
| `year` | number | ✓ |
| `description` | text | ✓ |
| `descriptionVi` | text | ✗ not queried |
| `mainImage` | image (required) | ✓ |
| `images` | array of images | ✓ |
| `location` | geopoint (required) | ✓ (returned as `coordinates`) |
| `hostName` | string | ✓ |
| `neighbourhood` | string | ✗ not queried directly here — only reached via `trashItem.museumLocationRef->neighbourhood` in `getTrashItems` |
| `accessType` | enum (required) | ✓ |
| `accessDetails` | string | ✓ |
| `hours` | string | ✓ |
| `contactMethod` | string | ✓ |
| `hostEmail` | string | ✗ not queried — internal contact field, presumably for a future inquiry-routing flow |

Vietnamese fields (`vnTitle`, `vnDescription`, `vnMedium`, `vnHostName`, photo
`vnCaption`/`vnAlt`) are read for /vi/museum since 2026-12-10 (§12 "Languages").

### `trashItem`

| Field | Type | Queried? |
|---|---|---|
| `active` | boolean, default false (validation requires image + price to publish) | filter only |
| `sold` | boolean | ✓ |
| `artistRef` | reference to `artist` | ✓ (returned as `artistSlug`) |
| `artist` | string (required) | ✓ |
| `title` | string | ✓ |
| `medium` | string | ✓ |
| `year` | number | ✓ |
| `dimensions` | string | ✓ |
| `edition` | string | ✓ |
| `description` | text | ✓ |
| `images` | array of images | ✓ (returned as `directImageUrls`) |
| `legacyImageUrls` | array of strings | ✓ |
| `museumLocationRef` | reference to `museumLocation` | ✓ (returned as `museumLocationId`, plus dereferenced `neighbourhood`) |
| `workLocation` | string | ✓ |
| `accessContact` | string | ✓ |
| `accessNotes` | text | ✓ |
| `consignmentStart` / `consignmentEnd` / `consignmentNotes` | date / date / text (internal) | `consignmentEnd` used in filter only; the other two intentionally not queried (admin-only) |
| `soldTo` / `soldPrice` / `soldDate` / `provenanceNotes` | strings/text (internal) | not queried (admin-only, by design) |
| `price` | string | ✓ |
| `sortOrder` | number | used in `order()` only, not returned |

**Schema gap (harmless dead query)**: `getTrashItems()` queries
`uploadedImages[].asset->url` as `uploadedImageUrls`, but `trashItem` has
**no `uploadedImages` field** — only `images` (queried separately as
`directImageUrls`). `uploadedImageUrls` is therefore always empty;
`app/trash/page.tsx` merges `uploadedImageUrls`, `directImageUrls`, and
`legacyImageUrls` into one `images` array, so the real image source (`images`)
still renders correctly. Low priority — delete the dead `uploadedImageUrls`
line whenever `lib/sanity.ts` is next touched.

**Slug auto-generates and locks (Studio repo, `schemaTypes/trashItem.ts`,
commit `7062794`).** The `slug` field auto-fills from `title` as it's typed
in Studio — no manual "Generate" click needed — but only while no slug
value exists yet. Once a slug is set (for that document, ever), further
title edits never change it. In practice: editing a published work's title
later (fixing a typo, renaming) will **not** change its live `/trash/[slug]`
URL, so any link already shared externally keeps working.

### `inquiry`

Defines `type` (`trash`/`residency`/`museum`), `status`, `submittedAt`,
`name`, `email`, `message`, plus type-conditional fields.

**Live since `55df83d` (2026-07-22).** The three contact surfaces (`/trash`,
`/afarm/apply`, `/museum/inquire`) POST to `/api/inquiry`, handled in
`worker.js` ahead of everything else in the fetch handler, which writes an
`inquiry` document to Sanity as the source of truth. `lib/inquiry.ts` is the
client-safe submit helper; it returns `true` only on `{ok:true}` so callers
fall back to `mailto:` on any network error, non-2xx or malformed response
rather than silently dropping a lead. The endpoint validates `type`,
`name`/`email`/`message`, whitelists the per-type conditional fields so a
client cannot inject arbitrary document fields, limits CORS to the production
origins, and returns 502 on a Sanity failure. It authenticates with the
`SANITY_INQUIRY_TOKEN` Worker secret only — no token in the repo, none in a
`NEXT_PUBLIC_*`.

`lib/sanity.ts` still has no read or write for `inquiry`, which is correct:
the write happens in the Worker, and the read side is Thi Tiên, who polls the
document type and notifies whoever is on it. So this type is no longer "dead
on the content side" — it is the only contact surface with a durable record
behind it, and a form submission that reaches Sanity but reaches nobody is the
failure mode that produced the backlog (see ISSUE-017).

This paragraph described the `mailto:`-only arrangement for seven weeks after
it stopped being true. Anything here that says a surface is unused is worth
checking against `git log` before relying on it.

---

## 9. Deploy pipeline — known issues and mitigations

The deploy path is **asset-first** (§1): a matching static asset in the deployed
worker version is served *before* `worker.js` runs. That makes two failure modes
possible where the **worker code looks updated (redirects work) but pages are
stale**, because pages come from the asset layer, not the worker. Both bit
production hard (the live site served an April 2026 build for ~2 months — see
ISSUE-011). What follows is the durable understanding and the guardrails now in
place.

### 9.1 Stale static-asset manifest (the severe one)

**Symptom:** `worker.js` redirects reflect the latest code, but every static
page serves an old build. **Tell-tale check:** a build-id-specific asset URL —
which *cannot* be an edge-cache artifact because the URL is unique per build —
404s on the live site:

```
curl -s -o /dev/null -w "%{http_code}" \
  "https://motplusplusplus.com/_next/static/$(cat .next/BUILD_ID)/_buildManifest.js"
# 200 = new assets are live; 404 = deployed version is serving an OLD asset manifest
```

**Root causes seen:**
- **Outdated wrangler.** wrangler `4.68.0`'s `wrangler deploy` reported success
  but did not advance the deployed version's asset manifest to the new build
  ("Uploaded N files … Total Upload: 3.37 KiB" with the new build 404ing live).
  Upgrading to `4.100.0` fixed it. **Keep wrangler current.**
- **The GitHub Action race (asset-layer twin of the §1 reversion hazard).** The
  "Deploy site" workflow (`.github/workflows/deploy.yml`) is triggered by the
  Sanity Studio deploy button (`workflow_dispatch`) and `repository_dispatch`.
  It can fire seconds after a local deploy and re-deploy `origin/main`,
  clobbering a good local deploy with a stale asset set. It was disabled
  2026-06-13 and **re-enabled 2026-06-16** (§9.6) — it is `active` today and is
  the Sanity-publish auto-deploy target; only its `push:` trigger stays off.
  Do not disable it: the Sanity webhook would then dispatch into nothing.

**Note on "Total Upload: 3.37 KiB".** This is *normal* and not the bug:
Workers Assets is content-addressed, so files whose content is unchanged across
builds (e.g. `_buildManifest.js` when chunks didn't change) are "already
uploaded" even though their build-id *path* is new. What matters is whether the
version's **path manifest** resolves the new paths — verify by fetching the new
build-id asset (above), not by reading the upload byte count.

### 9.2 Zone "Cache Everything" rule (the masking one)

A zone Cache rule caches HTML: responses show `cf-cache-status: HIT` even with a
random `?cb=` query (cache key ignores query string), and `cache-control` is
rewritten from the worker's `private, no-store` to `public, max-age=0,
must-revalidate`. Because of `must-revalidate` the edge revalidates each request
against origin, so HTML self-corrects once the asset layer is right — which is
why "Purge Everything" appeared not to help during the incident (it was fighting
§9.1, which a purge cannot fix).

**Correction, 2026-11-17: `must-revalidate` does NOT keep HTML fresh.** Profile
pages for artists edited at 04:45–04:48 UTC stayed stale at the edge through three
correct Action deploys (04:55, 06:19, 07:05 UTC — builds fetched fresh Sanity data,
`wrangler deploy` succeeded, `verify-deploy` green) and several local deploys, until
a `purge_everything` ran at ~10:59 UTC. The Action had no purge step (no purge
secrets), and `verify-deploy` only compared the homepage's BUILD_ID, which proved
the new build was served but not that profile HTML was current. Fix: the Action now
purges (`scripts/purge-cache.js --require`, secrets `CLOUDFLARE_ZONE_ID` +
`CLOUDFLARE_CACHE_PURGE_TOKEN`) and runs `scripts/verify-content.js` (§9.3). The
rule could still be narrowed to exclude `text/html`; until then purge-on-deploy is
mandatory. (The exact cache-rule TTL is unreadable with the available tokens, so
the mechanism is inferred from behavior, not from the ruleset.)

### 9.3 Guardrails now in place

- **`scripts/verify-deploy.js` (rewritten 2026-06-13)** fails loudly if the live
  site is not serving the just-built `BUILD_ID`: it fetches
  `/_next/static/<BUILD_ID>/_buildManifest.js` (must be 200) and checks the live
  homepage HTML embeds the `BUILD_ID`, *before* the original >500 KB chunk
  checks. The old version only checked large chunks and gave false confidence
  for months.
- **`scripts/deploy.js`** now cleans `out/` as well as `.next/`, and after
  `wrangler deploy` purges the edge cache (`purge_everything`) when
  `CLOUDFLARE_ZONE_ID` + `CLOUDFLARE_CACHE_PURGE_TOKEN` are set in `.env.local`,
  then runs `verify-deploy`.

- **`scripts/purge-cache.js`** (2026-11-17) — shared purge step. `npm run deploy`
  calls it (skips with a warning if creds unset); the Action calls it with
  `--require` (fails if the secrets are missing, so it can never silently skip).
- **`scripts/verify-content.js`** (2026-11-17) — content-level post-deploy check,
  run by both `npm run deploy` and the Action after `verify-deploy`. Takes the 3
  most recently edited active artists (skipping any edited after their page was
  built, judged by `out/profiles/<slug>/index.html` mtime), fetches each LIVE
  profile and fails if portrait, any link, the bio's first line, a gallery image
  or a photographer credit is missing versus Sanity. Fails (not passes) when it
  finds nothing to compare.

- **Self-hosted fonts** (2026-11-17): Inter (latin + vietnamese, variable, weights 300–500)
  is served from `public/fonts/` via `@font-face` in `app/globals.css`, with the OFL licence
  alongside. It used to be `next/font/google`, which fetches Google Fonts at BUILD time; a
  hiccup there failed a CI content deploy. The build now depends only on Sanity.
- **Build retry** (2026-11-17): the workflow's Build step and `npm run deploy` each retry a
  failed `next build` once (transient Sanity/DNS errors). A second failure is treated as real.
- **`verify-content` also checks events**: the most recently edited published, active
  event (title, hero image, every uploaded gallery image, `photo:` credit lines).

### 9.7 Failure alerts (info@motplusplusplus.com)

The workflow's last step (`if: failure()`) runs `scripts/send-alert.js`, which emails
info@motplusplusplus.com **through the Gmail API as info@**, with the failed step name and run
link. It reuses the mot-outbox repo's send-only OAuth credentials (scope `gmail.send` only: it can
send but not read, search or delete mail), stored as the Actions secrets `GMAIL_CLIENT_ID`,
`GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` (same names as mot-outbox).

- **These values are not kept anywhere locally**: mot-outbox's `scripts/make_refresh_token.py`
  writes them straight to GitHub secrets and GitHub secrets are write-only. To set them on this repo,
  mint a token again (needs the Google OAuth client JSON from Cloud project `thi-tien-504414`; sign
  in as info@ in the browser):
  `sed 's#^REPO = .*#REPO = "motplusplusplus/motplusplus-site"#' ~/Projects/mot-outbox/scripts/make_refresh_token.py | python3 - ~/Downloads/client_secret_XXXX.json`
  then delete the downloaded JSON.
- Without the secrets the step prints a `::warning::` saying no alert was sent; the red run is then
  the only signal.
- Test without sending: `ALERT_DRY_RUN=1 node scripts/send-alert.js`. Send a labeled test alert
  (needs the secrets in the environment): `ALERT_TEST=1 node scripts/send-alert.js`.
- If it logs `invalid_grant`, the refresh token was revoked/expired: mint a new one as above.

### 9.4 Cache-purge token setup (done 2026-11-17 for CI; local was already set)

The Workers deploy token (`CLOUDFLARE_API_TOKEN`) cannot purge cache or read the
cache ruleset (API auth error 10000). To enable automatic post-deploy purging:

1. Cloudflare dashboard → My Profile → API Tokens → Create Token → permission
   **Zone › Cache Purge › Purge**, scoped to `motplusplusplus.com`.
2. Paste it into `.env.local` as `CLOUDFLARE_CACHE_PURGE_TOKEN=` (the
   `CLOUDFLARE_ZONE_ID=4ddf948a61d4b4884144efee58d821b0` line is already there).

Until then `npm run deploy` prints a skip warning and relies on the HTML
`must-revalidate` behavior (§9.2) plus `verify-deploy` catching any stale HTML.

### 9.5 Mapbox token must be inlined at build time (webpack, not Turbopack)

`NEXT_PUBLIC_MAPBOX_TOKEN` is a **build-time** secret: Next.js inlines
`NEXT_PUBLIC_*` env vars into the client JS bundle when `next build` runs, so
`MuseumMap.tsx` (and the `+1 Museum` map it renders) reads it from
`process.env.NEXT_PUBLIC_MAPBOX_TOKEN` baked into the static export — there is
no runtime injection on this static-export site (§1).

- **Turbopack does not do this inlining.** Next.js 16 makes Turbopack the
  default `next build` engine, but it does not substitute `NEXT_PUBLIC_*`
  references the way webpack does. A Turbopack build ships `""` for the
  token, and `MuseumMap.tsx` silently returns early — no error, just a blank
  map.
- **Mitigation:** both `package.json`'s `build` script (`next build --webpack`)
  and `scripts/deploy.js` (`npx next build --webpack`) force the webpack
  compiler. Do not remove `--webpack` from either.
- **Token source:**
  - Local builds/deploys: `.env.local` (gitignored), loaded by
    `scripts/deploy.js` via `@next/env`.
  - CI (`deploy.yml`): `secrets.NEXT_PUBLIC_MAPBOX_TOKEN` — the workflow's
    build step fails loudly if this secret is unset or malformed. It has been
    set since 2026-08-10; the push trigger remains disabled by design (§9.6).
- **Verifying the token is live:** fetch the museum page's JS chunk
  (`/_next/static/chunks/app/museum/page-<hash>.js`) and grep for `pk.eyJ` —
  its presence confirms the token was inlined correctly.

### 9.6 Content auto-deploy pipeline (Sanity publish → live)

Because the site is a static export (§1), Sanity content changes only appear
live after a full rebuild + redeploy. As of 2026-06-16 this is **automated** —
no manual `npm run deploy` is needed for content-only changes:

```
Editor publishes/updates/deletes in Sanity Studio (studio.motplusplusplus.com)
   │
   ▼
Sanity webhook "Auto deploy on publish"  (project t5nsm79o, dataset production)
   │  POST https://api.github.com/repos/motplusplusplus/motplusplus-site/
   │       actions/workflows/deploy.yml/dispatches   (body {"ref":"main"})
   ▼
GitHub Action "Deploy site" (.github/workflows/deploy.yml, workflow_dispatch)
   │  npm ci → validate Sanity images → npm run build (next build --webpack,
   │  Node 22, NEXT_PUBLIC_MAPBOX_TOKEN from Actions secret) → npx wrangler deploy
   │  → npm run verify-deploy
   ▼
Live on motplusplusplus.com within ~3–5 minutes.
```

**Two deploy mechanisms now coexist, by trigger:**
- **git push to `main`** → **Cloudflare Workers Build** (git integration) rebuilds
  with the dashboard build command `npm run build -- --webpack` and its own
  `NEXT_PUBLIC_MAPBOX_TOKEN` env var (ISSUE-013 resolved). Handles code changes.
- **Sanity publish** → **GitHub Action** (above). Handles content changes.
  The Action's `push:` trigger stays disabled so it does not also fire on pushes.

They use different triggers and do not normally collide. The only overlap is if a
push and a publish land in the same ~2-min window: both build the same
`origin/main` and ship correct token-inlined output, but with different
BUILD_IDs, so the Action's `verify-deploy` "homepage embeds BUILD_ID" check can
fail cosmetically (content is still correct). See ISSUE-013 "benign caveat".

**Requirements that keep this working (do not regress):**
- `.github/workflows/deploy.yml` must use **Node ≥ 22** (`wrangler` 4.100 requires
  it; Node 20 fails the deploy step). The `NEXT_PUBLIC_MAPBOX_TOKEN` and
  `CLOUDFLARE_API_TOKEN` Actions secrets must be present.
- The Cloudflare Workers Build dashboard build command must stay
  `npm run build -- --webpack` with `NEXT_PUBLIC_MAPBOX_TOKEN` set (§9.5).
- Manual `npm run deploy` from the dev machine remains available for urgent or
  local-only deploys.

---

## 10. Header search — live typeahead dropdown

The header search bar (always visible, incl. mobile) has two layers:

1. **Submit flow (unchanged).** Enter / the search button → `/search?q=…`, served
   by the existing `app/search/` page (`SearchShell.tsx`). Not modified by the
   dropdown work — same behaviour and appearance as before.
2. **Typeahead dropdown** (`components/HeaderSearch.tsx`, rendered by
   `components/Header.tsx` while the search overlay is open). Opens at **2+
   characters**, **200 ms** debounce, never on focus/initial load.

### Why a live client-side GROQ query (not a build-time index)

The site is a static export with **no server runtime** (§1), yet search must be
fresh within minutes of a Sanity publish **without a rebuild**. Two options were
weighed:

| | (a) Live client-side GROQ *(chosen)* | (b) Build-time JSON index + webhook/Worker |
|---|---|---|
| Freshness | Always live (Sanity CDN purges on publish, ~minutes) | Needs a Worker+KV/R2 endpoint regenerated by a Sanity webhook |
| Infra | **None** — browser → Sanity public CDN API | Extra Worker route, KV/R2, webhook secret, sync lag |
| Rebuild | Never | Never (for the index) but more moving parts |
| Cost | One ~54 KB-gzipped fetch per session | Per-request KV reads |

(a) wins decisively here: the `production` dataset is **`aclMode: public`**, so
the browser reads it with no token, and the only setup is a CORS origin. (b)'s
sole advantage — fewer client↔Sanity round trips — is moot because the index is
fetched **once per session** (module-cached in `lib/searchIndex.ts`), not per
keystroke, and filtering happens client-side.

### How it works

- `lib/searchIndex.ts` (client-safe; no heavy imports) issues **one combined
  GROQ query** to `https://t5nsm79o.apicdn.sanity.io/v2026-03-20/data/query/production`
  the first time the user types ≥2 chars, then caches the result module-level
  (with in-flight dedupe). Filtering/ranking is client-side and reuses the same
  diacritic-stripped substring matching as `SearchShell` (so "guy" → "Nguyen",
  and Latin input matches Vietnamese fields and vice-versa).
- **Scope = publicly visible Sanity content only.** Drafts are excluded
  automatically (public API returns published docs only); business-visibility
  filters: artist `active`, event `active && !isBioPage`, afarmHost
  `visibility == "visible"`, trashItem/museumLocation `active`. A doc not marked
  public never enters the index.
- **Cross-lingual.** Profiles index `name + bio + vnBio + role`; events index
  `title + vnTitle + category`. (Note: `artist` has **no** Vietnamese *name*
  field — only `name` — so cross-lingual profile matching rides on `vnBio`.)
- **Badges:** profile → `MoTcyclopedia`; event → `Event` for `MoT+++`, else the
  program name (`+a.Farm`, `MoTsound`, `+1 contemporary project`,
  `+1 performance`, `+1 nice place for experimentation`); afarmHost → `+a.Farm`;
  trash → `+1 trash`; museum → `+1 museum`; press → `News`.
- **Ordering / cap:** tier order is profiles → events → program entries
  (studios/trash/museum) → news; within a tier, title-prefix > word-prefix >
  substring > body-only. Capped at **`MAX_RESULTS = 7`** (rationale in the file:
  ~50 px rows × 7 ≈ 350 px keeps the overlay under a short mobile viewport). A
  **"see all results for …"** link to `/search?q=…` is always rendered.
- **Internal-only hrefs, enforced.** Every result links within
  motplusplusplus.com. News/press carries an external source `url` but is linked
  to `/press`; trash → `/trash`, museum → `/museum` (no per-item routes).
  `isInternalHref()` is applied as a hard filter in `searchIndex()`, so a
  non-internal href can never render.
- **Keyboard:** ↑/↓ move the active row, Enter follows it (or, with no active
  row, runs the normal `/search` submit), Escape closes the overlay, Tab closes
  the dropdown. **Touch:** tap a row to navigate, tap the backdrop to dismiss; no
  hover-only states (the active highlight is also set on `mouseEnter` for mice).

### News/press source

News/press is **not modelled in Sanity**. It lives in `lib/press.ts` (extracted
from `app/press/page.tsx`, which now imports it) and is indexed there directly by
`lib/searchIndex.ts`. If press is later migrated to a Sanity `news`/`pressItem`
type, add it to the combined query and drop the `pressItems` import.

### Config / secrets

- **No new env vars.** `lib/searchIndex.ts` hardcodes the public
  projectId/dataset/apiVersion (the same public values already in `lib/sanity.ts`).
- **CORS** (Sanity project `t5nsm79o`, `allowCredentials: false`): allowlisted
  `https://motplusplusplus.com`, `https://www.motplusplusplus.com`,
  `https://motplusplus-site.motplusplusplus.workers.dev`, `http://localhost:3000`.
  A new public domain needs its CORS origin added (`sanity cors add <origin>` or
  the MCP `add_cors_origin`), or the dropdown silently fails (the submit flow to
  `/search` still works since that's server-rendered at build time).

---

## 11. Sanity Studio hosting (separate from the main site's hosting)

The Studio app itself (the CMS editing UI) is a **separate deployment** from
everything in §1/§9 — those sections cover this site repo's Cloudflare Worker.
The Studio is its own Cloudflare Worker, built and deployed from the Studio
repo (`~/Documents/motplus-sanity`).

**Canonical URL to bookmark: `https://studio.motplusplusplus.com`** — a
Cloudflare Custom Domain pointing at the Worker `1-museum-by-any-other-name`
(wrangler.jsonc, commit `f079cd5`). The long auto-generated URL
(`https://1-museum-by-any-other-name.motplusplusplus.workers.dev`) still works
too (kept alive deliberately — see ISSUE-014) but is not the one to document
or share going forward.

**Deploying the Studio app itself** (schema changes, new fields, new Studio
components) is currently a **manual, two-step terminal process**, run from
`~/Documents/motplus-sanity`:
```
npm run build   # sanity build -> dist/
npx wrangler deploy
```
This is **not** what the in-Studio "Deploy" button (`components/DeployTool.tsx`)
does — that button redeploys the *main website* (`motplusplus-site`, via a
GitHub Actions workflow_dispatch), so editors can publish content changes
without leaving Studio. It has no effect on the Studio app's own code/schema;
there is currently no equivalent one-click flow for redeploying Studio itself.

**CORS origins required for the Studio to function**: `wrangler deploy`
publishes static assets only — unlike `sanity deploy` (Sanity's own hosted
flow, no longer used here), it does **not** register the resulting hostname
with Sanity's API as an authorized CORS origin. Any new Studio hostname needs
one manual step after deploying:
```
npx sanity cors add <url> --credentials
```
Skipping this produces the error "This Studio is not registered and cannot
access your content yet." Both current Studio URLs are registered
(`sanity cors list`). **This does not need to be repeated for the existing
URLs** — CORS registration persists independently of future redeploys to the
same hostname. It only needs repeating if Studio is ever deployed to a *new*
hostname (e.g. the Worker is renamed, or another custom domain is added).

The old Sanity-hosted Studio (`https://motplusplus.sanity.studio`) is still a
registered CORS origin and still works for login, but has not been rebuilt
since the switch to `wrangler deploy` — it does not have the newer schema
fields/Studio tools (e.g. `vnTitle`/`vnDescription`, the Deploy tool, the
EN↔VI translation view). Treat it as a stale fallback only, not a second
maintained Studio.

---

## 12. The +1 museum: an archive of real placements (2026-12-10)

`/museum` shows the real `museumLocation` records, fetched at **build time** like events
(nothing reads them from the browser except header search). The demo layer (118 placeholder
works, the 10-location threshold, `lib/demoLocations.ts`, `DEMO_TRASH_ITEMS`,
`MUSEUM_TO_TRASH`, the demo disclaimers) was removed on 2026-12-10 at the owner's request.
It is kept, verbatim, on branch **`archive/museum-demo-2026-12-06`**: do not delete that
branch, and if the demo ever comes back, copy it from there unchanged (its placeholder
names, titles and dates were a deliberate authorial choice).

### Code map

| What | Where |
|---|---|
| Build-time fetch: placements (numbering, dates, lender, same-site, exclusion guard) and MoT+++ sites (`getSites`) | `lib/museum.ts` |
| Slug rule (shared with the browser search index) | `lib/museumSlug.ts` |
| Events between the islands (hover, select, open; the phone breakpoint) | `lib/museumEvents.ts` |
| `/museum`: the stage (map, title overlay, panel/sheet rows, archive cue), then the archive (grid/list), concept + manifesto, "host the next one" | `app/museum/page.tsx`, `app/museum/museum.css` |
| Side panel / bottom sheet, the archive's client code | `app/museum/MuseumIslands.tsx` (`StagePanel`, `PhotoButton`, `PinButton`, `MuseumControls`) |
| The map island (pins, cards, camera, controls, gestures, `#key` links) | `components/MuseumMap.tsx`, `components/MuseumMapWrapper.tsx` |
| `/museum/[slug]`: one placement | `app/museum/[slug]/page.tsx` |
| Static Mapbox pictures (stage placeholder, small map on placement pages) | `getPinsStaticUrl` in `lib/mapConstants.ts` |
| Device checks (390 px touch + 1440 px: framing, sheet, panel, fly-to, viewer, HQ cards, CLS) | `tests/devices/museum.mjs` |

### Layout (2026-12-10)

- The map is the first screen: full width, full height minus the site header
  (`100dvh - 104px` phones, `100vh - 60px` desktop). Title as a small overlay top-left,
  controls top-right, a "scroll for the archive ↓" strip along the bottom.
- Desktop: a 360 px side panel (status, legend, "MoT+++ sites", placements), scrollable on
  its own, collapsible with the tab on its edge. Hover a row = its pin lights; click = the map
  flies there and opens the card; a pin click marks and scrolls its row.
- Phones: the same list as a bottom sheet resting at `--mu-peek` (head + sites + first
  placement; row heights are fixed in museum.css and mirrored in `ROW` in page.tsx, so the
  sheet starts at its exact size). Drag or tap the handle: peek, half, full. A pin or row
  opens the card as its own sheet over the list; swipe it down to return to the map.
- One finger moves the map on phones (it is the whole screen); the page scrolls through the
  sheet and the cue strip. Desktop keeps the wheel for the page (ctrl/⌘ + wheel zooms).
- Every camera move passes the padding of what covers the map (title, controls, panel or
  sheet, cue, an open card), so no pin starts or lands under them.

### Languages: /vi/museum (2026-12-10)

The +1 museum is the first part of the site in Vietnamese, built so the rest can follow:

| What | Where |
|---|---|
| Locales, `/vi` paths, hreflang + canonical (`alternatesFor`), which sections are translated (`TRANSLATED`) | `lib/i18n/locale.ts` |
| Names never translated (MoT+++, a.Farm, +1 salon, "mot \| mót \| hoard", …) and the check | `lib/i18n/protectedNames.ts` |
| Every museum string, EN + VI (page, map, viewer, placement pages, correction form) | `lib/i18n/museum.ts`; the inquiry form: `lib/i18n/museumInquire.ts` |
| The build check (dictionary + Sanity vn* fields keep the protected names; a bad string fails `next build`) | `lib/i18n/museumCheck.ts`, called while /vi pages render |
| Shared page components (English and Vietnamese pages are thin wrappers) | `app/museum/MuseumIndex.tsx`, `PlacementView.tsx`, `inquire/InquireForm.tsx`; `app/vi/museum/**` |
| "en \| vi" switch (remembered in localStorage), the one-time "xem bằng tiếng việt?" offer (never a redirect) | `components/i18n/LangSwitch.tsx` |
| `<html lang="vi">`: rewritten in `out/vi/**` after the build (the root layout is shared), kept across client navigation | `scripts/postbuild-lang.mjs` (npm `postbuild` + `scripts/deploy.js`), `components/i18n/HtmlLang.tsx` |
| Every Vietnamese string for reviewers (generated, not a gate) | `docs/museum-vi.md` ← `npm run museum-vi-doc` |

- Sanity: `museumLocation.vnTitle`, `vnDescription`, `vnMedium`, `vnHostName` (only for a descriptive host
  line like "the street"; names stay as written), photo `vnCaption` / `vnAlt`; `venue.vnSiteLine`, photo
  `vnAlt`. `localized()` / `localizedSite()` in lib/museum.ts swap them in (English where empty), put
  dates in Vietnamese ("tháng 4 năm 2019") and "District 12" as "Quận 12". Titles stay as written, with
  the translation quiet beside them ("flowers · hoa").
- To translate another section: add its prefix to `TRANSLATED`, its strings to a `lib/i18n/<section>.ts`
  dictionary (run through `assertProtected`), and thin pages under `app/vi/`; the switch, hreflang,
  `<html lang>` and the sitemap pattern come with it.

### MoT+++ sites (+1 salon, +1 amanaki)

- `venue` records with `hq == true` and the Studio's "MoT+++ site" fields (name on the map,
  link key, pin, neighbourhood, by appointment, one line, optional photo, which inbox
  "book a visit" mails, order). Solid "+1" pins; their own group above the placements; their
  own card (no photo box when there is no photo). Not placements: not numbered, not counted.
- **The venue `address` is never fetched** for the map or search. The salon is in a residential
  building: its pin is the building (La Astoria complex), its card names the neighbourhood only.
  The venue's `address` field still holds the unit for event pages; see ISSUES.md if that changes.
- "book a visit" is a `mailto:` to the intent-named alias in `lib/contacts.ts` (the record holds
  only the key, e.g. `sales`): no addresses in Sanity.
- `/museum#<key>` (e.g. `#salon`) opens that card, on arrival or when the hash changes on the
  page (header search uses `router.push`, which fires no `hashchange`: the island also watches
  link clicks, `popstate` and the Navigation API). Search indexes the sites with that link.

### Rules

- **Which records show:** `active == true`, published, with a pin. A preview build may set
  `MUSEUM_PREVIEW_INACTIVE=1` to include inactive past records; never for production.
- **Numbering:** oldest = no. 0, by `locationStart` (the 2017 matchbox is no. 0; Đào Tùng's
  *it seems to be*, "the first numbered placement", is no. 1). Listed newest first. A record
  added with an earlier start date renumbers the later ones.
- **Slugs:** there is no slug field. `museumlocation-<x>` ids give `<x>`; any other id (made
  in the Studio) gets `artist-title`. Two placements with one slug fail the build. If URLs
  ever need to be chosen by hand, add a `slug` field and prefer it in `museumSlug()`.
- **Privacy:** `hostEmail`, `contactMethod`, `accessDetails` and `internalNotes` are never
  fetched, so they cannot reach a page, the map's props or any JSON.
- **Excluded people:** every record passes `isExcludedPerson` (now also blocking the NEW3IM
  alias, as in the Studio copy). An excluded artist or host drops the record; a text field
  naming one is blanked; both log `[museum]` at build.
- **Lender:** read from the description's "on loan from …" sentence (there is no field).
- **Photos:** the main image, then `images[]`. A photo under 1200 px is never a hero (it goes
  in the grid at its real size). The matchbox's main image is a drawn placeholder (caption
  starts "placeholder"): shown, never offered in the viewer as a photograph.
- **Keys:** a map key is a placement slug or a site key; a clash fails the build.
- **Badge:** "+1 museum" on profiles = referenced by a public placement
  (`getMuseumArtistSlugs` → `computeBadges({ hasMuseumPlacement })`). `PLUS1_MUSEUM_SLUGS` is gone.
- **Search:** museum results link to `/museum/<slug>/` (same `museumSlug` rule).
- **Viewer:** the shared PhotoSwipe viewer (`components/media/gallery.ts`), one placement's
  photos per opening, so a swipe never crosses into another placement. Back closes it.

### The map

- Basemap: **black-and-white satellite by default** (`satellite-streets-v12`, made grayscale in the
  style itself: raster-saturation -1, contrast -0.12, brightness 0.06-0.9; only district and major-road
  labels, light with a dark halo; nothing added), or the warm street map (`light-v11`, quieted at style
  load). "satellite | map" switches (localStorage `mot:museum:basemap`); an inline script gives a
  visitor who chose the street map the street placeholder before it loads. Pins carry a light halo for
  dark imagery. `filter` goes on `.mapboxgl-canvas` **only** (street map: grayscale + a slight warm
  tint; satellite: none): a filter on `.mapboxgl-canvas-container` or any ancestor blanks the WebGL canvas.
- Camera: Mapbox keeps the padding of the last camera move and counts it again in the next `fitBounds`;
  `fit()` in MuseumMap.tsx drops it first (without moving the view). Fly-tos use a fixed duration:
  with `maxDuration` Mapbox jumps instead of flying when the path is long.
- Hollow numbered pins; pins closer than 30 px on screen are set side by side (recomputed on
  zoom; nos. 1 and 4 share Hoàng Thị Coffee). Tap → a card (bottom sheet on phones, swipe
  down or tap away to close; floating card on desktop) whose photo opens the viewer.
- `cooperativeGestures`: one finger scrolls the page, two move the map; ctrl/⌘ + wheel zooms.
  Mapbox's own controls are not added (site-style +/−, "all", full screen); attribution is
  compact.
- The stage shows a static picture of the pins (grayscale satellite, or street for those who chose it) until the live map fades in over it. If the
  basemap fails to load (tile outage, or a 403 because the page is not on one of the
  token's allowed URLs: previews and localhost), the map falls back to a plain warm ground
  with the pins still working.
- **The token is URL-restricted to the production domains.** Previews on workers.dev and
  localhost get 403 for tiles and static images, so the basemap can only be checked live.
- ISSUE-011 still applies: the map loads by dynamic import; a stale deploy missing its
  chunks blanks it. Fix with a trivial change to `components/MuseumMap.tsx` and a clean
  `npm run deploy`.

## Newsletter subscribe + geo (added 2026-11-17)
- `worker/subscribe.js`, routed from `worker.js`: `POST /api/subscribe` (site footer,
  `components/NewsletterForm.tsx`) and `GET /api/geo` (returns `{tickByDefault}` from
  `request.cf`; false for eu/eea, uk, ch and unknown countries). The a.Farm inquiry
  form (`/api/inquiry`, `subscribe` + `subscribeOrigin`) reuses `upsertSubscriber`.
- Subscribers are rows in the Google Sheet "MoT+++ newsletter subscribers" (tab
  `subscribers`) via the thi-tien service account (domain-wide delegation,
  impersonating info@). Worker secret `GOOGLE_SA_KEY` holds the key JSON.
- Abuse controls: honeypot, 3s time trap, per-ip rate limit (`SUBSCRIBE_LIMITER`
  binding), server-side email validation. Turnstile is built in but OFF: set
  `TURNSTILE_SITE_KEY` in `lib/turnstile.ts` and `wrangler secret put TURNSTILE_SECRET`.
- Existing rows: excluded / bounced / subscribed untouched; unsubscribed -> subscribed.

---

## 13. MoTcyclopedia + events redesign (2026-11-22, branch feat/profiles-events-redesign)

Same design system as +1 trash (warm page, monospace captions/controls, thin icons,
PhotoSwipe viewer). Code map:

| What | Where |
|---|---|
| One build-time fetch of artists, events, works (memoised for the whole export); tiles, events per person, roles, programs, covers | `lib/catalogue.ts` |
| Search folding (đ → d by hand), highlights on the original text | `lib/fold.ts`, `components/ui/Highlight.tsx` |
| /profiles: server-rendered featured pool (72, session-seeded order applied pre-paint by an inline script) + A–Z; client = `ProfilesControls` (browse sheet, search, show more, hover tile); people list fetched on demand from `/profiles/index.json` | `app/profiles/page.tsx`, `ProfilesControls.tsx`, `lib/profileEntries.ts` |
| /profiles/[slug] | `app/profiles/[slug]/page.tsx`, `ProfileIslands.tsx` |
| /events: server-rendered; each archive item is both a card and a list line (CSS `is-grid`/`is-list`, chosen pre-paint); client = `EventsControls`; full-text search index `/events/search.json` loads on first search | `app/events/page.tsx`, `EventsControls.tsx`, `lib/eventEntry.ts` |
| /events/[slug] (EN/VN, read more, gallery, related rows) | `app/events/[slug]/page.tsx`, `EventIslands.tsx` |
| Gallery viewer (photos + video, zoom capped at the real pixels, #view-N share links, back closes) | `components/media/gallery.ts` |
| Drift, keyboard shortcuts (?), your path, wall (localStorage), items index `/items.json` | `components/global/*`, `app/wall/`, `app/items.json/route.ts`, `lib/wall.ts`, `lib/path.ts` |
| Suggest a correction: `POST /api/correction` emails admin@ via Gmail API as info@ (service account, scope gmail.send). Nothing stored anywhere | `components/ui/Correction.tsx`, `worker/correction.js` |
| Notify me: `/api/subscribe` with `artist` → subscribers sheet, tag "new works: <name>"; excluded/bounced rows untouched | `components/ui/NotifyMe.tsx`, `worker/subscribe.js` |
| Anonymous click counts `POST /api/t` → Workers Analytics Engine (binding commented out until enabled for the account) | `worker/correction.js`, `wrangler.toml` |

**Rules kept in code:**
- Bios: a profile with a Sanity record shows its Sanity bio only (no JSON / event-text
  fallback). `scripts/check-bios.mjs` runs before every build (npm `prebuild`, and
  `scripts/deploy.js`) and fails on shared sentences, event copy, or another profile as a
  bio's subject (BIO-AUDIT-2026-11-22).
- Read more collapses visually only: the full text is always in the HTML (both EN and VN).
- No trackers: YouTube loads from youtube-nocookie.com and Vimeo with dnt=1, Bandcamp and
  all players only after a tap (`components/ui/ClickToPlay.tsx`). No analytics/pixel/embed scripts.
- Logos are never covers; posters are never the event-page hero (they stay in the gallery).
- Titles and labels the code builds use " · " as the separator, never " — " (em dashes left in titles
  come from the Sanity text). A page with no image of its own sets `...pageTitle("…")` (lib/og.ts) so
  its og/twitter titles are its own, not the homepage's. +1 trash work titles that collide get year,
  medium or size added (`titleDistinction` in lib/trashWork.ts).
- Every content image has alt text: its own (Sanity `alt`) or derived: the event title, the person's
  name, "<title>, <artist>" for works and placements, "<event or person>: <caption>" in galleries.
  Only aria-hidden copies keep `alt=""` (blurred placeholders, preload strips, static map stand-ins).
- Images are never drawn larger than their real pixels (tiles: shown at native size on
  the card tone; viewer: max zoom = 1:1). Legacy R2 sizes are probed at build and cached
  in `.cache/probe-sizes.json`.
- New Sanity fields: artist `disciplines` (+`disciplinesNeedReview`; the site ignores
  unreviewed ones), `basedIn`, `sortName` (+`sortNameNeedsReview`), `portraitSource`;
  event `venue` (→ `venue` type), `videos[]`, `coverImage` (+`coverImageNeedsReview`).
