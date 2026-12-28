import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, mergeMap, of, throwError, timer } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Application, ApplicationInput, CollectionMethod, ConnectorType, LabelCount, SearchProfile, SearchProfileInput, Source, SourceInput,
} from '../../shared/models';
import { checkPublicUrl, urlProblemMessage } from '../../shared/url-safety';
import { enumLabel } from '../../shared/labels';
import { MOCK_USER, MockDb, USER_SKILLS } from './mock-db';

/**
 * Development-only fake backend. Answers the blueprint's REST endpoints (§9) from MockDb,
 * using the same response shapes as Laravel API Resources ({ data }, { data, meta }).
 * Enabled by environment.useMockApi; production builds swap in environment.prod.ts (false).
 */
const db = new MockDb();
const SESSION_KEY = 'mtj.mock.session';
const LATENCY_MS = 180;

type Handler = (req: HttpRequest<unknown>, params: string[]) => { status?: number; body?: unknown };

const loggedIn = () => {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
};
const setSession = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(SESSION_KEY, '1');
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable: session lasts until reload */
  }
};

/** Accent- and case-insensitive text: "Développeur" matches "developpeur". */
const fold = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const countBy = <T>(items: T[], key: (t: T) => string | null | undefined): LabelCount[] => {
  const map = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k) map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
};

const findJob = (id: string | number) => db.jobs.find((j) => j.id === Number(id));
const body = <T>(req: HttpRequest<unknown>) => (req.body ?? {}) as T;
const notFound = { status: 404, body: { message: 'Resource not found.' } };

function searchJobs(req: HttpRequest<unknown>) {
  const p = req.params;
  const keyword = fold(p.get('keyword'));
  let list = db.jobs.filter((j) => {
    if (keyword) {
      const haystack = fold([j.title, j.company?.name, j.category, ...j.skills].join(' '));
      if (!keyword.split(/\s+/).every((word) => haystack.includes(word))) return false;
    }
    if (p.get('city') && j.city !== p.get('city')) return false;
    if (p.get('experience') && j.experience_level !== p.get('experience')) return false;
    if (p.get('contract') && j.contract_type !== p.get('contract')) return false;
    if (p.get('work_mode') && j.work_mode !== p.get('work_mode')) return false;
    if (p.get('source') && !j.sources.some((s) => s.source_id === Number(p.get('source')))) return false;
    if (p.get('skill') && !j.skills.includes(p.get('skill')!)) return false;
    return true;
  });

  const sort = p.get('sort') ?? 'published_at';
  const dir = p.get('direction') === 'asc' ? 1 : -1;
  list = [...list].sort((a, b) => {
    if (sort === 'match_score') return ((a.match_score ?? -1) - (b.match_score ?? -1)) * dir;
    if (sort === 'title') return a.title.localeCompare(b.title) * dir;
    return (new Date(a.published_at ?? 0).getTime() - new Date(b.published_at ?? 0).getTime()) * dir;
  });
  return paginate(list.map((j) => db.summary(j)), req);
}

function paginate<T>(items: T[], req: HttpRequest<unknown>) {
  const perPage = Math.min(Number(req.params.get('per_page') ?? 15), 100);
  const total = items.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, Number(req.params.get('page') ?? 1)), lastPage);
  return {
    body: {
      data: items.slice((page - 1) * perPage, page * perPage),
      meta: { current_page: page, last_page: lastPage, per_page: perPage, total },
    },
  };
}

function filterOptions() {
  const opt = (rows: LabelCount[], label: (v: string) => string = (v) => v) =>
    rows.map((r) => ({ value: r.label, label: label(r.label), count: r.count }));
  return {
    cities: opt(countBy(db.jobs, (j) => j.city)),
    experience_levels: opt(countBy(db.jobs, (j) => j.experience_level), (v) => enumLabel('experience', v)),
    contract_types: opt(countBy(db.jobs, (j) => j.contract_type), (v) => enumLabel('contract', v)),
    work_modes: opt(countBy(db.jobs, (j) => j.work_mode), (v) => enumLabel('workMode', v)),
    sources: db.sources.map((s) => ({ value: String(s.id), label: s.name, count: s.jobs_count })),
    skills: opt(countBy(db.jobs.flatMap((j) => j.skills), (s) => s)),
  };
}

