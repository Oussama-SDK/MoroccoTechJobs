import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnalyticsOverview, LabelCount, TimePoint, Wrapped } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/analytics`;

  private get<T>(path: string, params: Record<string, string | number> = {}): Observable<T> {
    return this.http.get<Wrapped<T>>(`${this.api}/${path}`, { params }).pipe(map((r) => r.data));
  }

  overview = () => this.get<AnalyticsOverview>('overview');
  byCity = () => this.get<LabelCount[]>('jobs-by-city');
  byCategory = () => this.get<LabelCount[]>('jobs-by-category');
  topSkills = (limit = 12) => this.get<LabelCount[]>('top-skills', { limit });
  bySource = () => this.get<LabelCount[]>('jobs-by-source');
  overTime = (days = 60) => this.get<TimePoint[]>('jobs-over-time', { days });
  byExperience = () => this.get<LabelCount[]>('jobs-by-experience');
  byWorkMode = () => this.get<LabelCount[]>('jobs-by-work-mode');
  topCompanies = (limit = 8) => this.get<LabelCount[]>('top-companies', { limit });
}
