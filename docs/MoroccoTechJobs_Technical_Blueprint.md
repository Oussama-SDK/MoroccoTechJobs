# MoroccoTechJobs --- Technical Blueprint

**Project:** MoroccoTechJobs\
**Purpose:** A personal job aggregation and intelligence platform for IT
and software development opportunities in Morocco.\
**Backend:** Laravel (PHP)\
**Frontend:** Angular\
**Database:** PostgreSQL\
**Collection strategy:** Hybrid --- authorized APIs, permitted
public-page extraction, and external search links\
**Initial scope:** Morocco only

------------------------------------------------------------------------

## 1. Project vision

MoroccoTechJobs centralizes relevant job opportunities from multiple
recruitment platforms into one searchable dashboard.

### Core capabilities

-   Search IT and technology jobs across multiple sources.
-   Select and enable/disable recruiting websites.
-   Filter by keyword, city, technology, experience, contract type and
    work mode.
-   Normalize job data into a common format.
-   Detect duplicates across recruiting websites.
-   Save interesting jobs and track applications.
-   Analyze the Moroccan IT job market.
-   Match a CV against job requirements using explainable AI-assisted
    scoring.
-   Send configurable email notifications for relevant new
    opportunities.

The first version is a personal application, but the database can
support multiple users.

## 2. Technology stack

  -----------------------------------------------------------------------
  Layer                   Technology              Purpose
  ----------------------- ----------------------- -----------------------
  Frontend                Angular                 User interface

  UI components           Angular Material (or    Interface components
                          Tailwind)               and styling

  Backend                 Laravel                 REST API and business
                                                  logic

  Database                PostgreSQL              Persistent relational
                                                  data

  Queue/cache             Redis + Laravel Queue   Background processing
                                                  and caching

  Collection              Laravel HTTP Client,    Authorized API and
                          Symfony DomCrawler      permitted HTML
                                                  extraction

  Scheduling              Laravel Scheduler       Periodic collection

  AI                      Provider-independent AI CV parsing and job
                          abstraction             matching

  Email                   Laravel Notifications / Job alerts
                          Mail                    

  Testing                 Pest or PHPUnit,        Automated tests
                          Angular testing tools   

  API docs                Scramble or             API documentation
                          OpenAPI/Swagger         

  Containers              Docker Compose          Reproducible
                                                  development and
                                                  deployment

  CI/CD                   GitHub Actions          Automated checks and
                                                  deployment
  -----------------------------------------------------------------------

Use Laravel Sanctum SPA cookie authentication when Angular and Laravel
are deployed as a first-party web application. Avoid implementing custom
authentication unnecessarily.

## 3. System architecture

``` text
Angular frontend
  Dashboard | Job Search | Job Details | Saved Jobs
  Applications | Analytics | AI Matching | Settings
                  |
                  | REST API / JSON
                  v
Laravel application
  Authentication and authorization
  Job search and filtering
  Source management
  Collection orchestration
  Normalization and deduplication
  Application tracking
  Analytics
  AI matching
  Notifications
       |                |
       v                v
 PostgreSQL           Redis
 jobs, users,         queues, cache,
 sources, skills      rate limits
       ^
       |
Laravel background workers and scheduler
       |
       +-- API connectors
       +-- Permitted public-page extractors
       +-- External search-link connectors
       +-- Company career-page integrations
       +-- AI provider
```

### Important separation

Keep collection, processing and presentation separate:

1.  **Collection:** A connector retrieves source data.
2.  **Normalization:** Raw source data becomes a standard DTO.
3.  **Deduplication:** The system checks whether the vacancy already
    exists.
4.  **Persistence:** Canonical job and source records are saved.
5.  **Presentation:** The Angular frontend searches and displays
    canonical jobs.

External search links are discovery shortcuts, not collected job
advertisements. Do not insert a search-results URL as if it were a
verified job record.

## 4. Recruitment sources

