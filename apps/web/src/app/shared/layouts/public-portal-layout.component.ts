import { Component, input } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';

@Component({
  selector: 'app-public-portal-layout',
  standalone: true,
  imports: [RouterLink, RouterOutlet, TosBrandLogoComponent],
  template: `
    <div class="min-h-screen flex flex-col bg-[#F5F7FC] text-[#0F172A]">
      <header class="h-16 bg-[#06182F] text-white border-b border-white/10">
        <div class="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <a routerLink="/" class="shrink-0">
            <app-tos-brand-logo theme="dark" subtitle="Public Tournament Portal" />
          </a>
          @if (tournamentName()) {
            <span class="hidden sm:inline text-sm font-semibold text-[#00DCE5] truncate">
              {{ tournamentName() }}
            </span>
          }
          <a routerLink="/auth/login" class="text-xs font-medium text-slate-200 hover:text-white">
            Organizer Login →
          </a>
        </div>
      </header>
      <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        <ng-content />
        <router-outlet />
      </main>
    </div>
  `,
})
export class PublicPortalLayoutComponent {
  readonly tournamentName = input<string>('');
}
