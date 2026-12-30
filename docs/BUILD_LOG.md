# MoroccoTechJobs — Build Log

How the project has been built so far, step by step, with the decisions behind it and the problems encountered.
Source specification: [`MoroccoTechJobs_Technical_Blueprint.md`](MoroccoTechJobs_Technical_Blueprint.md).

> **Status (2026-12-28):** every page runs on the Laravel API and its database, with fictional demo jobs.
> Collecting real offers, sending emails and sign-in are **not built yet**. Sections are in date order, so the
> older ones describe the mock API that was used before.

---

## 1. Starting point

The folder contained only the technical blueprint. The blueprint lists four decisions to make
before scaffolding (§20), so the first step was checking what was installed on the machine.

### Environment audit

| Tool | Found | Notes |
|---|---|---|
| PHP | 8.2.12 (XAMPP) | Has `pdo_sqlite`, `pdo_mysql`, but **not** `pdo_pgsql` |
| Composer | 2.8.10 | OK |
| Node.js / npm | 22.17.1 / 10.9.2 | Too old for the newest Angular CLI (see §4) |
| Git | 2.50.1 | OK (the folder isn't a git repository yet) |
| Docker | **not installed** | |
| PostgreSQL | **not installed** | |
| Redis | **not installed** | |
| Angular CLI | not installed globally | Used through `npx` |

Commands used:

```bash
for c in php composer node npm ng docker git psql redis-server; do $c --version; done
php -m | grep -iE "pdo|pgsql|sqlite"
```

### Decisions taken

| Decision | Choice | Why |
|---|---|---|
| Database for development | **SQLite now, PostgreSQL later** | Needs no installs. Laravel migrations stay portable, so switching later is a `.env` change. |
| Queue / cache | Laravel `database` driver (instead of Redis) | Redis isn't installed. Switching later only means changing the `QUEUE_CONNECTION` and `CACHE_STORE` settings. |
| Angular UI library | **Angular Material** (+ CDK) | Ready-made tables, paginators and form fields. The CDK provides drag-and-drop for the Kanban board. |
| Scope | **The full blueprint** (all 8 weeks) | I wanted the whole design, built in phases. |
| Authentication | Laravel Sanctum, cookie-based SPA login | The blueprint recommends it. |

---

## 2. Project layout

```text
JobSearch/
├── docs/
│   ├── MoroccoTechJobs_Technical_Blueprint.md   # the specification
│   ├── BUILD_LOG.md                             # this file
│   └── SOURCES_RESEARCH.md                      # what each job site allows
├── backend/                                     # Laravel 12 REST API
└── frontend/                                    # Angular 21 SPA
```

---

## 3. Backend (Laravel)

### 3.1 Create the project

```bash
composer create-project laravel/laravel backend --no-interaction --prefer-dist
```

Composer picked **Laravel 12.73**, the newest release that supports PHP 8.2.
The installer also created `database/database.sqlite` and ran the default migrations.

### 3.2 API scaffolding + Sanctum

```bash
php artisan install:api --no-interaction
```

This added `routes/api.php`, `config/sanctum.php` and the `personal_access_tokens` migration.

### 3.3 Extra packages

```bash
composer require symfony/dom-crawler symfony/css-selector smalot/pdfparser
```

| Package | Purpose (blueprint section) |
|---|---|
| `symfony/dom-crawler` + `symfony/css-selector` | Reading public job pages that permit it (§2, §5) |
| `smalot/pdfparser` | Extracting text from uploaded PDF CVs (§12) |

### 3.4 Fix: `jobs` table name collision

**Problem:** Laravel's default migration `0001_01_01_000002_create_jobs_table.php` creates a table
called `jobs` for the **queue**. The blueprint's main domain table (§7.4) is also called `jobs`.

**Fix:** move the queue to a table called `queue_jobs`, so the domain table keeps the readable name.

```bash
# migration: Schema::create('jobs') -> Schema::create('queue_jobs')
sed -i "s/Schema::create('jobs'/Schema::create('queue_jobs'/; \
        s/Schema::dropIfExists('jobs')/Schema::dropIfExists('queue_jobs')/" \
    database/migrations/0001_01_01_000002_create_jobs_table.php

# config/queue.php default table name
sed -i "s/env('DB_QUEUE_TABLE', 'jobs')/env('DB_QUEUE_TABLE', 'queue_jobs')/" config/queue.php

php artisan migrate:fresh --force
```

Result: tables `users`, `cache`, `queue_jobs`, `job_batches`, `failed_jobs` and
`personal_access_tokens` created successfully.

> The same name exists in code: Laravel's queued jobs live in `App\Jobs\*`, and the blueprint
> wants a model at `App\Models\Job`. Namespaces keep them apart. Where both appear in one file,
> the model will be imported under an alias.

---

## 4. Frontend (Angular)

### 4.1 Problem 1 — Node version too old for the latest CLI

The first attempt, `npx @angular/cli@latest new frontend`, failed with:

```text
The Angular CLI requires a minimum Node.js version of v22.22.3 or v24.15.0 or v26.0.0.
```

Checking older majors showed that **Angular 21** still supports Node `^22.12.0`:

```bash
npm view @angular/cli@21 engines.node   # '^20.19.0 || ^22.12.0 || >=24.0.0'
```

So the project is pinned to Angular 21 rather than requiring a Node upgrade:

```bash
npx -y @angular/cli@21 new frontend --routing --style=scss --ssr=false \
    --skip-git --defaults --interactive=false
```

### 4.2 Problem 2 — npm crash: `Cannot read properties of null (reading 'edgesOut')`

The project files were generated, but `npm install` crashed. The npm debug log showed the crash
inside npm's dependency resolver (`#loadPeerSet` in `build-ideal-tree.js`) while it was processing
`vitest`'s peer dependencies. That's a bug in npm 10.9, not in the project. Deleting
`node_modules` and `package-lock.json` didn't help.

**Fix:** skip peer-dependency resolution, and make it permanent in a project-level `.npmrc` so that
later installs (and CI) behave the same way:

```bash
npm install --legacy-peer-deps
echo "legacy-peer-deps=true" > .npmrc
```

### 4.3 UI and chart libraries

```bash
npm install @angular/material@21 @angular/cdk@21 chart.js@4
```

Installed versions: Angular **21.2.26**, CLI **21.2.30**, Material / CDK **21.2.14**, Chart.js **4**.

> `ng add @angular/material` wasn't used, because it runs `npm install` internally and would hit
> the same npm bug. The Material theme will be configured by hand in `src/styles.scss`.

### 4.4 Dev proxy (needed for Sanctum)

Sanctum's cookie login only works when the browser treats the SPA and the API as the **same site**.
Instead of setting up cross-origin access, Angular's dev server forwards `/api` and `/sanctum`
to Laravel.

`frontend/proxy.conf.json`:

```json
{
  "/api":     { "target": "http://127.0.0.1:8000", "secure": false, "changeOrigin": false },
  "/sanctum": { "target": "http://127.0.0.1:8000", "secure": false, "changeOrigin": false }
}
```

Registered in `angular.json` → `projects.frontend.architect.serve.options.proxyConfig`.
In production, Nginx will do the same job.

---

## 5. Running the project

### One-click launcher (recommended)

Double-click **`start.bat`**, or run `.\start.ps1` from PowerShell. The script:

1. Checks that `php`, `composer`, `node` and `npm` are installed.
2. Does first-run setup when needed: `composer install`, `.env` and app key, the SQLite file plus migrations, `npm install`.
3. Starts each server in its own window, and skips any server whose port is already in use.
4. Waits until both servers respond, then opens http://localhost:4200.

Options: `-NoBrowser` (don't open the browser), `-Migrate` (run pending migrations first).

> **Bug found while testing the script:** the Angular dev server listens on `::1` (IPv6) only,
> while Laravel listens on `127.0.0.1` (IPv4). A port check against `127.0.0.1` alone missed the
> running Angular server and started a duplicate. The check now tries both loopback addresses.

### Manual start

Open two terminals:

```bash
# Terminal 1 — API
cd backend
php artisan serve --host=127.0.0.1 --port=8000

# Terminal 2 — SPA
cd frontend
npx ng serve --port 4200
```

Then open **http://localhost:4200**.

### Verification performed

```bash
curl -o /dev/null -w '%{http_code}' http://127.0.0.1:8000/up                    # 200
curl -o /dev/null -w '%{http_code}' http://localhost:4200/                      # 200
curl -o /dev/null -w '%{http_code}' http://localhost:4200/sanctum/csrf-cookie   # 204
```

The last check confirms that the browser → Angular → Laravel proxy works for login.

---

## 5b. Phase 2 — Angular frontend (complete)

> **Since then:** the pages use the real Laravel API (see [2026-12-28](#every-page-on-the-laravel-api-2026-12-28)).
> The mock API described here is now optional.

Every page from blueprint §11 is built: login/register, dashboard, job search, job details,
saved jobs, applications Kanban, market analytics, CV matching, sources, notifications and settings.

### Development mock API

The Laravel endpoints didn't exist at this stage, so `src/app/core/mock/` has a fake backend:

- `mock-db.ts`: 72 seeded demo jobs, 6 sources, applications, collection runs, CVs, matches.
  It uses a seeded PRNG, so every reload produces the same data. Companies are fictional and
  links point to `example.com`.
- `mock-api.interceptor.ts`: answers every blueprint §9 endpoint, returning Laravel's response
  shapes (`{ data }` and `{ data, meta }`).
- It's controlled by `useMockApi` in `src/environments/environment.ts`. Production builds swap in
  `environment.prod.ts`, where it's `false`. A **"Demo data"** chip in the top bar shows when it's on.
- **To use the real backend:** set `useMockApi: false`. The services call `/api/v1/*` through the proxy unchanged.

### Architecture

| Folder | Contents |
|---|---|
| `core/services/` | One service per API area (auth, jobs, applications, analytics, ai, sources, notifications, search-profiles) |
| `core/interceptors/` | `api` (cookies plus `Accept: application/json`) and `error` (401 → login, 5xx → snackbar) |
| `core/guards/` | `authGuard` and `guestGuard` (functional guards, with one `/auth/me` check per page load) |
| `shared/models/` | TypeScript types that mirror the Laravel API Resources and the database schema |
| `shared/components/` | `job-row`, `match-star`, `chart` (Chart.js wrapper), `empty-state` |
| `features/*` | One lazy-loaded page per route |

Key choices:

- **Zoneless Angular 21:** all component state lives in `signal()`s.
- **Filters live in the URL:** `/jobs?city=Rabat&experience=junior` can be shared and bookmarked.
- **Optimistic updates** for save, Kanban moves and source toggles, rolled back on error.
- **Sanctum-ready:** `withXsrfConfiguration` (XSRF-TOKEN → X-XSRF-TOKEN) and `withCredentials`.

### Design

> **Since then:** this first design was replaced. Colour now stands for the city, on a black-and-white interface.
> The current rules are at the top of [`styles.scss`](../frontend/src/styles.scss).

- **Colours:** Majorelle blue `#3346D3`, saffron `#E9A23B` for match scores, cedar `#1E7A5A` for
  positive states, navy ink `#1A1F3D` for text, mist `#F3F5FA` background. Dark mode follows the OS setting.
- **Type:** Schibsted Grotesk only, with tabular numbers for counts and salaries.
- **Layout:** jobs are dense rows with a source-coloured stripe, not cards.
- **The one decorative element:** an eight-pointed star (khatam) that only shows the match score.

### Light / dark mode switch

- **Top bar and login page:** a sun/moon button flips between light and dark.
- **Settings → Appearance:** *Match device*, *Light* or *Dark*.
- **How it works:** `ThemeService` (`core/services/theme.service.ts`) sets `data-theme` on `<html>`.
  In `styles.scss`, the dark tokens live in a `dark-tokens` mixin that's applied in two cases:
  the OS prefers dark *and* the user didn't force light, or the user forced dark.
  `color-scheme: dark` also flips every Material component.
- **Saved** in `localStorage` (`mtj.theme`). An inline script in `index.html` applies it before
  Angular loads, so there's no white flash on reload.
- **Charts:** Chart.js paints with colours read when the chart is created, so each chart config on
  the Market page depends on `theme.effective()` and re-renders when the theme changes.
- **Contrast fixes:** the login panel uses a fixed `--mtj-brand` blue, and the avatar text uses the
  surface colour. Both had white text on a blue that dark mode makes lighter.
- **Verified in the browser:** switching on the dashboard and login page, the choice surviving in-app
  navigation, charts re-rendering live, a full reload staying dark with no flash, and Settings
  showing the right option.

### Choosing and adding recruitment sites (Sources page)

- **Choose what's collected:** each site has an on/off switch, and the page header says
  "Collecting from X of Y sites". Search-link sites aren't counted, because nothing is collected from them.
- **Add a site** (dialog) with one of three *generic* collection methods, so no per-site code is needed:

  | Method | Stored as | What the backend must implement |
  |---|---|---|
  | Career page with structured job data | `connector_type: HTML`, `configuration.method: jsonld` | One parser for schema.org `JobPosting` JSON-LD |
  | RSS / Atom feed | `connector_type: RSS` (new value) | One feed parser |
  | Search link only | `connector_type: EXTERNAL`, `configuration.search_url_template` | Nothing to collect; builds `{keyword}`/`{city}` links |

- **Edit / delete (every site):** the pencil button opens "Edit or delete".
  - Sites you added: everything is editable.
  - Built-in sites: the **links** (website, plus jobs page or search link), interval and on/off switch
    can be changed. The name and collection method stay fixed, because their reader is written for that
    site. The dialog warns you to keep links on the same website.
  - **Any site can be deleted** after a confirmation. Collected jobs stay searchable, and a deleted
    built-in site can be added back with "Add a site".
  - Changed links go through the same URL safety and duplicate checks as new sites.
- **Safety and compliance:**
  - `shared/url-safety.ts` rejects non-http(s) schemes, embedded credentials, localhost/`.local`/`.internal`
    hosts and private IPs, including `169.254.169.254` (blocks SSRF, blueprint §17).
    **The Laravel backend must repeat this check after DNS resolution.**
  - Collected methods require confirming the site's terms and robots.txt allow collection (blueprint §4).
  - Duplicate sites are rejected (same hostname, ignoring `www.`), and the interval is at least 1 hour.
- **New API endpoints** (beyond the blueprint's §9 list): `POST /sources`, `DELETE /sources/{id}`.
  `PATCH /sources/{id}` now accepts every field for user-added sources.
- **Mock fix found while testing:** the mock returned its own objects, so a later `push` changed component
  state behind Angular's back (`NG0100`). Responses are now `structuredClone`d, which mimics JSON
  over the network.
- **Verified in the browser:** unsafe URLs rejected, terms required, site added, duplicate rejected by the
  server (dialog stays open), search-link preview, delete, and built-in sites protected. No console errors.
  Unit tests: 10/10.

### More built-in sources (2026-11-20)

The sites I wanted to add: ReKrute, Emploi.ma, Bayt.com, Job.ma, Indeed, ANAPEC, Madhoun, Wadifate and MarocAnnonces.

| Site | Outcome |
|---|---|
| ReKrute, Emploi.ma, Indeed, ANAPEC | Already built in, so skipped |
| **Bayt.com** | Added: `https://www.bayt.com/en/morocco/jobs/` (confirmed by web search) |
| **MarocAnnonces** | Added: `https://www.marocannonces.com` (well-known classifieds site) |
| Wadifate | Skipped. Possible matches were `wadifapublic.ma` and `alwadifa-maroc.com` |
| Job.ma | Skipped. The domain wasn't found by search |
| Madhoun | Skipped. No site was found |

Any of the skipped sites can be added later with **Add a site** once the address is known.

Second batch, the same day:

| Site | Outcome |
|---|---|
| **Emploi-public.ma** | Added: `https://www.emploi-public.ma` (official public-sector recruitment portal) |
| **Alwadifa-maroc.com** | Added: `https://www.alwadifa-maroc.com` (public-sector jobs) |
| Emploi.ma | Already built in, so skipped |

**Before writing the real Bayt and MarocAnnonces connectors, check their terms and robots.txt** (blueprint §4).

### Problems found while building, and how they were fixed

| Problem | Fix |
|---|---|
| A bash heredoc with many files failed on quoting, so nothing was written | Wrote files with the editor tool instead |
| `python` on Windows is the Microsoft Store stub and hung waiting for input | Stopped the task and edited with the editor tool |
| `@angular/animations` isn't installed (Material 21 doesn't need it) | Removed `provideAnimationsAsync()` |
| Angular templates don't allow computed keys: `apply({ [f.key]: '' })` | Moved it into a `removeFilter(key)` method |
| The dev server got stuck on errors from while files were still being written | Restarted `ng serve` |
| Blank screen on full reload while the guard checks the session | Added a route progress bar in `app.ts` |
| Notification badge on an `aria-hidden` icon (screen readers missed the count) | Moved `matBadge` onto the button |
| Phone: top bar overflowed, so the user menu was off-screen | Gave the flex search form `min-width: 0` |
| Phone: 7 stacked filters filled the first screen | Keyword only, plus a "Filters (n)" toggle |

### Verification

- `ng build` (production): no errors or warnings, **139 kB** compressed initial download.
  Chart.js only loads with the Market page.
- `ng test`: 6/6 passing (root component, salary formatting, relative time, Kanban rule).
- Checked in a real browser with Playwright at 1440 px and 390 px: login, dashboard, search with
  URL filters, job details plus match calculation, Kanban, analytics. No console errors, and no
  horizontal overflow on phones.

---

## 6. Known deviations from the blueprint

| Blueprint | Current | Reason / how to return to it |
|---|---|---|
| PostgreSQL 16+ | SQLite | No Postgres installed. Enable `extension=pdo_pgsql` in `C:\xampp\php\php.ini`, run Postgres (Docker or a native install), then set `DB_CONNECTION=pgsql` in `.env`. |
| Redis queues/cache | `database` driver | No Redis installed. Set `QUEUE_CONNECTION=redis` and `CACHE_STORE=redis` once it's available. |
| Latest Angular | Angular 21 | Node 22.17.1. Upgrade Node to ≥ 22.22.3 to move to the latest version. |
| Queue table `jobs` | `queue_jobs` | Frees `jobs` for the job-vacancy domain. |
| — | `.npmrc` with `legacy-peer-deps=true` | Works around the npm 10.9 crash. Can be removed after upgrading npm. |

---

## 7. Next steps (remaining roadmap)

> **Since then:** much of this plan is done. The current list is in the [README](../README.md#roadmap).

Planned order, following blueprint §16 and §20:

1. **Schema:** four domain migrations — catalog (`sources`, `companies`, `skills`),
   jobs pipeline (`jobs`, `job_sources`, `job_skills`, `collection_runs`, plus `duplicate_candidates`),
   user workspace (`saved_jobs`, `applications`, `user_skills`, `search_profiles`, plus `notification_settings`)
   and AI/notifications (`cvs`, `job_matches`, `notifications`).
2. Models, factories, and seeders with demo Moroccan IT jobs.
3. Sanctum auth endpoints (`/api/v1/auth/*`) and `GET /api/v1/jobs` with filters.
4. Angular: Material theme, layout shell, login, job search and job details pages.
5. Collection pipeline: `JobSourceConnector` contract, DTOs, normalizer, `collection_runs`.
6. Deduplication engine (fingerprint → normalized → weighted similarity `S = 0.35T + 0.25C + 0.15L + 0.25D`).
7. Saved jobs, applications Kanban (CDK drag-and-drop), search profiles.
8. Analytics endpoints and charts.
9. CV upload/parsing and matching (`M = 0.50S + 0.20E + 0.15C + 0.15L`), notifications, scheduler.
10. Docker Compose (Postgres + Redis), GitHub Actions, tests, README.

---

## Sign-in turned off: single-user mode (2026-11-21)

The app is for one person, so sign-in is switched off with `authEnabled: false` in
`frontend/src/environments/environment*.ts`. The login code is still there, only switched off.

| Area | When `authEnabled` is false |
|---|---|
| `/login` route | Not registered, so the URL goes to the dashboard |
| `AuthService.ensureLoaded()` | Returns `environment.localUser` without calling `/auth/me` |
| Error interceptor | A 401 response no longer redirects to `/login` |
| Mock API | No session check |
| Top bar | Account menu (Sign out) hidden. Settings is still in the sidebar |
| Dashboard / Settings | Greeting without a name if `localUser.name` is empty. "Signed in as…" hidden |

**To bring sign-in back:** set `authEnabled: true` in both environment files, and build the
Sanctum `/api/v1/auth/*` endpoints (roadmap step 3).
**Backend note:** while the flag is off, don't put API routes behind `auth:sanctum`. Keep the
API on localhost only, because it has no login protecting it.

---

## French / English interface (2026-11-29)

You can switch the whole interface between English and French: use the **FR/EN** button in the
top bar or **Settings → Language**. The choice is saved in `localStorage` (`mtj.lang`) and sets
`<html lang>`. Job data (titles, descriptions, company names, notification text from the API) is
not translated.

| Piece | Where |
|---|---|
| Language state, `t()`, `tn()` (plurals), `setLang()` | `src/app/core/i18n/i18n.ts` |
| Strings | `core/i18n/en.ts` holds the keys. `fr.ts` is typed against it, so a missing French string fails the build |
| Templates | `{{ 'key' \| t }}` (`shared/pipes/t.pipe.ts`, impure so it re-renders on a switch) |
| Tab titles | Route `title` is a key. `I18nTitleStrategy` in `core/i18n/i18n-providers.ts` |
| Paginator labels | `PAGINATOR_I18N` in `core/i18n/paginator-intl.ts`. Add it to `providers` of any page with a `<mat-paginator>` |
| Enum labels | `experienceLabel()`, `workModeLabel()`, `enumLabel()`… in `shared/labels.ts` (the old `*_LABELS` maps are gone) |

**API contract note:** `GET /analytics/jobs-by-experience` and `/jobs-by-work-mode` now return raw
enum values as `label` (`junior`, `remote`). The UI translates them. The Laravel endpoints
should do the same when they're built. Filter options (`/jobs/filters`) are labelled by `value` in the
UI, so their `label` doesn't matter for experience, contract or work mode.

**Not translated:** the login page (sign-in is switched off) and the mock job data.
Initial bundle: 150 kB compressed (was 139 kB). The 11 kB difference is the two dictionaries.

---

## First real backend slice: jobs and saved jobs (2026-11-30)

The job search, job detail, dashboard "latest/featured" lists and bookmarks now come from Laravel
(SQLite). Every other page is still answered by the Angular mock API.

**Layers (MVC + service):**

| Layer | File(s) |
|---|---|
| Migrations (blueprint §7.2–7.8) | `database/migrations/2026_11_30_000001_create_jobs_catalog_tables.php` (`sources`, `companies`, `skills`, `jobs`, `job_sources`, `job_skills`), `…000002_create_saved_jobs_table.php` |
| Models | `app/Models/Job.php`, `Company`, `Skill`, `Source`, `JobSource` (pivot), `User::savedJobs()` |
| Business logic | `app/Services/Jobs/JobSearchService.php`: keyword/filters/sort, filter counts, latest, featured |
| Validation | `app/Http/Requests/SearchJobsRequest.php` (unknown enum values give a 422) |
| Controllers (thin) | `app/Http/Controllers/Api/V1/JobController.php`, `SavedJobController.php` |
| JSON "view" | `app/Http/Resources/JobResource.php`, the same shape as the Angular `Job` interface |
| Routes | `routes/api.php` under `/api/v1` |
| Tests | `tests/Feature/JobApiTest.php` (8 tests) |

**Decisions:**
- **Accent-insensitive search** uses the blueprint's `normalized_*` columns. `App\Support\Text::fold()`
  ("Développeur" → "developpeur") runs in model `saving` events and on the keyword, so a plain
  `LIKE` works on SQLite and PostgreSQL alike. Every word of the keyword must match the title,
  company, category or a skill. `%` and `_` are stripped.
- **Hidden statuses:** `expired` and `closed` jobs are left out of every list and return a 404 on detail.
  Old jobs are `unverified`, not hidden (blueprint §7.4).
- **Single-user mode on the server:** `App\Http\Middleware\ActAsLocalUser` (on the `api` group, flag
  `SINGLE_USER=true` in `.env`) makes every request act as the first user, created on first use.
  Controllers just use `$request->user()`. To bring sign-in back, remove the middleware and add `auth:sanctum`.
- **API errors are always JSON.** A 404 body is `{"message":"Resource not found."}`, the same as the mock (`bootstrap/app.php`).
- **Not real at this stage:** `match_score` was `null`, sorting by match fell back to newest first, and `featured`
  returned the newest jobs. CV matching came later (see [2026-12-28](#every-page-on-the-laravel-api-2026-12-28)).

**Demo data:** `database/seeders/data/demo_jobs.json` holds the mock's 72 fictional jobs, with the same IDs,
so mock pages (applications, matches) still point at the same vacancies. Dates are stored as
"hours ago", relative to when you seed. Regenerate it after changing `mock-db.ts` by bundling a small
export script with `npx esbuild … --bundle --platform=node` and running it with node.

**Frontend switch:** in `core/mock/mock-api.interceptor.ts`, `SERVED_BY_LARAVEL` lists the paths that bypass
the mock (`/jobs…`, `/saved-jobs…`). Add each new backend slice there. When it covers everything,
set `useMockApi: false`.

**Problem found:** the seeder first failed with `UNIQUE constraint failed: skills.normalized_name`.
PHP arrow functions (`fn`) capture variables *by value*, so a `$skills[$name] ??= …` cache inside
`array_map(fn …)` never filled. Fixed with a plain `foreach`.

**Reset the database:** `cd backend; php artisan migrate:fresh --seed`. `start.ps1` now seeds a brand-new database.

**Verification:** `php artisan test` passes 10 tests. curl confirmed search, filters, detail, 404, 422 and save/unsave.
In the browser, `/jobs`, `/jobs/3` and the dashboard load from `127.0.0.1:8000` (seen in the network panel)
with no console errors. `ng build` passes.

---

## Every page on the Laravel API (2026-12-28)

Applications, analytics, sources, CV matching, notifications, settings and saved searches now read and write
the database. `useMockApi` is `false`; setting it to `true` runs the interface alone on in-memory data
(the `SERVED_BY_LARAVEL` list is gone).

| Area | Files |
|---|---|
| Tables (blueprint §7.9–7.15) | `2026_12_28_000001_create_user_activity_tables.php` |
| CV matching | `app/Services/Matching/` (`CvReader`, `SkillExtractor`, `MatchingService`), `config/matching.php` |
| Analytics | `app/Services/Analytics/MarketAnalytics.php` |
| Link safety | `app/Support/PublicUrl.php`, used by `SourceRequest` |
| French messages | `lang/fr.json`, `SetLocale` middleware, `Accept-Language` sent by `api.interceptor.ts` |
| Demo data | `database/seeders/DemoActivitySeeder.php` |
| Tests | `ActivityApiTest`, `SourceApiTest`, `MatchingApiTest`, `AnalyticsApiTest` |

**Decisions:**
- **Differences from the blueprint:** skills belong to a CV (`cv_skills`) instead of `user_skills`, so a new CV starts
  clean. `job_matches` keeps only the latest score per job. The text of a CV is not stored: only its skills are,
  and the PDF stays in `storage/app/private/cvs` (ignored by Git).
- **Skills are found by name**, whole words only, among the skills the jobs ask for. Other spellings are in
  `config/matching.php`. A scanned CV has no text and gets a clear error.
- **"Collect now" doesn't invent results.** There is no collector yet, so it answers 422 and says so.
- **Notification texts are built when read** from a type and its data, so they follow the interface language.
- **Another user's data is a 404:** every query starts from `$request->user()`.
- **The future collector must check links again** after resolving the host name: a public name can point to a private address.

**Still fictional or not built:** job offers, collection history, demo notifications, email sending (the preferences are
only stored), sign-in. The "Demo data" label is controlled by `demoData` in `environment.ts`.

**Existing database:** `php artisan migrate`, then `php artisan db:seed --class=DemoActivitySeeder`. It keeps what is
already there. `migrate:fresh --seed` also refreshes the dates of the demo jobs, but erases everything first.