Candidate sources to investigate:

  -----------------------------------------------------------------------
  Source                  Initial integration     Notes
                          approach                
  ----------------------- ----------------------- -----------------------
  ReKrute                 Check permitted public  Moroccan recruitment
                          access or official      platform
                          integration             

  Emploi.ma               Check permitted public  General and technical
                          access or official      jobs
                          integration             

  Indeed Morocco          Check authorized access Do not assume scraping
                          and terms               is permitted

  LinkedIn Jobs           External search links   Do not build around
                          or authorized           unauthorized scraping
                          integration             

  ANAPEC                  Check available         Employment and
                          official access         internships

  Company career pages    Individual permitted    Useful for direct
                          connectors              vacancies
  -----------------------------------------------------------------------

Before implementing each connector, verify the website's terms, robots
directives, access restrictions, authentication requirements and rate
limits. Prefer official APIs or feeds where available. Never bypass
CAPTCHAs, paywalls, login restrictions or anti-bot controls.

## 5. Connector architecture

Use a common contract so adding a source does not require rewriting the
collection pipeline.

``` php
<?php

namespace App\Contracts;

use App\DTOs\JobSearchCriteria;

interface JobSourceConnector
{
    public function sourceName(): string;

    public function search(JobSearchCriteria $criteria): iterable;

    public function isAvailable(): bool;
}
```

Suggested connector layout:

``` text
app/
├── Contracts/
│   ├── JobSourceConnector.php
│   └── AiProvider.php
├── DTOs/
│   ├── CollectedJob.php
│   ├── JobSearchCriteria.php
│   └── JobMatchResult.php
└── Connectors/
    ├── Rekrute/
    │   └── RekruteConnector.php
    ├── Emploi/
    │   └── EmploiConnector.php
    ├── Indeed/
    │   └── IndeedConnector.php
    └── ExternalSearch/
        └── LinkedInSearchConnector.php
```

Example standardized DTO:

``` php
<?php

namespace App\DTOs;

class CollectedJob
{
    public function __construct(
        public string $title,
        public ?string $company,
        public ?string $location,
        public ?string $description,
        public ?string $originalUrl,
        public ?string $publishedAt,
        public array $skills = [],
        public array $metadata = []
    ) {}
}
```

Each connector should:

1.  Receive normalized search criteria.
2.  Query its source through an authorized method.
3.  Extract available job information.
4.  Return standardized DTOs.
5.  Report errors without stopping other connectors.

## 6. Collection pipeline

``` text
Laravel Scheduler
       |
       v
Dispatch collection jobs
       |
       v
Source connector
       |
       v
Fetch permitted/authorized data
       |
       v
Validate raw record
       |
       v
Normalize title, company, city, dates and skills
       |
       v
Deduplicate against canonical jobs
       |
       v
Persist job and source provenance
       |
       +----> AI matching queue
       |
       +----> Notification queue
```

Use Laravel Queues with Redis for asynchronous work. Store each
collection attempt in `collection_runs`, including success/failure
status, counts and error details.

## 7. Database schema

Use PostgreSQL. The following tables cover the first version.

### 7.1 `users`

Laravel authentication table.

  Column       Type        Notes
  ------------ ----------- -------------
  id           BIGINT      Primary key
  name         VARCHAR     User name
  email        VARCHAR     Unique
  password     VARCHAR     Hashed
  created_at   TIMESTAMP   
  updated_at   TIMESTAMP   

### 7.2 `sources`

  Column                Type        Notes
  --------------------- ----------- ----------------------------
  id                    BIGINT      Primary key
  name                  VARCHAR     Source name
  base_url              TEXT        Website URL
  connector_type        VARCHAR     API, HTML, EXTERNAL
  is_enabled            BOOLEAN     Enable/disable
  collection_interval   INTEGER     Minutes
  last_collected_at     TIMESTAMP   Nullable
  configuration         JSONB       Non-secret source settings

Keep API secrets in environment variables or encrypted configuration,
not plain JSON.

### 7.3 `companies`

  Column            Type
  ----------------- ----------------
  id                BIGINT
  name              VARCHAR
  normalized_name   VARCHAR
  website           TEXT, nullable
  logo_url          TEXT, nullable

