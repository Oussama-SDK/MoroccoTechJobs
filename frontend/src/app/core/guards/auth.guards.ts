import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Protected pages: wait for the session check, then allow or redirect to /login. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth
    .ensureLoaded()
    .pipe(map((user) => (user ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }))));
};

/** Login/register: already signed-in users go straight to the dashboard. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureLoaded().pipe(map((user) => (user ? router.createUrlTree(['/dashboard']) : true)));
};
