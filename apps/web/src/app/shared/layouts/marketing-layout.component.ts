import { Component, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';

@Component({
  selector: 'app-marketing-layout',
  standalone: true,
  imports: [RouterLink, RouterOutlet, TosBrandLogoComponent],
  template: `
    <div class="min-h-screen flex flex-col bg-[#F5F7FC] text-[#0F172A]">
      <header class="sticky top-0 z-40 h-16 bg-[#06182F] text-white border-b border-white/10">
        <div class="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <a routerLink="/" class="focus-visible:outline-2 focus-visible:outline-[#00DCE5] rounded-lg">
            <app-tos-brand-logo theme="dark" />
          </a>

          <nav aria-label="Marketing navigation" class="hidden md:flex items-center gap-6 text-sm font-medium text-slate-200">
            <a routerLink="/tournaments" class="hover:text-white transition-colors text-[#00DCE5] font-semibold">Tournaments</a>
            <a routerLink="/rankings" class="hover:text-white transition-colors">Rankings</a>
            <a routerLink="/features" class="hover:text-white transition-colors">Features</a>
            <a routerLink="/solutions/clubs" class="hover:text-white transition-colors">Solutions</a>
            <a routerLink="/pricing" class="hover:text-white transition-colors">Pricing</a>
            <a routerLink="/faq" class="hover:text-white transition-colors">Resources</a>
            <a routerLink="/contact" class="hover:text-white transition-colors">Contact</a>
          </nav>

          <div class="hidden md:flex items-center gap-3">
            <a
              routerLink="/auth/login"
              class="rounded-lg border border-white/25 px-4 py-2 text-sm font-medium text-white hover:bg-white/10 transition-colors"
            >
              Log in
            </a>
            <a routerLink="/auth/register" class="tos-btn-primary">
              Get started
            </a>
          </div>

          <button
            type="button"
            class="md:hidden rounded-lg p-2 text-slate-200 hover:bg-white/10 cursor-pointer"
            aria-label="Toggle navigation menu"
            [attr.aria-expanded]="mobileOpen()"
            (click)="mobileOpen.set(!mobileOpen())"
          >
            ☰
          </button>
        </div>

        @if (mobileOpen()) {
          <div class="md:hidden bg-[#06182F] border-b border-white/10 px-4 py-4 space-y-3 text-sm">
            <a routerLink="/tournaments" class="block py-1 text-[#00DCE5] font-semibold" (click)="mobileOpen.set(false)">Tournaments</a>
            <a routerLink="/rankings" class="block py-1 text-slate-200" (click)="mobileOpen.set(false)">Rankings</a>
            <a routerLink="/features" class="block py-1 text-slate-200" (click)="mobileOpen.set(false)">Features</a>
            <a routerLink="/solutions/clubs" class="block py-1 text-slate-200" (click)="mobileOpen.set(false)">Solutions</a>
            <a routerLink="/pricing" class="block py-1 text-slate-200" (click)="mobileOpen.set(false)">Pricing</a>
            <a routerLink="/contact" class="block py-1 text-slate-200" (click)="mobileOpen.set(false)">Contact</a>
            <div class="pt-2 flex gap-2">
              <a routerLink="/auth/login" class="tos-btn-secondary flex-1 !bg-transparent !text-white !border-white/25">Log in</a>
              <a routerLink="/auth/register" class="tos-btn-primary flex-1">Get started</a>
            </div>
          </div>
        }
      </header>

      <main class="flex-1">
        <ng-content />
        <router-outlet />
      </main>

      <footer class="bg-[#06182F] text-slate-300 border-t border-white/10 py-10 px-4 sm:px-6">
        <div class="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
          <div class="space-y-2">
            <app-tos-brand-logo theme="dark" />
            <p class="text-xs text-slate-400">Badminton tournament management platform for schools, academies, clubs, and associations.</p>
          </div>
          <div>
            <h3 class="text-xs font-semibold uppercase tracking-wider text-white mb-2">Platform</h3>
            <ul class="space-y-1.5 text-xs">
              <li><a routerLink="/features" class="hover:text-white">Features</a></li>
              <li><a routerLink="/pricing" class="hover:text-white">Pricing</a></li>
              <li><a routerLink="/about" class="hover:text-white">About</a></li>
            </ul>
          </div>
          <div>
            <h3 class="text-xs font-semibold uppercase tracking-wider text-white mb-2">Support</h3>
            <ul class="space-y-1.5 text-xs">
              <li><a routerLink="/faq" class="hover:text-white">FAQ</a></li>
              <li><a routerLink="/contact" class="hover:text-white">Contact</a></li>
            </ul>
          </div>
          <div>
            <h3 class="text-xs font-semibold uppercase tracking-wider text-white mb-2">Legal</h3>
            <ul class="space-y-1.5 text-xs">
              <li><a routerLink="/legal/terms" class="hover:text-white">Terms of Service</a></li>
              <li><a routerLink="/legal/privacy" class="hover:text-white">Privacy Policy</a></li>
              <li><a routerLink="/legal/refunds" class="hover:text-white">Refund Policy</a></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  `,
})
export class MarketingLayoutComponent {
  protected readonly mobileOpen = signal(false);
}
