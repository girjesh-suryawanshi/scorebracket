import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, OnDestroy, PLATFORM_ID, signal } from '@angular/core';

/**
 * Reactive SSR-safe breakpoint service backed by MediaQueryList listeners.
 * Avoids rendering duplicate hidden DOM trees across mobile/desktop adaptive views.
 */
@Injectable({ providedIn: 'root' })
export class ViewportService implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cleanups: (() => void)[] = [];

  readonly isBelowSm = signal(false);
  readonly isBelowMd = signal(false);
  readonly isBelowLg = signal(false);

  constructor() {
    if (!isPlatformBrowser(this.platformId) || typeof window.matchMedia !== 'function') {
      return;
    }

    this.bindMedia('(max-width: 639px)', this.isBelowSm);
    this.bindMedia('(max-width: 767px)', this.isBelowMd);
    this.bindMedia('(max-width: 1023px)', this.isBelowLg);
  }

  ngOnDestroy(): void {
    for (const fn of this.cleanups) fn();
  }

  private bindMedia(query: string, target: ReturnType<typeof signal<boolean>>): void {
    const mql = window.matchMedia(query);
    target.set(mql.matches);
    const handler = (e: MediaQueryListEvent) => target.set(e.matches);
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handler);
      this.cleanups.push(() => mql.removeEventListener('change', handler));
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(handler);
      this.cleanups.push(() => mql.removeListener(handler));
    }
  }
}