### 7.4 `jobs`

  Column             Type        Notes
  ------------------ ----------- -------------------------------------
  id                 BIGINT      Primary key
  company_id         BIGINT      Nullable foreign key
  title              VARCHAR     Original display title
  normalized_title   VARCHAR     Normalized title
  description        TEXT        Job description
  location           VARCHAR     Display location
  city               VARCHAR     Normalized city
  country            VARCHAR     Morocco
  category           VARCHAR     Job category
  experience_level   VARCHAR     Internship, junior, mid, senior
  contract_type      VARCHAR     CDI, CDD, internship, freelance
  work_mode          VARCHAR     On-site, hybrid, remote, unknown
  salary_min         DECIMAL     Nullable
  salary_max         DECIMAL     Nullable
  salary_currency    VARCHAR     Nullable
  published_at       TIMESTAMP   Nullable
  expires_at         TIMESTAMP   Nullable
  status             VARCHAR     Active, expired, closed, unverified
  fingerprint        VARCHAR     Indexed
  created_at         TIMESTAMP   
  updated_at         TIMESTAMP   

Do not mark a job expired solely because it is old. Use source evidence
or a carefully defined stale-record policy.

### 7.5 `job_sources`

Links one canonical vacancy to one or more source advertisements.

  Column          Type
  --------------- -------------------
  id              BIGINT
  job_id          BIGINT
  source_id       BIGINT
  external_id     VARCHAR, nullable
  original_url    TEXT
  first_seen_at   TIMESTAMP
  last_seen_at    TIMESTAMP
  raw_payload     JSONB, nullable

Add a unique constraint on `(source_id, external_id)` when external IDs
exist. For sources without IDs, use a stable canonical URL hash.

### 7.6 `skills`

  Column            Type
  ----------------- ---------
  id                BIGINT
  name              VARCHAR
  normalized_name   VARCHAR
  category          VARCHAR

Examples: PHP, Laravel, Java, Angular, Docker, Kubernetes, Linux, AWS.

### 7.7 `job_skills`

Many-to-many relationship.

  Column     Type
  ---------- --------
  job_id     BIGINT
  skill_id   BIGINT

Use a composite unique key on `(job_id, skill_id)`.

### 7.8 `saved_jobs`

  Column     Type
  ---------- -----------
  id         BIGINT
  user_id    BIGINT
  job_id     BIGINT
  saved_at   TIMESTAMP

Unique constraint: `(user_id, job_id)`.

### 7.9 `applications`

  Column           Type
  ---------------- ---------------------
  id               BIGINT
  user_id          BIGINT
  job_id           BIGINT
  status           VARCHAR
  applied_at       TIMESTAMP, nullable
  interview_date   TIMESTAMP, nullable
  notes            TEXT, nullable
  created_at       TIMESTAMP
  updated_at       TIMESTAMP

Suggested statuses:

``` text
SAVED
APPLIED
SCREENING
INTERVIEW
TECHNICAL_TEST
OFFER
REJECTED
WITHDRAWN
```

### 7.10 `user_skills`

  Column             Type
  ------------------ -------------------
  id                 BIGINT
  user_id            BIGINT
  skill_id           BIGINT
  proficiency        VARCHAR
  years_experience   DECIMAL, nullable

### 7.11 `cvs`

  Column              Type
  ------------------- -----------
  id                  BIGINT
  user_id             BIGINT
  file_path           TEXT
  original_filename   VARCHAR
  extracted_text      TEXT
  is_active           BOOLEAN
  created_at          TIMESTAMP

Store CVs privately and enforce user-level access control.

### 7.12 `job_matches`

  Column           Type
  ---------------- ------------------
  id               BIGINT
  user_id          BIGINT
  job_id           BIGINT
  cv_id            BIGINT, nullable
  score            DECIMAL
  matched_skills   JSONB
  missing_skills   JSONB
  explanation      TEXT
  model_version    VARCHAR
  created_at       TIMESTAMP

### 7.13 `search_profiles`

  Column              Type
  ------------------- ---------
  id                  BIGINT
  user_id             BIGINT
  name                VARCHAR
  keywords            JSONB
  locations           JSONB
  categories          JSONB
  experience_levels   JSONB
  source_ids          JSONB
  is_active           BOOLEAN

### 7.14 `notifications`

  Column    Type
  --------- ---------------------
  id        BIGINT
  user_id   BIGINT
  job_id    BIGINT, nullable
  type      VARCHAR
  title     VARCHAR
  message   TEXT
  read_at   TIMESTAMP, nullable
  sent_at   TIMESTAMP, nullable

