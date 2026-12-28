import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Application, ApplicationInput, Wrapped } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class ApplicationsService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/applications`;

  list(): Observable<Application[]> {
    return this.http.get<Wrapped<Application[]>>(this.api).pipe(map((r) => r.data));
  }

  get(id: number): Observable<Application> {
    return this.http.get<Wrapped<Application>>(`${this.api}/${id}`).pipe(map((r) => r.data));
  }

  create(input: ApplicationInput): Observable<Application> {
    return this.http.post<Wrapped<Application>>(this.api, input).pipe(map((r) => r.data));
  }

  update(id: number, input: ApplicationInput): Observable<Application> {
    return this.http.patch<Wrapped<Application>>(`${this.api}/${id}`, input).pipe(map((r) => r.data));
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`${this.api}/${id}`);
  }
}
