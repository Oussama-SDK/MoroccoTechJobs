import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SearchProfile, SearchProfileInput, Wrapped } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class SearchProfilesService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/search-profiles`;

  list(): Observable<SearchProfile[]> {
    return this.http.get<Wrapped<SearchProfile[]>>(this.api).pipe(map((r) => r.data));
  }

  create(input: SearchProfileInput): Observable<SearchProfile> {
    return this.http.post<Wrapped<SearchProfile>>(this.api, input).pipe(map((r) => r.data));
  }

  update(id: number, input: Partial<SearchProfileInput>): Observable<SearchProfile> {
    return this.http.patch<Wrapped<SearchProfile>>(`${this.api}/${id}`, input).pipe(map((r) => r.data));
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`${this.api}/${id}`);
  }
}
