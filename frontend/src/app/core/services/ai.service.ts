import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Cv, Job, JobMatch, Wrapped } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class AiService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/ai`;

  uploadCv(file: File): Observable<Cv> {
    const body = new FormData();
    body.append('cv', file);
    return this.http.post<Wrapped<Cv>>(`${this.api}/cv/upload`, body).pipe(map((r) => r.data));
  }

  cvs(): Observable<Cv[]> {
    return this.http.get<Wrapped<Cv[]>>(`${this.api}/cv`).pipe(map((r) => r.data));
  }

  analyzeCv(id: number): Observable<Cv> {
    return this.http.post<Wrapped<Cv>>(`${this.api}/cv/${id}/analyze`, {}).pipe(map((r) => r.data));
  }

  match(jobId: number): Observable<JobMatch> {
    return this.http.post<Wrapped<JobMatch>>(`${this.api}/match/${jobId}`, {}).pipe(map((r) => r.data));
  }

  recommendations(limit = 10): Observable<Job[]> {
    return this.http.get<Wrapped<Job[]>>(`${this.api}/recommendations`, { params: { limit } }).pipe(map((r) => r.data));
  }

  matches(): Observable<JobMatch[]> {
    return this.http.get<Wrapped<JobMatch[]>>(`${this.api}/matches`).pipe(map((r) => r.data));
  }
}
