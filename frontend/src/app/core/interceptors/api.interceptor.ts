import { HttpInterceptorFn } from '@angular/common/http';
import { lang } from '../i18n/i18n';

/**
 * Sends cookies with every API call and asks Laravel for JSON.
 * Without "Accept: application/json", Laravel answers validation and auth failures
 * with HTML redirects instead of 422/401 JSON responses. Accept-Language makes the server's
 * messages follow the interface language (not the browser's).
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') && !req.url.startsWith('/sanctum/')) return next(req);
  return next(
    req.clone({
      withCredentials: true,
      setHeaders: { Accept: 'application/json', 'Accept-Language': lang(), 'X-Requested-With': 'XMLHttpRequest' },
    }),
  );
};
