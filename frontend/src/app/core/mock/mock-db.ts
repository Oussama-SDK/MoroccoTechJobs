// In-memory demo database used by the mock API interceptor (development only).
// Companies are fictional and URLs point to example.com so demo data is never mistaken for real listings.
import {
  Application,
  AppNotification,
  CollectionRun,
  ContractType,
  Cv,
  ExperienceLevel,
  Job,
  JobMatch,
  NotificationSettings,
  SearchProfile,
  Source,
  User,
  WorkMode,
} from '../../shared/models';

/** Deterministic PRNG so every reload produces the same dataset. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261120);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1));
const daysAgo = (d: number, hours = 0) => new Date(Date.now() - (d * 24 + hours) * 3600_000).toISOString();

export const MOCK_USER: User = { id: 1, name: 'Demo User', email: 'demo@example.com' };

/** Skills the demo user has: drives the mock match scores. */
export const USER_SKILLS = ['PHP', 'Laravel', 'Angular', 'TypeScript', 'PostgreSQL', 'Docker', 'Git', 'REST APIs', 'MySQL'];

const SOURCES: Source[] = [
  { id: 1, name: 'ReKrute', base_url: 'https://www.rekrute.com', connector_type: 'HTML', is_enabled: true, collection_interval: 360, last_collected_at: daysAgo(0, 2), jobs_count: 0, is_custom: false, configuration: {} },
  { id: 2, name: 'Emploi.ma', base_url: 'https://www.emploi.ma', connector_type: 'HTML', is_enabled: true, collection_interval: 360, last_collected_at: daysAgo(0, 3), jobs_count: 0, is_custom: false, configuration: {} },
  { id: 3, name: 'Indeed Morocco', base_url: 'https://ma.indeed.com', connector_type: 'API', is_enabled: false, collection_interval: 240, last_collected_at: null, jobs_count: 0, is_custom: false, configuration: {} },
  { id: 4, name: 'LinkedIn', base_url: 'https://www.linkedin.com/jobs', connector_type: 'EXTERNAL', is_enabled: true, collection_interval: 1440, last_collected_at: daysAgo(1), jobs_count: 0, is_custom: false, configuration: { method: 'search_link', search_url_template: 'https://www.linkedin.com/jobs/search/?keywords={keyword}&location={city}%2C%20Morocco' } },
  { id: 5, name: 'ANAPEC', base_url: 'https://www.anapec.org', connector_type: 'HTML', is_enabled: true, collection_interval: 720, last_collected_at: daysAgo(0, 9), jobs_count: 0, is_custom: false, configuration: {} },
  { id: 6, name: 'Career pages', base_url: 'https://example.com/careers', connector_type: 'HTML', is_enabled: true, collection_interval: 720, last_collected_at: daysAgo(0, 5), jobs_count: 0, is_custom: false, configuration: {} },
  // Added 2026-11-20 at the user's request. Bayt's Morocco section was confirmed by web search;
  // MarocAnnonces is a well-known classifieds site. Verify terms/robots.txt before writing their real connectors.
  { id: 7, name: 'Bayt.com', base_url: 'https://www.bayt.com/en/morocco/jobs/', connector_type: 'HTML', is_enabled: true, collection_interval: 360, last_collected_at: daysAgo(0, 4), jobs_count: 0, is_custom: false, configuration: { start_url: 'https://www.bayt.com/en/morocco/jobs/' } },
  // Added 2026-11-20 at the user's request (addresses given by the user). Both list public-sector jobs.
  { id: 9, name: 'Emploi-public.ma', base_url: 'https://www.emploi-public.ma', connector_type: 'HTML', is_enabled: true, collection_interval: 720, last_collected_at: daysAgo(0, 6), jobs_count: 0, is_custom: false, configuration: { start_url: 'https://www.emploi-public.ma' } },
  { id: 10, name: 'Alwadifa-maroc.com', base_url: 'https://www.alwadifa-maroc.com', connector_type: 'HTML', is_enabled: true, collection_interval: 720, last_collected_at: daysAgo(0, 8), jobs_count: 0, is_custom: false, configuration: { start_url: 'https://www.alwadifa-maroc.com' } },
  { id: 8, name: 'MarocAnnonces', base_url: 'https://www.marocannonces.com', connector_type: 'HTML', is_enabled: true, collection_interval: 720, last_collected_at: daysAgo(0, 7), jobs_count: 0, is_custom: false, configuration: { start_url: 'https://www.marocannonces.com' } },
];

const COMPANIES = [
  'Atlas Cloud Systems', 'Bouregreg Digital', 'Anfa Fintech', 'Sahara Data Labs', 'Spartel Logistics Tech',
  'Medina Commerce', 'Rif Analytics', 'Oasis Health Software', 'Souss Agritech', 'Kasbah Games',
  'Corniche Consulting', 'Majorelle Studio', 'Ifrane Cyber', 'Tafilalt Telecom Services',
].map((name, i) => ({ id: i + 1, name, logo_url: null }));

