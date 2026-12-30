# MoroccoTechJobs

**Search IT jobs in Morocco, match them with your CV and track your applications, all in one place.**

![PHP 8.2+](https://img.shields.io/badge/PHP-8.2%2B-777BB4?logo=php&logoColor=white)
![Laravel 12](https://img.shields.io/badge/Laravel-12-FF2D20?logo=laravel&logoColor=white)
![Angular 21](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)
![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
[![MIT licence](https://img.shields.io/badge/licence-MIT-green)](LICENSE)

![Dashboard: jobs by city, newest jobs and applications](docs/screenshots/dashboard.png)

> [!NOTE]
> **Work in progress.** The app works from end to end, but on fictional demo data. It doesn't collect real job offers
> or send emails yet. See the [roadmap](#roadmap).

**Contents:** [About](#about) · [Features](#features) · [Getting started](#getting-started) ·
[Architecture](#architecture) · [API](#api) · [Tests](#tests) · [Roadmap](#roadmap) · [Documentation](#documentation) · [Licence](#licence)

## About

IT jobs in Morocco are spread across many sites, such as ReKrute, Emploi.ma, Indeed and Bayt. Each has its own
search and filters, the same offer can appear on several of them, and none shows the whole market.

MoroccoTechJobs is a full-stack web app designed to bring those offers together and support the whole job search, from
finding an offer to following up on an application. It has a Laravel REST API and an Angular interface in French and
English, and it's built for one person running it on their own computer.

It will collect offers only from sites whose rules allow it. The [job sources research](docs/SOURCES_RESEARCH.md) records
what was checked on each site.

## Features

- **Job search:** filter by city, experience, contract, work mode, source and skill. Accents don't matter: `developpeur` finds "Développeur".
- **CV matching:** upload a PDF and get a score for every job, with its breakdown and the skills you're missing.
- **Application tracking:** move applications across a Kanban board, from "To apply" to "Offer".
- **Market analytics:** see jobs by city, field and experience, new jobs over time, and the most wanted skills.
- **Saved jobs and searches:** keep the interesting offers and the filters you use most.
- **Job sources:** add, change and turn off the sites that offers come from.
- **French and English, light and dark mode.**

| Job search | Job page | Market, dark mode |
|---|---|---|
| ![Job search with filters](docs/screenshots/job-search.png) | ![Job page with its city colour](docs/screenshots/job-page.png) | ![Market analytics in dark mode](docs/screenshots/market.png) |

**Why the colours?** Each Moroccan city paints its *petits taxis* its own colour, so each city has one here too:
Casablanca is red, Rabat is blue. A solid city plate means you go there, and a hollow one means the job is remote.

## Getting started

### Requirements

- PHP 8.2 or later, with the `pdo_sqlite` extension
- [Composer 2](https://getcomposer.org)
- [Node.js](https://nodejs.org) 22.12 or later in the 22.x line, or 24+, with npm

### Get the code

```bash
git clone https://github.com/Oussama-SDK/MoroccoTechJobs.git
cd MoroccoTechJobs
```

### Windows: one command

```powershell
.\start.bat
```

The first run installs the dependencies, creates `.env` and creates the database with demo data. The script then starts
both servers and opens <http://localhost:4200>.

After pulling a new version, run `.\start.bat -Migrate` once to update the database. Your data is kept.

### macOS, Linux or manual setup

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

Open <http://localhost:4200>.

> [!WARNING]
> **Keep the API on your own machine.** There is no sign-in yet (`SINGLE_USER=true`), so anyone who can reach the API
> acts as the local user.

### Make it yours

| Setting | Where |
|---|---|
| Preferred cities, contracts, experience and score weights for CV matching | [`backend/config/matching.php`](backend/config/matching.php) |
| Work on the interface without a back end (`useMockApi: true`) | [`frontend/src/environments/environment.ts`](frontend/src/environments/environment.ts) |

## Architecture

```mermaid
flowchart LR
    UI["Angular 21 app<br/>localhost:4200"] -->|"REST / JSON<br/>/api/v1"| API["Laravel 12 API<br/>127.0.0.1:8000"]
    API --> S["Services<br/>search, CV matching, analytics"]
    S --> DB[("SQLite")]
    C["Offer collector<br/>(planned)"] -.-> DB
```

| Part | Technologies |
|---|---|
| Back end | PHP, Laravel 12, SQLite, PHPUnit |
| Front end | Angular 21 (signals, zoneless), TypeScript, Angular Material, RxJS, Chart.js, Vitest |

### Technical highlights

- **Layered API:** form requests validate, thin controllers delegate to services, and API resources shape the JSON.
- **Explainable matching:** the score is a fixed formula (50% skills, 20% experience, 15% contract, 15% location), so the same CV and job always give the same result. The CV is never sent to an AI service.
- **Protection against SSRF:** links added as job sources can't point to a private network, even written as `http://2130706433`.
- **Optimistic updates:** saving a job or moving a card is instant, and undone if the server refuses.
- **Filters in the URL:** any search can be bookmarked or shared.
- **Type-checked translations:** a missing French string fails the build.

### Project structure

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
├── docs/                    Blueprint, build log, sources research, screenshots
└── start.bat, start.ps1     Windows launcher
```

## API

All endpoints are under `/api/v1`. For example, to find junior Laravel jobs in Rabat, newest first:

```bash
curl "http://127.0.0.1:8000/api/v1/jobs?keyword=laravel&city=Rabat&experience=junior&sort=published_at&direction=desc"
```

`GET /jobs` accepts `keyword`, `city`, `experience`, `contract`, `work_mode`, `source`, `skill`, `sort`, `direction`,
`page` and `per_page`. Send `Accept-Language: fr` to get messages in French.

<details>
<summary><b>All endpoints</b></summary>

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/jobs` | Search jobs |
| GET | `/jobs/{id}` | Job details |
| GET | `/jobs/latest` | Newest jobs |
| GET | `/jobs/featured` | Best matches for your CV, or the newest jobs without a CV |
| GET | `/jobs/skills` | Skills with their number of jobs |
| GET | `/jobs/filters` | Filter options with their number of jobs |
| GET | `/saved-jobs` | List saved jobs |
| POST, DELETE | `/saved-jobs/{id}` | Save a job or remove it |
| GET, POST | `/applications` | List or add applications |
| GET, PATCH, DELETE | `/applications/{id}` | Read, change or delete an application |
| GET | `/analytics/overview` | Main figures |
| GET | `/analytics/jobs-by-city`, `-category`, `-experience`, `-work-mode`, `-source` | Jobs per value |
| GET | `/analytics/jobs-over-time`, `/analytics/top-skills`, `/analytics/top-companies` | Trends and rankings |
| GET | `/ai/cv` | List CVs |
| POST | `/ai/cv/upload` | Upload a CV as a PDF |
| POST | `/ai/cv/{id}/analyze` | Extract the skills of a CV and score every job |
| POST | `/ai/match/{jobId}` | Score one job |
| GET | `/ai/recommendations`, `/ai/matches` | Best jobs, latest scores |
| GET, POST | `/sources` | List or add job sites |
| GET, PATCH, DELETE | `/sources/{id}` | Read, change or delete a site |
| GET | `/sources/{id}/runs`, `/collection-runs` | Collection history |
| POST | `/sources/{id}/collect` | Not built yet: answers 422 with an explanation |
| GET | `/notifications` | List notifications |
| PATCH | `/notifications/{id}/read` | Mark one as read |
| POST | `/notifications/read-all` | Mark all as read |
| GET, PATCH | `/notification-settings` | Read or change notification preferences |
| GET, POST | `/search-profiles` | List or add saved searches |
| PATCH, DELETE | `/search-profiles/{id}` | Change or delete a saved search |

</details>

## Tests

From the project root, in two terminals:

```bash
cd backend && php artisan test
```

```bash
cd frontend && npx ng test --watch=false
```

The Laravel tests use an in-memory database, so your local data is safe.

## Roadmap

- [x] Job search, saved jobs and application tracking
- [x] Market analytics and CV matching
- [x] French and English interface, light and dark mode
- [ ] Collect real offers, starting with a public RSS feed
- [ ] Detect duplicates across sites
- [ ] Create notifications from real events and send emails
- [ ] Add sign-in with Laravel Sanctum
- [ ] Move to PostgreSQL, then add Docker and GitHub Actions

## Documentation

- [Technical blueprint](docs/MoroccoTechJobs_Technical_Blueprint.md): the full design
- [Build log](docs/BUILD_LOG.md): decisions, problems and fixes
- [Job sources research](docs/SOURCES_RESEARCH.md): what each job site allows

## Licence

Released under the [MIT licence](LICENSE).
