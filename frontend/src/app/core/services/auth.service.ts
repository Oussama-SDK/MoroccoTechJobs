import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User, Wrapped } from '../../shared/models';

/**
 * Laravel Sanctum SPA authentication (cookie based).
 * Flow: GET /sanctum/csrf-cookie sets XSRF-TOKEN, then Angular's HttpClient echoes it
 * as the X-XSRF-TOKEN header on POST/PATCH/DELETE (configured in app.config.ts).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  private readonly _user = signal<User | null>(null);
  /** Lets the guard call /auth/me only once per page load. */
  private checked = false;

  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);

  private csrf(): Observable<unknown> {
    return this.http.get('/sanctum/csrf-cookie');
  }

  login(email: string, password: string, remember = true): Observable<User> {
    return this.csrf().pipe(
      switchMap(() => this.http.post<Wrapped<User>>(`${this.api}/auth/login`, { email, password, remember })),
      map((r) => r.data),
      tap((u) => this.setUser(u)),
    );
  }

  register(name: string, email: string, password: string, password_confirmation: string): Observable<User> {
    return this.csrf().pipe(
      switchMap(() =>
        this.http.post<Wrapped<User>>(`${this.api}/auth/register`, { name, email, password, password_confirmation }),
      ),
      map((r) => r.data),
      tap((u) => this.setUser(u)),
    );
  }

  logout(): Observable<unknown> {
    return this.http.post(`${this.api}/auth/logout`, {}).pipe(
      catchError(() => of(null)),
      tap(() => this.clear()),
    );
  }

  /** Resolves the current session once; later calls reuse the cached result. */
  ensureLoaded(): Observable<User | null> {
    if (this.checked) return of(this._user());
    // Single-user mode: no session to check, the owner is always "signed in".
    if (!environment.authEnabled) {
      this.setUser(environment.localUser);
      return of(environment.localUser);
    }
    return this.http.get<Wrapped<User>>(`${this.api}/auth/me`).pipe(
      map((r) => r.data),
      catchError(() => of(null)),
      tap((u) => {
        this.checked = true;
        this._user.set(u);
      }),
    );
  }

  /** Called by the error interceptor when the API answers 401. */
  clear(): void {
    this.checked = true;
    this._user.set(null);
  }

  private setUser(u: User): void {
    this.checked = true;
    this._user.set(u);
  }
}
