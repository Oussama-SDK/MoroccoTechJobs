import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AppNotification, NotificationSettings, Wrapped } from '../../shared/models';

/** Holds the notification list in a signal so the toolbar badge and the page stay in sync. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  private readonly _items = signal<AppNotification[]>([]);
  readonly items = this._items.asReadonly();
  readonly unreadCount = computed(() => this._items().filter((n) => !n.read_at).length);

  refresh(): Observable<AppNotification[]> {
    return this.http
      .get<Wrapped<AppNotification[]>>(`${this.api}/notifications`)
      .pipe(map((r) => r.data), tap((items) => this._items.set(items)));
  }

  /** Optimistic update: the badge drops immediately, the request follows. */
  markRead(id: number): Observable<unknown> {
    const now = new Date().toISOString();
    this._items.update((list) => list.map((n) => (n.id === id ? { ...n, read_at: n.read_at ?? now } : n)));
    return this.http.patch(`${this.api}/notifications/${id}/read`, {});
  }

  markAllRead(): Observable<unknown> {
    const now = new Date().toISOString();
    this._items.update((list) => list.map((n) => ({ ...n, read_at: n.read_at ?? now })));
    return this.http.post(`${this.api}/notifications/read-all`, {});
  }

  settings(): Observable<NotificationSettings> {
    return this.http.get<Wrapped<NotificationSettings>>(`${this.api}/notification-settings`).pipe(map((r) => r.data));
  }

  updateSettings(changes: Partial<NotificationSettings>): Observable<NotificationSettings> {
    return this.http
      .patch<Wrapped<NotificationSettings>>(`${this.api}/notification-settings`, changes)
      .pipe(map((r) => r.data));
  }
}
