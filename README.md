# MoroccoTechJobs

A personal web app for searching IT jobs in Morocco, saving the interesting ones and tracking applications.
The back end is a **Laravel 12** REST API and the front end is an **Angular 21** app, in French and English.

![Dashboard: jobs by city, newest jobs and applications](docs/screenshots/dashboard.png)

> **Work in progress.** Every page reads and writes through the Laravel API. The job offers, the collection history
> and the first notifications are fictional demo data: the app doesn't collect real offers or send emails yet.

## Features

| Feature | Status |
|---|---|
| Job search with filters, sorting and pagination | ✅ Laravel API |
| Job details and saved jobs | ✅ Laravel API |
| French / English interface, light and dark mode | ✅ Done |
| Application tracking on a Kanban board | ✅ Laravel API |
| Market analytics | ✅ Laravel API |
| CV matching (PDF) with an explainable score | ✅ Laravel API |
| Managing job sources and saved searches | ✅ Laravel API |
| In-app notifications and preferences | 🟡 Laravel API, with demo notifications |
| Collecting real offers, removing duplicates, sending emails | ⬜ Planned |
| Sign-in | ⬜ Planned (single-user mode for now) |

| Job search | Job page | Market, dark mode |
|---|---|---|
| ![Job search](docs/screenshots/job-search.png) | ![Job page](docs/screenshots/job-page.png) | ![Market analytics](docs/screenshots/market.png) |

## Design

Colour means place. Each Moroccan city paints its *petits taxis* its own colour, so each city has one here too:
Casablanca is red, Rabat is blue. The interface itself stays in ink on white. On a job, a solid city plate means
you go there, and a hollow one means the job is remote. The colours are in
[`city.ts`](frontend/src/app/shared/city.ts) and the rest of the theme is in [`styles.scss`](frontend/src/styles.scss).

## Technical highlights

- **Accent-insensitive search:** `developpeur` finds "Développeur". Every word must match the title, company, category or a skill.
- **Layered API:** form requests validate, thin controllers delegate to a service, and API resources shape the JSON.
- **Explainable CV matching:** the same CV and job always give the same score, with its breakdown and missing skills. No AI service receives the CV. Weights and preferences are in [`config/matching.php`](backend/config/matching.php).
- **Protection against SSRF:** links added as job sources can't point to a private network, even written as `http://2130706433`.
- **Interface without a back end:** set `useMockApi: true` in `environment.ts` to work on the front end alone.
- **Filters in the URL:** any search can be bookmarked or shared.
- **Optimistic updates:** saving a job or moving a card is instant, and undone if the server refuses.
- **Type-checked translations:** a missing French string fails the build.

## Tech stack

| Part | Technologies |
|---|---|
| Back end | PHP 8.2+, Laravel 12, SQLite, PHPUnit |
| Front end | Angular 21 (signals, zoneless), TypeScript, Angular Material, RxJS, Chart.js, Vitest |

## Getting started

### Requirements

- PHP 8.2 or later, with the `pdo_sqlite` extension
- Composer 2
- Node.js 22.12 or later in the 22.x line, or 24+
- npm

### Windows: one command

```powershell
.\start.bat
```

On the first run, it installs the dependencies, creates `.env`, and creates the database with demo data.
Then it starts both servers and opens <http://localhost:4200>.

After getting a new version of the code, run `.\start.bat -Migrate` once to update the database. Your data is kept.

### Manual setup

**1. API** (first terminal)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php -r "touch('database/database.sqlite');"
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=8000
```

**2. Web app** (second terminal)

```bash
cd frontend
npm install
npx ng serve --port 4200
```

Open <http://localhost:4200>. The Angular development server forwards `/api` calls to Laravel.

> **Keep the API on your own machine.** With `SINGLE_USER=true`, there is no sign-in: anyone who can reach the API
> acts as the local user.

## Tests

```bash
cd backend && php artisan test
```

```bash
cd frontend && npx ng test --watch=false
```

The Laravel tests use an in-memory database, so your local data is safe.

## API

All endpoints are under `/api/v1`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/jobs` | Search jobs |
| GET | `/jobs/{id}` | Job details |
| GET | `/jobs/latest` | Newest jobs |
| GET | `/jobs/featured` | Best matches for your CV, or the newest jobs without a CV |
| GET | `/jobs/skills` | Skills with their number of jobs |
| GET | `/jobs/filters` | Filter options with their number of jobs |
| GET | `/saved-jobs` | List saved jobs |
| POST | `/saved-jobs/{id}` | Save a job |
| DELETE | `/saved-jobs/{id}` | Remove a saved job |
| GET, POST | `/applications` | List or add applications |
| GET, PATCH, DELETE | `/applications/{id}` | Read, change or delete an application |
| GET | `/analytics/overview` | Main figures |
| GET | `/analytics/jobs-by-city`, `-category`, `-experience`, `-work-mode`, `-source` | Jobs per value |
| GET | `/analytics/jobs-over-time`, `/top-skills`, `/top-companies` | Trends and rankings |
| GET | `/ai/cv` | List CVs |
| POST | `/ai/cv/upload`, `/ai/cv/{id}/analyze` | Upload a PDF, then extract its skills and score every job |
| POST | `/ai/match/{jobId}` | Score one job |
| GET | `/ai/recommendations`, `/ai/matches` | Best jobs, latest scores |
| GET, POST | `/sources` | List or add job sites |
| GET, PATCH, DELETE | `/sources/{id}` | Read, change or delete a site |
| GET | `/sources/{id}/runs`, `/collection-runs` | Collection history |
| POST | `/sources/{id}/collect` | Not built yet: answers 422 with an explanation |
| GET | `/notifications` | List notifications |
| PATCH, POST | `/notifications/{id}/read`, `/notifications/read-all` | Mark as read |
| GET, PATCH | `/notification-settings` | Preferences |
| GET, POST | `/search-profiles` | List or add saved searches |
| PATCH, DELETE | `/search-profiles/{id}` | Change or delete a saved search |

Send `Accept-Language: fr` to get messages in French.

`GET /jobs` accepts `keyword`, `city`, `experience`, `contract`, `work_mode`, `source`, `skill`, `sort`, `direction`,
`page` and `per_page`. For example:

```http
GET /api/v1/jobs?keyword=laravel&city=Rabat&experience=junior&sort=published_at&direction=desc
```

## Project structure

```text
├── backend/                 Laravel API
│   ├── app/Http/            Controllers, requests, resources, middleware
│   ├── app/Services/        Search, CV matching, analytics
│   ├── database/            Migrations, factories, demo data
│   └── tests/Feature/       API tests
├── frontend/src/app/        Angular app
│   ├── core/                Services, interceptors, guards, translations, mock API
│   ├── features/            One folder per page
│   └── shared/              Models, components, pipes
└── start.bat, start.ps1     Windows launcher
```

## Documentation

- [Technical blueprint](MoroccoTechJobs_Technical_Blueprint.md): the full design and roadmap
- [Build log](BUILD_LOG.md): decisions, problems and fixes
- [Job sources research](SOURCES_RESEARCH.md): what each job site allows, checked before any collection

## Roadmap

1. Collect real offers, starting with a public RSS feed
2. Detect duplicates across sites
3. Create notifications from real events and send emails
4. Add sign-in with Laravel Sanctum
5. Move to PostgreSQL, then add Docker and GitHub Actions