### 7.15 `collection_runs`

  Column             Type
  ------------------ ---------------------
  id                 BIGINT
  source_id          BIGINT
  started_at         TIMESTAMP
  finished_at        TIMESTAMP, nullable
  status             VARCHAR
  jobs_found         INTEGER
  jobs_created       INTEGER
  duplicates_found   INTEGER
  error_message      TEXT, nullable

### Database relationships

``` text
User
 ├── SavedJobs
 ├── Applications
 ├── SearchProfiles
 ├── UserSkills
 ├── CVs
 └── Notifications

Job
 ├── JobSources
 ├── JobSkills
 ├── Applications
 ├── SavedJobs
 └── JobMatches

Source
 ├── JobSources
 └── CollectionRuns

Skill
 ├── JobSkills
 └── UserSkills
```

## 8. Deduplication engine

The same vacancy may be published on multiple websites. Preserve one
canonical job and attach all known source advertisements through
`job_sources`.

### Level 1: Exact matching

-   Same source external ID.
-   Same canonicalized URL.
-   Same fingerprint.

### Level 2: Normalized matching

Normalize accents, punctuation, whitespace, company aliases and common
title variants.

Example:

-   Développeur Java Junior
-   Junior Java Developer
-   Java Developer - Junior

### Level 3: Similarity matching

Compare title, company, location, description and publication date.

An initial weighted score:

``` text
S = 0.35T + 0.25C + 0.15L + 0.25D
```

Where T is title similarity, C company similarity, L location similarity
and D description similarity.

Start with a high automatic-merge threshold (for example 0.90), a
manual-review range below that, and no merge for uncertain matches.
Calibrate thresholds against manually reviewed examples. Similar titles
at the same company may represent separate vacancies.

## 9. REST API endpoints

Use `/api/v1/` from the beginning.

### Authentication

  Method   Endpoint           Purpose
  -------- ------------------ --------------
  POST     `/auth/register`   Register
  POST     `/auth/login`      Login
  POST     `/auth/logout`     Logout
  GET      `/auth/me`         Current user

### Sources and collection

  Method   Endpoint                  Purpose
  -------- ------------------------- ---------------------------
  GET      `/sources`                List sources
  GET      `/sources/{id}`           Source details
  PATCH    `/sources/{id}`           Enable/disable source
  POST     `/sources/{id}/collect`   Trigger collection
  GET      `/sources/{id}/runs`      Source collection history
  GET      `/collection-runs`        All collection runs

### Jobs

  Method   Endpoint           Purpose
  -------- ------------------ ------------------
  GET      `/jobs`            Search jobs
  GET      `/jobs/{id}`       Job details
  GET      `/jobs/featured`   Recommended jobs
  GET      `/jobs/latest`     Latest jobs
  GET      `/jobs/skills`     Available skills
  GET      `/jobs/filters`    Filter options

Example:

``` http
GET /api/v1/jobs?keyword=Laravel&city=Rabat&experience=junior&contract=CDI&sort=published_at&direction=desc&page=1
```

### Saved jobs and applications

  Method   Endpoint                Purpose
  -------- ----------------------- ------------------------
  GET      `/saved-jobs`           List saved jobs
  POST     `/saved-jobs/{jobId}`   Save job
  DELETE   `/saved-jobs/{jobId}`   Unsave job
  GET      `/applications`         List applications
  POST     `/applications`         Create application
  GET      `/applications/{id}`    Application details
  PATCH    `/applications/{id}`    Update status or notes
  DELETE   `/applications/{id}`    Delete application

### Analytics

  Method   Endpoint                        Purpose
  -------- ------------------------------- -----------------------
  GET      `/analytics/overview`           Main statistics
  GET      `/analytics/jobs-by-city`       Jobs by city
  GET      `/analytics/jobs-by-category`   Jobs by category
  GET      `/analytics/top-skills`         Most requested skills
  GET      `/analytics/jobs-by-source`     Source distribution
  GET      `/analytics/jobs-over-time`     Hiring trends

