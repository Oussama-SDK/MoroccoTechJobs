import { HttpInterceptorFn } from '@angular/common/http';

/**
 * Sends cookies with every API call and asks Laravel for JSON.
 * Without "Accept: application/json", Laravel answers validation and auth failures
 * with HTML redirects instead of 422/401 JSON responses.
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') && !req.url.startsWith('/sanctum/')) return next(req);
  return next(
    req.clone({
      withCredentials: true,
      setHeaders: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    }),
  );
};