const CONNECTOR_FOR_METHOD: Record<CollectionMethod, ConnectorType> = {
  jsonld: 'HTML',
  rss: 'RSS',
  search_link: 'EXTERNAL',
};

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
};

/** Mirrors the validation the Laravel FormRequest must do (plus a DNS-resolved IP check there). */
function validateSource(input: SourceInput, ignoreId?: number): { status: number; body: unknown } | null {
  const fail = (field: string, message: string) => ({ status: 422, body: { message, errors: { [field]: [message] } } });
  if (!input.name?.trim()) return fail('name', 'Give the site a name.');
  if (input.name.trim().length > 60) return fail('name', 'Keep the name under 60 characters.');
  const baseProblem = checkPublicUrl(input.base_url ?? '');
  if (baseProblem) return fail('base_url', urlProblemMessage(baseProblem));
  if (db.sources.some((s) => s.id !== ignoreId && hostOf(s.base_url) === hostOf(input.base_url))) {
    return fail('base_url', 'This site is already in your sources.');
  }
  if (!Number.isInteger(input.collection_interval) || input.collection_interval < 60) {
    return fail('collection_interval', 'Collect at most once an hour, to respect the site’s rate limits.');
  }
  const method = input.configuration?.method;
  if (!method || !(method in CONNECTOR_FOR_METHOD)) return fail('configuration.method', 'Choose how the site is collected.');
  if (method === 'search_link') {
    const t = input.configuration.search_url_template ?? '';
    if (!/\{keyword\}|\{city\}/.test(t)) return fail('configuration.search_url_template', 'The search link needs {keyword} or {city}.');
    const p = checkPublicUrl(t.replace(/\{(keyword|city)\}/g, 'x'));
    if (p) return fail('configuration.search_url_template', urlProblemMessage(p));
  } else {
    const p = checkPublicUrl(input.configuration.start_url ?? '');
    if (p) return fail('configuration.start_url', urlProblemMessage(p));
  }
  return null;
}

/** Link checks for built-in sources (no name/method changes allowed there). */
function validateBuiltInChanges(s: Source, changes: Partial<SourceInput>): { status: number; body: unknown } | null {
  const fail = (field: string, message: string) => ({ status: 422, body: { message, errors: { [field]: [message] } } });
  if (changes.base_url !== undefined) {
    const p = checkPublicUrl(changes.base_url);
    if (p) return fail('base_url', urlProblemMessage(p));
    if (db.sources.some((x) => x.id !== s.id && hostOf(x.base_url) === hostOf(changes.base_url!))) {
      return fail('base_url', 'Another source already uses this website.');
    }
  }
  if (changes.collection_interval !== undefined && (!Number.isInteger(changes.collection_interval) || changes.collection_interval < 60)) {
    return fail('collection_interval', 'Collect at most once an hour, to respect the site’s rate limits.');
  }
  const cfg = changes.configuration;
  if (cfg?.start_url) {
    const p = checkPublicUrl(cfg.start_url);
    if (p) return fail('configuration.start_url', urlProblemMessage(p));
  }
  if (s.connector_type === 'EXTERNAL' && cfg?.search_url_template !== undefined) {
    if (!/\{keyword\}|\{city\}/.test(cfg.search_url_template)) {
      return fail('configuration.search_url_template', 'The search link needs {keyword} or {city}.');
    }
    const p = checkPublicUrl(cfg.search_url_template.replace(/\{(keyword|city)\}/g, 'x'));
    if (p) return fail('configuration.search_url_template', urlProblemMessage(p));
  }
  return null;
}

function refreshApplicationJobs(app: Application): Application {
  const job = findJob(app.job.id);
  return job ? { ...app, job: db.summary(job) } : app;
}