### AI

  Method   Endpoint                Purpose
  -------- ----------------------- -------------------
  POST     `/ai/cv/upload`         Upload CV
  GET      `/ai/cv`                List CVs
  POST     `/ai/cv/{id}/analyze`   Extract CV skills
  POST     `/ai/match/{jobId}`     Match CV and job
  GET      `/ai/recommendations`   Recommended jobs
  GET      `/ai/matches`           Matching history

### Notifications and saved searches

  Method   Endpoint                     Purpose
  -------- ---------------------------- ---------------------
  GET      `/notifications`             List notifications
  PATCH    `/notifications/{id}/read`   Mark as read
  POST     `/notifications/read-all`    Mark all read
  GET      `/notification-settings`     Get preferences
  PATCH    `/notification-settings`     Update preferences
  GET      `/search-profiles`           List saved searches
  POST     `/search-profiles`           Create search
  PATCH    `/search-profiles/{id}`      Update search
  DELETE   `/search-profiles/{id}`      Delete search

Protect user-specific resources with authorization policies. Validate
all filters, pagination and uploaded files.

## 10. Laravel folder structure

``` text
backend/
├── app/
│   ├── Contracts/
│   │   ├── JobSourceConnector.php
│   │   └── AiProvider.php
│   ├── DTOs/
│   │   ├── CollectedJob.php
│   │   ├── JobSearchCriteria.php
│   │   └── JobMatchResult.php
│   ├── Connectors/
│   │   ├── Rekrute/
│   │   ├── Emploi/
│   │   ├── Indeed/
│   │   └── ExternalSearch/
│   ├── Models/
│   │   ├── User.php
│   │   ├── Job.php
│   │   ├── Company.php
│   │   ├── Source.php
│   │   ├── JobSource.php
│   │   ├── Skill.php
│   │   ├── Application.php
│   │   ├── SavedJob.php
│   │   ├── Cv.php
│   │   └── JobMatch.php
│   ├── Services/
│   │   ├── Collection/
│   │   │   ├── JobCollectionService.php
│   │   │   ├── JobNormalizer.php
│   │   │   └── DeduplicationService.php
│   │   ├── Jobs/JobSearchService.php
│   │   ├── Analytics/AnalyticsService.php
│   │   └── AI/
│   │       ├── CvParser.php
│   │       └── JobMatchingService.php
│   ├── Jobs/
│   │   ├── CollectSourceJobs.php
│   │   ├── ProcessCollectedJob.php
│   │   ├── AnalyzeJobMatch.php
│   │   └── SendJobNotification.php
│   ├── Http/
│   │   ├── Controllers/Api/V1/
│   │   ├── Requests/
│   │   └── Resources/
│   └── Notifications/
├── database/
│   ├── migrations/
│   ├── factories/
│   └── seeders/
├── routes/api.php
├── tests/
│   ├── Feature/
│   └── Unit/
├── config/
├── storage/
├── .env.example
└── Dockerfile
```

Keep controllers thin. Put business logic in services and asynchronous
work in queued jobs.

## 11. Angular frontend structure

``` text
frontend/src/app/
├── core/
│   ├── guards/
│   ├── interceptors/
│   └── services/
├── shared/
│   ├── components/
│   ├── pipes/
│   └── models/
├── features/
│   ├── dashboard/
│   ├── jobs/
│   ├── sources/
│   ├── applications/
│   ├── analytics/
│   ├── ai-matching/
│   ├── notifications/
│   └── settings/
└── app.routes.ts
```

Suggested routes:

  Route             Page
  ----------------- ---------------------------
  `/dashboard`      Overview
  `/jobs`           Search and filters
  `/jobs/:id`       Job details
  `/saved`          Saved jobs
  `/applications`   Application Kanban
  `/analytics`      Market analytics
  `/ai-matching`    CV analysis and matching
  `/sources`        Manage collection sources
  `/settings`       Profile and notifications

Use lazy loading, Angular CDK for Kanban drag-and-drop, and reusable job
cards and filter components.

## 12. AI matching

Use a provider-independent `AiProvider` interface so the model provider
can be changed later.

### Workflow

