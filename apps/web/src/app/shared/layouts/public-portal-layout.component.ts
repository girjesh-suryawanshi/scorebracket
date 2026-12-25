import { Component, input } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';

@Component({
  selector: 'app-public-portal-layout',
  standalone: true,
  imports: [RouterLink, RouterOutlet, TosBrandLogoComponent],
  template: `
    <div class="min-h-dvh flex flex-col bg-[#F5F7FC] text-[#0F172A]">
      <header class="min-h-16 pt-[env(safe-area-inset-top)] bg-[#06182F] text-white border-b border-white/10">
        <div class="max-w-7xl mx-auto min-h-16 px-3 sm:px-6 flex flex-wrap items-center justify-between gap-2 sm:gap-4 py-2">
          <a routerLink="/" class="shrink-0">
            <app-tos-brand-logo theme="dark" subtitle="Public Tournament Portal" />
          </a>
          @if (tournamentName()) {
            <span class="hidden sm:inline text-sm font-semibold text-[#00DCE5] truncate">
              {{ tournamentName() }}
            </span>
          }
          <a routerLink="/auth/login" class="inline-flex items-center min-h-[44px] px-2 text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap">
            Organizer Login →
          </a>
        </div>
      </header>
      <main class="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <ng-content />
        <router-outlet />
      </main>
    </div>
  `,
})
export class PublicPortalLayoutComponent {
  readonly tournamentName = input<string>('');
}