const routes: [string, RegExp, Handler][] = [
  // --- Sanctum + auth -------------------------------------------------------
  ['GET', /^\/sanctum\/csrf-cookie$/, () => ({ status: 204 })],
  ['GET', /^\/auth\/me$/, () => (loggedIn() ? { body: { data: MOCK_USER } } : { status: 401, body: { message: 'Unauthenticated.' } })],
  ['POST', /^\/auth\/login$/, (req) => {
    const { email, password } = body<{ email?: string; password?: string }>(req);
    if (!email?.includes('@') || !password) {
      return { status: 422, body: { message: 'These credentials do not match our records.', errors: { email: ['These credentials do not match our records.'] } } };
    }
    setSession(true);
    return { body: { data: { ...MOCK_USER, email } } };
  }],
  ['POST', /^\/auth\/register$/, (req) => {
    const b = body<{ name?: string; email?: string; password?: string; password_confirmation?: string }>(req);
    if (!b.name || !b.email?.includes('@') || (b.password ?? '').length < 8 || b.password !== b.password_confirmation) {
      return { status: 422, body: { message: 'Check the highlighted fields.', errors: { password: ['Passwords must be at least 8 characters and match.'] } } };
    }
    setSession(true);
    return { status: 201, body: { data: { ...MOCK_USER, name: b.name, email: b.email } } };
  }],
  ['POST', /^\/auth\/logout$/, () => (setSession(false), { status: 204 })],

  // --- Jobs -------------------------------------------------------------------
  ['GET', /^\/jobs\/latest$/, (req) => ({
    body: { data: [...db.jobs].sort((a, b) => b.published_at!.localeCompare(a.published_at!)).slice(0, Number(req.params.get('limit') ?? 8)).map((j) => db.summary(j)) },
  })],
  ['GET', /^\/jobs\/featured$/, (req) => ({
    body: { data: db.jobs.filter((j) => j.match_score !== null).sort((a, b) => b.match_score! - a.match_score!).slice(0, Number(req.params.get('limit') ?? 5)).map((j) => db.summary(j)) },
  })],
  ['GET', /^\/jobs\/filters$/, () => ({ body: { data: filterOptions() } })],
  ['GET', /^\/jobs\/skills$/, () => ({ body: { data: countBy(db.jobs.flatMap((j) => j.skills), (s) => s) } })],
  ['GET', /^\/jobs\/(\d+)$/, (_r, [id]) => { const j = findJob(id); return j ? { body: { data: db.withSaved(j) } } : notFound; }],
  ['GET', /^\/jobs$/, (req) => searchJobs(req)],

  // --- Saved jobs -------------------------------------------------------------
  ['GET', /^\/saved-jobs$/, (req) => paginate(db.jobs.filter((j) => db.savedIds.has(j.id)).map((j) => db.summary(j)), req)],
  ['POST', /^\/saved-jobs\/(\d+)$/, (_r, [id]) => (findJob(id) ? (db.savedIds.add(Number(id)), { status: 201, body: { data: { job_id: Number(id) } } }) : notFound)],
  ['DELETE', /^\/saved-jobs\/(\d+)$/, (_r, [id]) => (db.savedIds.delete(Number(id)), { status: 204 })],

  // --- Applications -------------------------------------------------------------
  ['GET', /^\/applications$/, () => ({ body: { data: db.applications.map(refreshApplicationJobs) } })],
  ['GET', /^\/applications\/(\d+)$/, (_r, [id]) => { const a = db.applications.find((x) => x.id === Number(id)); return a ? { body: { data: refreshApplicationJobs(a) } } : notFound; }],
  ['POST', /^\/applications$/, (req) => {
    const input = body<ApplicationInput>(req);
    const job = input.job_id ? findJob(input.job_id) : undefined;
    if (!job) return { status: 422, body: { message: 'The selected job is invalid.', errors: { job_id: ['The selected job is invalid.'] } } };
    if (db.applications.some((a) => a.job.id === job.id)) {
      return { status: 422, body: { message: 'You already track an application for this job.', errors: { job_id: ['Already tracked.'] } } };
    }
    const now = new Date().toISOString();
    const app: Application = {
      id: db.nextId(), job: db.summary(job), status: input.status ?? 'SAVED',
      applied_at: input.applied_at ?? (input.status === 'APPLIED' ? now : null),
      interview_date: input.interview_date ?? null, notes: input.notes ?? null, created_at: now, updated_at: now,
    };
    db.applications.push(app);
    return { status: 201, body: { data: app } };
  }],
  ['PATCH', /^\/applications\/(\d+)$/, (req, [id]) => {
    const app = db.applications.find((a) => a.id === Number(id));
    if (!app) return notFound;
    const input = body<ApplicationInput>(req);
    Object.assign(app, input, { updated_at: new Date().toISOString() });
    if (input.status === 'APPLIED' && !app.applied_at) app.applied_at = app.updated_at;
    return { body: { data: refreshApplicationJobs(app) } };
  }],
  ['DELETE', /^\/applications\/(\d+)$/, (_r, [id]) => ((db.applications = db.applications.filter((a) => a.id !== Number(id))), { status: 204 })],

  // --- Sources & collection -------------------------------------------------------
  ['GET', /^\/sources$/, () => ({ body: { data: db.sources } })],
  ['GET', /^\/sources\/(\d+)$/, (_r, [id]) => { const s = db.sources.find((x) => x.id === Number(id)); return s ? { body: { data: s } } : notFound; }],
  ['POST', /^\/sources$/, (req) => {
    const input = body<SourceInput>(req);
    const error = validateSource(input);
    if (error) return error;
    const method = input.configuration.method ?? 'jsonld';
    const source: Source = {
      id: db.nextId(),
      name: input.name.trim(),
      base_url: input.base_url.trim(),
      connector_type: CONNECTOR_FOR_METHOD[method],
      is_enabled: input.is_enabled,
      collection_interval: input.collection_interval,
      last_collected_at: null,
      jobs_count: 0,
      is_custom: true,
      configuration: {
        ...input.configuration,
        terms_confirmed_at: method === 'search_link' ? undefined : new Date().toISOString(),
      },
    };
    db.sources.push(source);
    return { status: 201, body: { data: source } };
  }],
  ['PATCH', /^\/sources\/(\d+)$/, (req, [id]) => {
    const s = db.sources.find((x) => x.id === Number(id));
    if (!s) return notFound;
    const changes = body<Partial<SourceInput>>(req);
    // Built-in sources: name and connector stay fixed (the reader is site-specific);
    // links, interval and the on/off switch can change. Links get the same checks as new sites.
    if (!s.is_custom) {
      const error = validateBuiltInChanges(s, changes);
      if (error) return error;
      if (changes.base_url !== undefined) s.base_url = changes.base_url.trim();
      if (changes.is_enabled !== undefined) s.is_enabled = changes.is_enabled;
      if (changes.collection_interval !== undefined) s.collection_interval = changes.collection_interval;
      if (changes.configuration) {
        const { start_url, search_url_template } = changes.configuration;
        s.configuration = { ...s.configuration };
        if (s.connector_type === 'EXTERNAL') {
          if (search_url_template !== undefined) s.configuration.search_url_template = search_url_template;
        } else if (start_url) {
          s.configuration.start_url = start_url;
        } else {
          delete s.configuration.start_url; // empty = start from the website address
        }
      }
      return { body: { data: s } };
    }
    const merged: SourceInput = {
      name: changes.name ?? s.name,
      base_url: changes.base_url ?? s.base_url,
      collection_interval: changes.collection_interval ?? s.collection_interval,
      is_enabled: changes.is_enabled ?? s.is_enabled,
      configuration: { ...s.configuration, ...changes.configuration },
    };
    const error = validateSource(merged, s.id);
    if (error) return error;
    Object.assign(s, merged, { connector_type: CONNECTOR_FOR_METHOD[merged.configuration.method ?? 'jsonld'] });
    return { body: { data: s } };
  }],
  ['DELETE', /^\/sources\/(\d+)$/, (_r, [id]) => {
    const s = db.sources.find((x) => x.id === Number(id));
    if (!s) return notFound;
    // Any source can be deleted. Collected jobs stay; links from them to this source are dropped.
    db.sources.splice(db.sources.indexOf(s), 1);
    return { status: 204 };
  }],
  ['POST', /^\/sources\/(\d+)\/collect$/, (_r, [id]) => {
    const s = db.sources.find((x) => x.id === Number(id));
    if (!s) return notFound;
    if (!s.is_enabled) return { status: 422, body: { message: `${s.name} is disabled. Enable it before collecting.` } };
    if (s.connector_type === 'EXTERNAL') return { status: 422, body: { message: `${s.name} is a search link: there is nothing to collect.` } };
    const now = new Date().toISOString();
    const found = 5 + Math.floor(Math.random() * 20);
    const created = Math.floor(Math.random() * 5);
    const run = { id: db.nextId(), source_id: s.id, source_name: s.name, started_at: now, finished_at: now, status: 'success' as const, jobs_found: found, jobs_created: created, duplicates_found: found - created, error_message: null };
    db.runs.unshift(run);
    s.last_collected_at = now;
    return { status: 202, body: { data: run } };
  }],
  ['GET', /^\/sources\/(\d+)\/runs$/, (_r, [id]) => ({ body: { data: db.runs.filter((r) => r.source_id === Number(id)) } })],
  ['GET', /^\/collection-runs$/, () => ({ body: { data: db.runs.slice(0, 50) } })],

  // --- Analytics (unique vacancies, not advertisements: blueprint §13) ---------------
  ['GET', /^\/analytics\/overview$/, () => ({
    body: { data: {
      total_jobs: db.jobs.length,
      new_this_week: db.jobs.filter((j) => Date.now() - new Date(j.published_at!).getTime() < 7 * 86400_000).length,
      active_sources: db.sources.filter((s) => s.is_enabled).length,
      companies_hiring: new Set(db.jobs.map((j) => j.company?.id)).size,
      source_advertisements: db.jobs.reduce((n, j) => n + j.sources.length, 0),
      applications_in_progress: db.applications.filter((a) => !['REJECTED', 'WITHDRAWN', 'SAVED'].includes(a.status)).length,
    } },
  })],
  ['GET', /^\/analytics\/jobs-by-city$/, () => ({ body: { data: countBy(db.jobs, (j) => j.city) } })],
  ['GET', /^\/analytics\/jobs-by-category$/, () => ({ body: { data: countBy(db.jobs, (j) => j.category) } })],
  ['GET', /^\/analytics\/top-skills$/, (req) => ({ body: { data: countBy(db.jobs.flatMap((j) => j.skills), (s) => s).slice(0, Number(req.params.get('limit') ?? 12)) } })],
  ['GET', /^\/analytics\/jobs-by-source$/, () => ({ body: { data: countBy(db.jobs.flatMap((j) => j.sources), (s) => s.source_name) } })],
  // Experience and work mode return raw enum values ('junior', 'remote'); the UI labels them in the active language.
  ['GET', /^\/analytics\/jobs-by-experience$/, () => ({ body: { data: countBy(db.jobs, (j) => j.experience_level) } })],
  ['GET', /^\/analytics\/jobs-by-work-mode$/, () => ({ body: { data: countBy(db.jobs, (j) => j.work_mode) } })],
  ['GET', /^\/analytics\/top-companies$/, (req) => ({ body: { data: countBy(db.jobs, (j) => j.company?.name).slice(0, Number(req.params.get('limit') ?? 8)) } })],
  ['GET', /^\/analytics\/jobs-over-time$/, (req) => {
    const days = Number(req.params.get('days') ?? 60);
    const points = Array.from({ length: days }, (_, i) => {
      const d = new Date(Date.now() - (days - 1 - i) * 86400_000).toISOString().slice(0, 10);
      return { date: d, count: db.jobs.filter((j) => j.published_at!.slice(0, 10) === d).length };
    });
    return { body: { data: points } };
  }],

  // --- AI -----------------------------------------------------------------------------
  ['GET', /^\/ai\/cv$/, () => ({ body: { data: db.cvs } })],
  ['POST', /^\/ai\/cv\/upload$/, (req) => {
    const file = (req.body as FormData | null)?.get('cv') as File | null;
    if (!file) return { status: 422, body: { message: 'Choose a PDF file to upload.' } };
    if (file.type !== 'application/pdf') return { status: 422, body: { message: 'The CV must be a PDF file.' } };
    if (file.size > 5 * 1024 * 1024) return { status: 422, body: { message: 'The CV must be 5 MB or smaller.' } };
    db.cvs.forEach((c) => (c.is_active = false));
    const cv = { id: db.nextId(), original_filename: file.name, is_active: true, created_at: new Date().toISOString(), analyzed: false, skills: [] };
    db.cvs.unshift(cv);
    return { status: 201, body: { data: cv } };
  }],
  ['POST', /^\/ai\/cv\/(\d+)\/analyze$/, (_r, [id]) => {
    const cv = db.cvs.find((c) => c.id === Number(id));
    if (!cv) return notFound;
    Object.assign(cv, { analyzed: true, skills: [...USER_SKILLS] });
    return { body: { data: cv } };
  }],
  ['POST', /^\/ai\/match\/(\d+)$/, (_r, [id]) => {
    const job = findJob(id);
    if (!job) return notFound;
    const match = db.buildMatch(job);
    job.match_score = match.score;
    db.matches = [match, ...db.matches.filter((m) => m.job.id !== job.id)];
    return { body: { data: match } };
  }],
  ['GET', /^\/ai\/recommendations$/, (req) => ({
    body: { data: db.jobs.filter((j) => (j.match_score ?? 0) >= 60).sort((a, b) => b.match_score! - a.match_score!).slice(0, Number(req.params.get('limit') ?? 10)).map((j) => db.summary(j)) },
  })],
  ['GET', /^\/ai\/matches$/, () => ({ body: { data: db.matches } })],

  // --- Notifications & saved searches ----------------------------------------------------
  ['GET', /^\/notifications$/, () => ({ body: { data: db.notifications } })],
  ['PATCH', /^\/notifications\/(\d+)\/read$/, (_r, [id]) => {
    const n = db.notifications.find((x) => x.id === Number(id));
    if (n && !n.read_at) n.read_at = new Date().toISOString();
    return { status: 204 };
  }],
  ['POST', /^\/notifications\/read-all$/, () => {
    const now = new Date().toISOString();
    db.notifications.forEach((n) => (n.read_at ??= now));
    return { status: 204 };
  }],
  ['GET', /^\/notification-settings$/, () => ({ body: { data: db.settings } })],
  ['PATCH', /^\/notification-settings$/, (req) => ((db.settings = { ...db.settings, ...body<object>(req) }), { body: { data: db.settings } })],
  ['GET', /^\/search-profiles$/, () => ({ body: { data: db.searchProfiles } })],
  ['POST', /^\/search-profiles$/, (req) => {
    const input = body<SearchProfileInput>(req);
    if (!input.name?.trim()) return { status: 422, body: { message: 'Give the saved search a name.' } };
    const profile: SearchProfile = { ...input, id: db.nextId() };
    db.searchProfiles.push(profile);
    return { status: 201, body: { data: profile } };
  }],
  ['PATCH', /^\/search-profiles\/(\d+)$/, (req, [id]) => {
    const p = db.searchProfiles.find((x) => x.id === Number(id));
    if (!p) return notFound;
    Object.assign(p, body<object>(req));
    return { body: { data: p } };
  }],
  ['DELETE', /^\/search-profiles\/(\d+)$/, (_r, [id]) => ((db.searchProfiles = db.searchProfiles.filter((p) => p.id !== Number(id))), { status: 204 })],
];