const CITIES = [
  ['Casablanca', 9], ['Rabat', 5], ['Marrakech', 3], ['Tanger', 3], ['Fès', 2],
  ['Agadir', 1], ['Kénitra', 1], ['Oujda', 1],
] as const;
const weightedCity = (): string => {
  const total = CITIES.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [city, w] of CITIES) if ((r -= w) < 0) return city;
  return 'Casablanca';
};

interface Role { title: string; category: string; skills: string[] }
const ROLES: Role[] = [
  { title: 'Développeur PHP Laravel', category: 'Backend', skills: ['PHP', 'Laravel', 'MySQL', 'REST APIs', 'Git'] },
  { title: 'Backend Developer (Java Spring)', category: 'Backend', skills: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker', 'Microservices'] },
  { title: 'Développeur Full Stack Angular / Laravel', category: 'Full stack', skills: ['Angular', 'TypeScript', 'Laravel', 'PHP', 'PostgreSQL'] },
  { title: 'Full Stack JavaScript Developer', category: 'Full stack', skills: ['Node.js', 'React', 'TypeScript', 'MongoDB', 'Docker'] },
  { title: 'Développeur Front-end React', category: 'Frontend', skills: ['React', 'TypeScript', 'CSS', 'Git', 'Jest'] },
  { title: 'Angular Developer', category: 'Frontend', skills: ['Angular', 'TypeScript', 'RxJS', 'SCSS', 'Git'] },
  { title: 'Ingénieur DevOps', category: 'DevOps & Cloud', skills: ['Docker', 'Kubernetes', 'CI/CD', 'Linux', 'Terraform'] },
  { title: 'Cloud Engineer AWS', category: 'DevOps & Cloud', skills: ['AWS', 'Terraform', 'Linux', 'Python', 'Docker'] },
  { title: 'Data Engineer', category: 'Data', skills: ['Python', 'SQL', 'Spark', 'Airflow', 'PostgreSQL'] },
  { title: 'Data Analyst', category: 'Data', skills: ['SQL', 'Power BI', 'Python', 'Excel'] },
  { title: 'Développeur Mobile Flutter', category: 'Mobile', skills: ['Flutter', 'Dart', 'Firebase', 'REST APIs', 'Git'] },
  { title: 'QA Automation Engineer', category: 'Quality', skills: ['Selenium', 'Cypress', 'Java', 'CI/CD', 'Jira'] },
  { title: 'Administrateur Systèmes Linux', category: 'Infrastructure', skills: ['Linux', 'Bash', 'Ansible', 'Networking'] },
  { title: 'Analyste Cybersécurité SOC', category: 'Security', skills: ['SIEM', 'Linux', 'Networking', 'Python'] },
  { title: 'Développeur .NET C#', category: 'Backend', skills: ['C#', '.NET', 'SQL Server', 'Azure', 'REST APIs'] },
  { title: 'Stage PFE — Développement Web', category: 'Full stack', skills: ['PHP', 'JavaScript', 'MySQL', 'Git'] },
];

const LEVEL_PREFIX: Record<ExperienceLevel, string> = { internship: '', junior: 'Junior', mid: '', senior: 'Senior' };

function describe(role: Role, company: string, city: string, level: ExperienceLevel): string {
  const years = { internship: 'aucune', junior: '0 à 2 ans', mid: '3 à 5 ans', senior: '5 ans et plus' }[level];
  return [
    `${company} recrute un(e) ${role.title} pour renforcer son équipe à ${city}.`,
    '',
    'Missions :',
    `- Concevoir, développer et maintenir des fonctionnalités en ${role.skills.slice(0, 2).join(' et ')}.`,
    '- Participer aux revues de code et aux rituels agiles (Scrum).',
    '- Rédiger la documentation technique et les tests automatisés.',
    '',
    'Profil recherché :',
    `- Expérience : ${years}.`,
    `- Maîtrise de : ${role.skills.join(', ')}.`,
    '- Bon niveau de français ; l’anglais technique est un plus.',
  ].join('\n');
}

/** Same deterministic formula as the blueprint: M = 0.50S + 0.20E + 0.15C + 0.15L. */
export function scoreJob(job: Pick<Job, 'skills' | 'experience_level' | 'contract_type' | 'city' | 'work_mode'>) {
  const matched = job.skills.filter((s) => USER_SKILLS.includes(s));
  const skills = job.skills.length ? Math.round((matched.length / job.skills.length) * 100) : 50;
  const experience = { internship: 70, junior: 100, mid: 75, senior: 35 }[job.experience_level ?? 'mid'];
  const contract = job.contract_type === 'CDI' ? 100 : job.contract_type === 'freelance' ? 40 : 70;
  const location = job.work_mode === 'remote' ? 100 : job.city === 'Rabat' || job.city === 'Casablanca' ? 90 : 50;
  const score = Math.round(0.5 * skills + 0.2 * experience + 0.15 * contract + 0.15 * location);
  return {
    score,
    breakdown: { skills, experience, contract, location },
    matched,
    missing: job.skills.filter((s) => !USER_SKILLS.includes(s)),
  };
}

function buildJobs(): Job[] {
  const jobs: Job[] = [];
  for (let id = 1; id <= 72; id++) {
    const role = pick(ROLES);
    const isInternship = role.title.startsWith('Stage');
    const level: ExperienceLevel = isInternship ? 'internship' : pick(['junior', 'junior', 'mid', 'mid', 'senior'] as const);
    const contract: ContractType = isInternship ? 'internship' : pick(['CDI', 'CDI', 'CDI', 'CDD', 'freelance'] as const);
    const workMode: WorkMode = pick(['on_site', 'on_site', 'hybrid', 'hybrid', 'remote', 'unknown'] as const);
    const company = pick(COMPANIES);
    const city = weightedCity();
    const prefix = LEVEL_PREFIX[level];
    const title = prefix && !role.title.includes(prefix) ? `${role.title} ${prefix}` : role.title;
    const age = Math.floor(rand() ** 1.6 * 45);
    const hasSalary = rand() < 0.35;
    const base = { internship: 3000, junior: 8000, mid: 14000, senior: 22000 }[level];

    const primary = pick(SOURCES.filter((s) => s.connector_type !== 'EXTERNAL'));
    const sourceIds = [primary.id];
    // ~25% of vacancies are also published elsewhere: shows deduplication (one job, many sources).
    if (rand() < 0.25) sourceIds.push(pick(SOURCES.filter((s) => s.id !== primary.id && s.connector_type !== 'EXTERNAL')).id);

    const job: Job = {
      id,
      title,
      company,
      location: workMode === 'remote' ? `${city} (télétravail)` : `${city}, Maroc`,
      city,
      country: 'Morocco',
      category: role.category,
      experience_level: level,
      contract_type: contract,
      work_mode: workMode,
      salary_min: hasSalary ? base : null,
      salary_max: hasSalary ? Math.round(base * 1.4) : null,
      salary_currency: hasSalary ? 'MAD' : null,
      published_at: daysAgo(age, between(0, 20)),
      status: age > 40 ? 'unverified' : 'active',
      skills: role.skills,
      sources: sourceIds.map((sid, i) => ({
        source_id: sid,
        source_name: SOURCES.find((s) => s.id === sid)!.name,
        original_url: `https://example.com/jobs/${id}-${sid}`,
        first_seen_at: daysAgo(age - i * 0.5 > 0 ? age - i * 0.5 : 0),
        last_seen_at: daysAgo(0, between(1, 12)),
      })),
      is_saved: false,
      match_score: null,
      description: describe(role, company.name, city, level),
    };
    job.match_score = rand() < 0.8 ? scoreJob(job).score : null;
    jobs.push(job);
  }
  return jobs;
}

export class MockDb {
  readonly sources: Source[] = SOURCES.map((s) => ({ ...s }));
  readonly jobs: Job[] = buildJobs();
  savedIds = new Set<number>([3, 8, 15, 21, 30]);
  applications: Application[] = [];
  notifications: AppNotification[] = [];
  runs: CollectionRun[] = [];
  cvs: Cv[] = [];
  matches: JobMatch[] = [];
  searchProfiles: SearchProfile[] = [];
  settings: NotificationSettings = {
    email_enabled: true,
    frequency: 'daily',
    min_match_score: 70,
    notify_on_collection_failure: true,
  };
  private seq = 1000;

  constructor() {
    this.recountSources();
    this.seedApplications();
    this.seedRuns();
    this.seedNotifications();
    this.cvs = [
      { id: 1, original_filename: 'CV_Demo_User_2026.pdf', is_active: true, created_at: daysAgo(6), analyzed: true, skills: [...USER_SKILLS] },
    ];
    this.matches = this.jobs
      .filter((j) => j.match_score !== null)
      .sort((a, b) => b.match_score! - a.match_score!)
      .slice(0, 6)
      .map((j) => this.buildMatch(j));
    this.searchProfiles = [
      { id: 1, name: 'Laravel in Rabat or Casablanca', keywords: ['Laravel', 'PHP'], locations: ['Rabat', 'Casablanca'], categories: ['Backend', 'Full stack'], experience_levels: ['junior', 'mid'], source_ids: [1, 2], is_active: true },
      { id: 2, name: 'Remote Angular', keywords: ['Angular'], locations: [], categories: ['Frontend'], experience_levels: ['junior', 'mid'], source_ids: [], is_active: false },
    ];
  }

  nextId(): number {
    return ++this.seq;
  }

  withSaved(job: Job): Job {
    return { ...job, is_saved: this.savedIds.has(job.id) };
  }

  /** List payloads omit the description, like the real API resource will. */
  summary(job: Job): Job {
    const { description: _omit, ...rest } = this.withSaved(job);
    return rest;
  }

  buildMatch(job: Job): JobMatch {
    const r = scoreJob(job);
    const strong = r.matched.length ? r.matched.join(', ') : 'none of the listed skills';
    const gap = r.missing.length ? ` Missing: ${r.missing.join(', ')}.` : ' No skill gaps detected.';
    return {
      id: this.nextId(),
      job: this.summary(job),
      cv_id: 1,
      score: r.score,
      breakdown: r.breakdown,
      matched_skills: r.matched,
      missing_skills: r.missing,
      explanation: `Your CV covers ${strong}.${gap} Experience fit ${r.breakdown.experience}/100, location fit ${r.breakdown.location}/100.`,
      model_version: 'deterministic-v1',
      created_at: new Date().toISOString(),
    };
  }

  recountSources(): void {
    for (const s of this.sources) {
      s.jobs_count = this.jobs.filter((j) => j.sources.some((l) => l.source_id === s.id)).length;
    }
  }

  private seedApplications(): void {
    const plan: [number, Application['status'], number | null, string | null][] = [
      [3, 'SAVED', null, null],
      [8, 'APPLIED', 4, 'Applied through ReKrute with the updated CV.'],
      [15, 'SCREENING', 9, 'HR call scheduled; ask about remote days.'],
      [21, 'INTERVIEW', 12, 'Technical interview with the lead developer.'],
      [30, 'TECHNICAL_TEST', 7, 'Take-home Laravel API test, 48 h.'],
      [41, 'REJECTED', 20, 'Position filled internally.'],
      [12, 'APPLIED', 2, null],
    ];
    this.applications = plan.map(([jobId, status, appliedDaysAgo, notes], i) => ({
      id: i + 1,
      job: this.summary(this.jobs[jobId - 1]),
      status,
      applied_at: appliedDaysAgo !== null ? daysAgo(appliedDaysAgo) : null,
      interview_date: status === 'INTERVIEW' ? new Date(Date.now() + 3 * 86400_000).toISOString() : null,
      notes,
      created_at: daysAgo((appliedDaysAgo ?? 1) + 1),
      updated_at: daysAgo(Math.max(0, (appliedDaysAgo ?? 1) - 1)),
    }));
  }

  private seedRuns(): void {
    let id = 1;
    for (let d = 6; d >= 0; d--) {
      for (const s of this.sources.filter((x) => x.is_enabled)) {
        const failed = s.id === 5 && d === 1;
        const found = failed ? 0 : between(4, 30);
        const created = failed ? 0 : between(0, Math.min(8, found));
        this.runs.push({
          id: id++,
          source_id: s.id,
          source_name: s.name,
          started_at: daysAgo(d, between(1, 6)),
          finished_at: daysAgo(d, 0),
          status: failed ? 'failed' : 'success',
          jobs_found: found,
          jobs_created: created,
          duplicates_found: failed ? 0 : between(0, found - created),
          error_message: failed ? 'HTTP 503 from source; will retry at the next scheduled run.' : null,
        });
      }
    }
    this.runs.reverse();
  }

  private seedNotifications(): void {
    const top = [...this.jobs].filter((j) => j.match_score).sort((a, b) => b.match_score! - a.match_score!);
    this.notifications = [
      { id: 1, job_id: top[0].id, type: 'new_match', title: `${top[0].match_score}% match: ${top[0].title}`, message: `${top[0].company?.name} · ${top[0].city}`, read_at: null, created_at: daysAgo(0, 1) },
      { id: 2, job_id: top[1].id, type: 'new_match', title: `${top[1].match_score}% match: ${top[1].title}`, message: `${top[1].company?.name} · ${top[1].city}`, read_at: null, created_at: daysAgo(0, 5) },
      { id: 3, job_id: null, type: 'daily_summary', title: '14 new jobs yesterday', message: '5 of them match your saved search “Laravel in Rabat or Casablanca”.', read_at: null, created_at: daysAgo(0, 8) },
      { id: 4, job_id: null, type: 'collection_failed', title: 'ANAPEC collection failed', message: 'The source answered HTTP 503. It will be retried at the next scheduled run.', read_at: daysAgo(1), created_at: daysAgo(1, 2) },
      { id: 5, job_id: 21, type: 'application_reminder', title: 'Interview in 3 days', message: 'Prepare for your interview: review the job description and your notes.', read_at: daysAgo(1), created_at: daysAgo(1, 6) },
    ];
  }
}