1.  User uploads a PDF CV.
2.  Extract text using a suitable PDF parser.
3.  Extract skills and experience.
4.  Compare profile with job requirements.
5.  Calculate an explainable score.
6.  Generate a concise explanation and skill-gap recommendations.
7.  Save the result in `job_matches`.

Initial deterministic formula:

``` text
M = 0.50S + 0.20E + 0.15C + 0.15L
```

Where:

-   S = skill compatibility (50%)
-   E = experience compatibility (20%)
-   C = contract preference compatibility (15%)
-   L = location compatibility (15%)

Each component is scored from 0 to 100.

Example:

  Dimension               Score     Weight
  ----------------- ----------- ----------
  Skills                     90        50%
  Experience                 80        20%
  Contract                  100        15%
  Location                   70        15%
  **Final score**     **86.5%**   **100%**

Use AI for skill extraction, equivalent technology recognition,
missing-skill explanations and CV improvement suggestions. Keep the
score grounded in evidence rather than allowing an LLM to invent it.

## 13. Analytics

Build dashboards for:

1.  Most requested technologies.
2.  Jobs by Moroccan city.
3.  Jobs by source.
4.  Hiring trends over time.
5.  Junior, senior and internship distribution.
6.  Contract and work-mode distribution.
7.  Most active hiring companies.
8.  Salary distributions when salary data is available.

Distinguish unique vacancies from source advertisements to avoid
inflated statistics caused by duplicates.

## 14. Notifications and scheduling

Use Laravel Scheduler, Redis queues and queued mail notifications.

Suggested schedule, subject to source-specific limits:

  Task                         Frequency
  ---------------------------- ------------------------------
  Collect jobs                 Every 4--6 hours
  Normalize/deduplicate        After collection
  Calculate new matches        After new jobs are processed
  Daily summary                Once per day
  Check stale advertisements   Daily
  Clean temporary files        Daily

Let users configure notification frequency and minimum matching score.
Respect unsubscribe preferences.

## 15. Docker and DevOps

Suggested Docker Compose services:

  Service             Purpose
  ------------------- ------------------
  Angular + Nginx     Frontend
  Laravel + PHP-FPM   Backend
  PostgreSQL          Database
  Redis               Cache and queues
  Laravel worker      Background jobs
  Laravel scheduler   Scheduled tasks

CI/CD pipeline:

``` text
Developer pushes code
        |
        v
GitHub repository
        |
        v
GitHub Actions
        |
        v
Laravel tests + Angular tests
        |
        v
Static analysis and build
        |
        v
Build Docker images
        |
        v
Deploy to VPS
        |
        v
Health checks
```

Later improvements: Laravel Telescope, Prometheus, Grafana, structured
logs, queue-failure monitoring, database backups and HTTPS.

For a personal project, Docker Compose on a VPS is sufficient.
Kubernetes is unnecessary complexity for the first version.

## 16. Eight-week implementation roadmap

### Week 1 --- Foundation

-   Create Laravel and Angular projects.
-   Configure PostgreSQL and Docker.
-   Create initial migrations.
-   Implement authentication.
-   Connect Angular to Laravel.

**Deliverable:** Working application foundation.

### Week 2 --- Job management

-   Create Job, Company and Source models.
-   Implement CRUD and job-search APIs.
-   Add pagination and filters.
-   Build the Angular search interface.

**Deliverable:** Searchable job dashboard.

### Week 3 --- Collection

-   Implement connector contract.
-   Integrate two sources that permit collection.
-   Create DTOs and normalization.
-   Store collection history.

**Deliverable:** Initial automatic job collection.

### Week 4 --- Deduplication and scheduling

-   Implement fingerprints.
-   Implement normalized matching.
-   Add similarity detection and review handling.
-   Configure Redis queues and Scheduler.
-   Add collection monitoring.

**Deliverable:** Reliable collection pipeline.

### Week 5 --- Personal job management

-   Implement saved jobs.
-   Implement application tracking.
-   Build Kanban interface.
-   Implement saved search profiles.
-   Add more permitted sources and external search shortcuts.

**Deliverable:** Personal job management platform.

### Week 6 --- Analytics

-   Implement statistics endpoints.
-   Build city and technology charts.
-   Add source comparisons and hiring trends.

