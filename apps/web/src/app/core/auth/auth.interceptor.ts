import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

let intentionalLogout = false;

export function setIntentionalLogout(active: boolean): void {
  intentionalLogout = active;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const platformId = inject(PLATFORM_ID);
  const router = inject(Router);

  let updatedReq = req;
  if (req.url.startsWith('/api')) {
    let headers = req.headers;
    const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
    if (isPlatformBrowser(platformId) && isMutation) {
      const xsrf = readCookie('XSRF-TOKEN');
      if (xsrf && !headers.has('X-XSRF-TOKEN')) {
        headers = headers.set('X-XSRF-TOKEN', xsrf);
      }
    }
    updatedReq = req.clone({ withCredentials: true, headers });
  }

  return next(updatedReq).pipe(
    catchError((err: unknown) => {
      if (isPlatformBrowser(platformId) && err instanceof HttpErrorResponse) {
        const isAuthEndpoint = req.url.includes('/api/v1/auth/');
        if (err.status === 401 && !isAuthEndpoint && !intentionalLogout && router.url.startsWith('/app')) {
          void router.navigateByUrl('/session-expired');
        }
      }
      return throwError(() => err);
    }),
  );
};
