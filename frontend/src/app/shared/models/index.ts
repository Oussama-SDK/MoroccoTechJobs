// API contract types. Field names mirror the Laravel API Resources (snake_case),
// which in turn mirror the database schema in the technical blueprint (§7).

export interface User {
  id: number;
  name: string;
  email: string;
}

/** Shape of a Laravel paginated resource collection. */
export interface Paginated<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

/** Shape of a single Laravel API Resource. */
export interface Wrapped<T> {
  data: T;
}

export type ExperienceLevel = 'internship' | 'junior' | 'mid' | 'senior';
export type ContractType = 'CDI' | 'CDD' | 'internship' | 'freelance';
export type WorkMode = 'on_site' | 'hybrid' | 'remote' | 'unknown';
export type JobStatus = 'active' | 'expired' | 'closed' | 'unverified';

export interface Company {
  id: number;
  name: string;
  logo_url: string | null;
}

export interface JobSourceLink {
  source_id: number;
  source_name: string;
  original_url: string | null;
  first_seen_at: string;
  last_seen_at: string;
}

export interface Job {
  id: number;
  title: string;
  company: Company | null;
  location: string | null;
  city: string | null;
  country: string;
  category: string | null;
  experience_level: ExperienceLevel | null;
  contract_type: ContractType | null;
  work_mode: WorkMode;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  published_at: string | null;
  status: JobStatus;
  skills: string[];
  sources: JobSourceLink[];
  is_saved: boolean;
  /** Latest match score for the current user, 0–100, if computed. */
  match_score: number | null;
  /** Only included on the detail endpoint. */
  description?: string | null;
}

export type JobSort = 'published_at' | 'match_score' | 'title';

export interface JobSearchParams {
  keyword?: string;
  city?: string;
  experience?: string;
  contract?: string;
  work_mode?: string;
  source?: number | string;
  skill?: string;
  sort?: JobSort;
  direction?: 'asc' | 'desc';
  page?: number;
  per_page?: number;
}

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}

export interface JobFilterOptions {
  cities: FilterOption[];
  experience_levels: FilterOption[];
  contract_types: FilterOption[];
  work_modes: FilterOption[];
  sources: FilterOption[];
  skills: FilterOption[];
}

/** API/HTML/EXTERNAL come from the blueprint (§7.2); RSS is added for user-added feeds. */
export type ConnectorType = 'API' | 'HTML' | 'RSS' | 'EXTERNAL';

/**
 * How a user-added site is collected. Each method is generic, so no per-site code is needed:
 * - jsonld: pages that embed schema.org JobPosting structured data
 * - rss: an RSS/Atom job feed
 * - search_link: nothing is collected; opens a pre-filled search on the site
 */
export type CollectionMethod = 'jsonld' | 'rss' | 'search_link';

/** Stored in sources.configuration (JSONB, non-secret settings only). */
export interface SourceConfiguration {
  method?: CollectionMethod;
  /** Page or feed the collector starts from. */
  start_url?: string;
  /** For search links: URL with {keyword} and {city} placeholders. */
  search_url_template?: string;
  /** User confirmed the site's terms and robots.txt allow collection. */
  terms_confirmed_at?: string;
}

export interface Source {
  id: number;
  name: string;
  base_url: string;
  connector_type: ConnectorType;
  is_enabled: boolean;
  collection_interval: number;
  last_collected_at: string | null;
  jobs_count: number;
  /** true for sites the user added; built-in sources can be disabled but not deleted. */
  is_custom: boolean;
  configuration: SourceConfiguration;
}

export interface SourceInput {
  name: string;
  base_url: string;
  collection_interval: number;
  is_enabled: boolean;
  configuration: SourceConfiguration;
}

export type RunStatus = 'running' | 'success' | 'failed' | 'partial';

export interface CollectionRun {
  id: number;
  source_id: number;
  source_name: string;
  started_at: string;
  finished_at: string | null;
  status: RunStatus;
  jobs_found: number;
  jobs_created: number;
  duplicates_found: number;
  error_message: string | null;
}

export const APPLICATION_STATUSES = [
  'SAVED',
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'TECHNICAL_TEST',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface Application {
  id: number;
  job: Job;
  status: ApplicationStatus;
  applied_at: string | null;
  interview_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicationInput {
  job_id?: number;
  status?: ApplicationStatus;
  applied_at?: string | null;
  interview_date?: string | null;
  notes?: string | null;
}

export interface AnalyticsOverview {
  total_jobs: number;
  new_this_week: number;
  active_sources: number;
  companies_hiring: number;
  source_advertisements: number;
  applications_in_progress: number;
}

export interface LabelCount {
  label: string;
  count: number;
}

export interface TimePoint {
  date: string;
  count: number;
}

export interface Cv {
  id: number;
  original_filename: string;
  is_active: boolean;
  created_at: string;
  analyzed: boolean;
  skills: string[];
}

export interface JobMatch {
  id: number;
  job: Job;
  cv_id: number | null;
  score: number;
  breakdown: { skills: number; experience: number; contract: number; location: number };
  matched_skills: string[];
  missing_skills: string[];
  explanation: string;
  model_version: string;
  created_at: string;
}

export interface AppNotification {
  id: number;
  job_id: number | null;
  type: 'new_match' | 'daily_summary' | 'collection_failed' | 'application_reminder';
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
}

export type NotificationFrequency = 'instant' | 'daily' | 'weekly' | 'never';

export interface NotificationSettings {
  email_enabled: boolean;
  frequency: NotificationFrequency;
  min_match_score: number;
  notify_on_collection_failure: boolean;
}

export interface SearchProfile {
  id: number;
  name: string;
  keywords: string[];
  locations: string[];
  categories: string[];
  experience_levels: ExperienceLevel[];
  source_ids: number[];
  is_active: boolean;
}

export type SearchProfileInput = Omit<SearchProfile, 'id'>;