**Deliverable:** Moroccan IT job market dashboard.

### Week 7 --- AI and notifications

-   Implement CV upload and parsing.
-   Extract skills.
-   Build matching algorithm.
-   Integrate an AI provider.
-   Configure email notifications.

**Deliverable:** AI-assisted job recommendations.

### Week 8 --- Deployment

-   Complete Docker configuration.
-   Write automated tests.
-   Configure GitHub Actions.
-   Deploy to a VPS.
-   Configure HTTPS and backups.
-   Write technical documentation.

**Deliverable:** Deployed portfolio project.

If time is limited, complete Weeks 1--5 first. That already produces a
useful application.

## 17. Security and reliability checklist

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Scraping restrictions               Respect terms, robots directives
                                      and rate limits

  Website changes                     Isolate extraction in connectors

  Duplicate records                   Fingerprints, constraints and
                                      similarity detection

  Failed collection                   Retry policies, logs and failed-job
                                      monitoring

  CV privacy                          Private storage, access control and
                                      deletion

  API abuse                           Authentication and rate limiting

  AI costs                            Cache results and analyze only new
                                      jobs

  Incorrect job data                  Track provenance and verification
                                      dates

  Unsafe external URLs                Validate URLs and restrict outbound
                                      requests

  Data leakage                        Protect secrets and user-specific
                                      records
  -----------------------------------------------------------------------

Treat collected website content as untrusted input. Do not execute
embedded scripts or allow collected URLs to access internal services.
Review AI-provider data retention before sending CV content to an
external service.

## 18. GitHub repository

Suggested repository name: `morocco-tech-jobs`

Suggested README sections:

1.  Project overview
2.  Problem statement
3.  Features
4.  Architecture diagram
5.  Database ER diagram
6.  Technologies
7.  Installation
8.  API documentation
9.  Screenshots
10. Docker deployment

### Portfolio description

**MoroccoTechJobs --- A modular job aggregation and intelligence
platform for the Moroccan IT job market.**

A full-stack application that centralizes technology job opportunities
from multiple recruitment platforms through authorized APIs, permitted
web extraction and external search integrations.

Core capabilities include multi-source aggregation, job normalization,
duplicate detection, advanced search, application tracking, Moroccan IT
market analytics, AI-assisted CV matching, automated notifications and
Docker-based deployment.

**Engineering concepts:** REST API design, modular architecture, data
pipelines, background processing, scheduled tasks, data normalization,
fuzzy matching, full-text search and DevOps automation.

## 19. Initial development environment

  Tool          Recommendation
  ------------- ---------------------------------
  PHP           8.3+
  Laravel       Current stable release
  Composer      Latest stable
  Node.js       Current LTS
  Angular CLI   Current stable
  PostgreSQL    16+
  Redis         7+
  Docker        Docker Desktop or Docker Engine
  IDE           VS Code

Verify version compatibility with official documentation before
installation.

### Official documentation

- Laravel: https://laravel.com/docs
- Angular: https://angular.dev/
- PostgreSQL: https://www.postgresql.org/docs/
- Docker: https://docs.docker.com/
- Redis: https://redis.io/docs/latest/

------------------------------------------------------------------------

## 20. Initial implementation order

1.  Install development tools.
2.  Create GitHub repository `morocco-tech-jobs`.
3.  Create Laravel backend.
4.  Create Angular frontend.
5.  Start PostgreSQL and Redis with Docker Compose.
6.  Create database migrations.
7.  Implement `GET /api/v1/jobs`.
8.  Build the first Angular job-search screen.
9.  Implement the first permitted source connector.
10. Add normalization and deduplication.

### Decisions to finalize before scaffolding

-   Development environment: Docker Compose for everything, local
    Laravel/Angular with database services in Docker, or everything
    installed locally.
-   Angular UI: Angular Material, Tailwind CSS or Bootstrap.
-   AI: provider-independent abstraction, OpenAI API or local model.
-   Authentication: Laravel Sanctum SPA authentication (recommended) or
    JWT.

**Primary objective:** Build a useful personal tool for finding IT and
development jobs in Morocco while demonstrating full-stack engineering,
data engineering, AI integration and DevOps skills.
