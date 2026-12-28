import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { t } from '../i18n/i18n';
import { AuthService } from '../services/auth.service';

/** Pulls the most useful message out of a Laravel error body. */
export function apiErrorMessage(err: unknown, fallback = t('error.generic')): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return t('error.unreachable');
    const body = err.error as { message?: string; errors?: Record<string, string[]> } | null;
    const firstFieldError = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    return firstFieldError ?? body?.message ?? fallback;
  }
  return fallback;
}

/**
 * Central HTTP error handling:
 * - 401 on a protected call: session expired, send the user to the login page.
 * - 419 (CSRF token mismatch) and 5xx/network errors: show a snackbar.
 * - 422 validation errors are left to the form that made the request.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const snack = inject(MatSnackBar);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        const isSessionCheck = req.url.endsWith('/auth/me');
        if (err.status === 401 && !isSessionCheck && environment.authEnabled) {
          auth.clear();
          router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
        } else if (err.status === 419) {
          snack.open(t('error.sessionExpired'), t('common.dismiss'), { duration: 6000 });
        } else if (err.status === 0 || err.status >= 500) {
          snack.open(apiErrorMessage(err), t('common.dismiss'), { duration: 6000 });
        }
      }
      return throwError(() => err);
    }),
  );
};