const PUBLIC_PATHS = [/^\/sanctum\//, /^\/auth\/(login|register|me)$/];

/**
 * Endpoints the Laravel API already implements (backend/routes/api.php). These go to the real
 * backend even in mock mode; add a pattern here as each backend slice is built. When the list
 * covers everything, set useMockApi to false and delete the mock.
 */
const SERVED_BY_LARAVEL = [/^\/jobs(\/|$)/, /^\/saved-jobs(\/|$)/];

export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.useMockApi) return next(req);

  const url = req.url.split('?')[0];
  let path: string;
  if (url.startsWith(environment.apiUrl)) path = url.slice(environment.apiUrl.length);
  else if (url.startsWith('/sanctum/')) path = url;
  else return next(req);

  if (SERVED_BY_LARAVEL.some((re) => re.test(path))) return next(req);

  return respond(req, path);
};

function respond(req: HttpRequest<unknown>, path: string): Observable<HttpResponse<unknown>> {
  let result: { status?: number; body?: unknown } = { status: 404, body: { message: `Mock API has no route for ${req.method} ${path}` } };

  if (environment.authEnabled && !PUBLIC_PATHS.some((re) => re.test(path)) && !loggedIn()) {
    result = { status: 401, body: { message: 'Unauthenticated.' } };
  } else {
    for (const [method, pattern, handler] of routes) {
      const m = method === req.method ? pattern.exec(path) : null;
      if (m) {
        result = handler(req, m.slice(1));
        break;
      }
    }
  }

  const status = result.status ?? 200;
  // Copy the body like a real network would (JSON serialisation). Without this, components would hold
  // references to MockDb's own objects, and a later mock mutation (e.g. sources.push) would silently
  // change component state behind Angular's back (seen as NG0100 ExpressionChangedAfterItHasBeenChecked).
  result = { ...result, body: result.body === undefined ? undefined : structuredClone(result.body) };
  return timer(LATENCY_MS).pipe(
    mergeMap(() =>
      status >= 400
        ? throwError(() => new HttpErrorResponse({ status, error: result.body, url: req.url, statusText: 'Mock error' }))
        : of(new HttpResponse({ status, body: result.body ?? null, url: req.url })),
    ),
  );
}

/** Exposed for the "Demo data" indicator in the toolbar. */
export const isMockApi = () => environment.useMockApi;
