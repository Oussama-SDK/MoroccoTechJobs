# MoroccoTechJobs

A personal web app for searching IT jobs in Morocco, saving the interesting ones and tracking applications.
The back end is a **Laravel 12** REST API and the front end is an **Angular 21** app, in French and English.

![Dashboard in French, dark mode](docs/screenshots/dashboard.png)

> **Work in progress.** Job search and saved jobs run on the Laravel API. The other pages use simulated data
> for now. All job offers are fictional demo data: the app doesn't collect real offers yet.

## Features

| Feature | Status |
|---|---|
| Job search with filters, sorting and pagination | ✅ Laravel API |
| Job details and saved jobs | ✅ Laravel API |
| French / English interface, light and dark mode | ✅ Done |
| Application tracking on a Kanban board | 🟡 Interface done, simulated data |
| Market analytics | 🟡 Interface done, simulated data |
| CV matching with an explainable score | 🟡 Interface done, simulated data |
| Job sources, notifications and saved searches | 🟡 Interface done, simulated data |
| Collecting real offers, removing duplicates | ⬜ Planned |
| Sign-in | ⬜ Planned (single-user mode for now) |

| Job search | Market analytics |
|---|---|
| ![Job search](docs/screenshots/job-search.png) | ![Market analytics](docs/screenshots/market.png) |

## Technical highlights

- **Accent-insensitive search:** `developpeur` finds "Développeur". Every word must match the title, company, category or a skill.
- **Layered API:** form requests validate, thin controllers delegate to a service, and API resources shape the JSON.
- **Gradual migration from mock to API:** an Angular interceptor simulates the endpoints that Laravel doesn't serve yet.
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
| GET | `/jobs/featured` | Recommended jobs (the newest ones for now) |
| GET | `/jobs/skills` | Skills with their number of jobs |
| GET | `/jobs/filters` | Filter options with their number of jobs |
| GET | `/saved-jobs` | List saved jobs |
| POST | `/saved-jobs/{id}` | Save a job |
| DELETE | `/saved-jobs/{id}` | Remove a saved job |

`GET /jobs` accepts `keyword`, `city`, `experience`, `contract`, `work_mode`, `source`, `skill`, `sort`, `direction`,
`page` and `per_page`. For example:

```http
GET /api/v1/jobs?keyword=laravel&city=Rabat&experience=junior&sort=published_at&direction=desc
```

## Project structure

```text
├── backend/                 Laravel API
│   ├── app/Http/            Controllers, requests, resources, middleware
│   ├── app/Services/Jobs/   Search logic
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
3. Move applications, analytics and CV matching to the API
4. Add sign-in with Laravel Sanctum
5. Move to PostgreSQL, then add Docker and GitHub Actions
