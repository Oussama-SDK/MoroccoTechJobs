import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CollectionRun, Source, SourceInput, Wrapped } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class SourcesService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  list(): Observable<Source[]> {
    return this.http.get<Wrapped<Source[]>>(`${this.api}/sources`).pipe(map((r) => r.data));
  }

  /** Not in the original blueprint endpoint list: added so users can register their own sites. */
  create(input: SourceInput): Observable<Source> {
    return this.http.post<Wrapped<Source>>(`${this.api}/sources`, input).pipe(map((r) => r.data));
  }

  update(id: number, changes: Partial<SourceInput>): Observable<Source> {
    return this.http.patch<Wrapped<Source>>(`${this.api}/sources/${id}`, changes).pipe(map((r) => r.data));
  }

  /** Deletes any source (built-in or user-added). Collected jobs stay searchable. */
  delete(id: number): Observable<unknown> {
    return this.http.delete(`${this.api}/sources/${id}`);
  }

  collect(id: number): Observable<CollectionRun> {
    return this.http.post<Wrapped<CollectionRun>>(`${this.api}/sources/${id}/collect`, {}).pipe(map((r) => r.data));
  }

  runs(sourceId?: number): Observable<CollectionRun[]> {
    const url = sourceId ? `${this.api}/sources/${sourceId}/runs` : `${this.api}/collection-runs`;
    return this.http.get<Wrapped<CollectionRun[]>>(url).pipe(map((r) => r.data));
  }
}
