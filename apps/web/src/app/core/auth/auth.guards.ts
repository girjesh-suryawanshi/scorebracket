import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) {
    return true;
  }
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.ensureSessionLoaded();
  if (!user) {
    return router.createUrlTree(['/auth/login'], { queryParams: { redirect: state.url } });
  }
  return true;
};

export const platformAdminGuard: CanActivateFn = async (_route, state) => {
  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) {
    return true;
  }
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.ensureSessionLoaded();
  if (!user) {
    return router.createUrlTree(['/auth/login'], { queryParams: { redirect: state.url } });
  }
  if (!user.platformAdmin) {
    return router.createUrlTree(['/app/dashboard']);
  }
  return true;
};

export const guestGuard: CanActivateFn = async () => {
  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) {
    return true;
  }
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.ensureSessionLoaded();
  if (user) {
    if (user.platformAdmin && !user.activeOrganization) {
      return router.createUrlTree(['/admin']);
    }
    return router.createUrlTree([
      user.activeOrganization && !user.activeOrganization.onboardingCompletedAt
        ? '/auth/onboarding'
        : '/app/dashboard',
    ]);
  }
  return true;
};
