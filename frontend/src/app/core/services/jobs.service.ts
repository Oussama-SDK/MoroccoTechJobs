import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Job, JobFilterOptions, JobSearchParams, Paginated, Wrapped } from '../../shared/models';

/** Drops empty values so the URL stays clean: /jobs?keyword=php instead of ?keyword=php&city=&... */
export function toParams(obj: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
  }
  return params;
}

@Injectable({ providedIn: 'root' })
export class JobsService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  search(criteria: JobSearchParams): Observable<Paginated<Job>> {
    return this.http.get<Paginated<Job>>(`${this.api}/jobs`, { params: toParams(criteria) });
  }

  get(id: number): Observable<Job> {
    return this.http.get<Wrapped<Job>>(`${this.api}/jobs/${id}`).pipe(map((r) => r.data));
  }

  latest(limit = 8): Observable<Job[]> {
    return this.http.get<Wrapped<Job[]>>(`${this.api}/jobs/latest`, { params: { limit } }).pipe(map((r) => r.data));
  }

  featured(limit = 5): Observable<Job[]> {
    return this.http.get<Wrapped<Job[]>>(`${this.api}/jobs/featured`, { params: { limit } }).pipe(map((r) => r.data));
  }

  filters(): Observable<JobFilterOptions> {
    return this.http.get<Wrapped<JobFilterOptions>>(`${this.api}/jobs/filters`).pipe(map((r) => r.data));
  }

  saved(page = 1): Observable<Paginated<Job>> {
    return this.http.get<Paginated<Job>>(`${this.api}/saved-jobs`, { params: { page } });
  }

  save(jobId: number): Observable<unknown> {
    return this.http.post(`${this.api}/saved-jobs/${jobId}`, {});
  }

  unsave(jobId: number): Observable<unknown> {
    return this.http.delete(`${this.api}/saved-jobs/${jobId}`);
  }

  /** Saves or unsaves depending on the current state; emits the new is_saved value. */
  toggle(job: Job): Observable<boolean> {
    const next = !job.is_saved;
    return (next ? this.save(job.id) : this.unsave(job.id)).pipe(map(() => next));
  }
}
