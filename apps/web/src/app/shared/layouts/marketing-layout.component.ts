import { isPlatformBrowser } from '@angular/common';
import { Component, effect, inject, OnDestroy, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';

@Component({
  selector: 'app-marketing-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TosBrandLogoComponent],
  template: `
    <div class="min-h-dvh flex flex-col bg-[#F5F7FA] text-[#172033]">
      <!-- Top Stadium Header matching MatchArena Reference -->
      <header class="sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b border-white/10 bg-[#071529]/95 backdrop-blur-md">
        <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <a routerLink="/" class="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] rounded-lg">
            <app-tos-brand-logo theme="dark" />
          </a>

          <!-- Center Navigation -->
          <nav aria-label="Marketing navigation" class="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-200">
            <a
              routerLink="/"
              routerLinkActive="text-white font-semibold border-b-2 border-[#14B8A6] pb-0.5"
              [routerLinkActiveOptions]="{ exact: true }"
              class="hover:text-white transition-colors whitespace-nowrap"
            >
              Home
            </a>
            <a
              routerLink="/tournaments"
              routerLinkActive="text-[#5EEAD4] font-semibold border-b-2 border-[#14B8A6] pb-0.5"
              class="hover:text-white transition-colors whitespace-nowrap"
            >
              Tournaments
            </a>
            <a
              routerLink="/features"
              routerLinkActive="text-[#5EEAD4] font-semibold border-b-2 border-[#14B8A6] pb-0.5"
              class="hover:text-white transition-colors whitespace-nowrap"
            >
              Features
            </a>
            <a
              routerLink="/pricing"
              routerLinkActive="text-[#5EEAD4] font-semibold border-b-2 border-[#14B8A6] pb-0.5"
              class="hover:text-white transition-colors whitespace-nowrap"
            >
              Pricing
            </a>
            <a
              routerLink="/faq"
              routerLinkActive="text-[#5EEAD4] font-semibold border-b-2 border-[#14B8A6] pb-0.5"
              class="inline-flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap"
            >
              Resources
              <svg class="h-3.5 w-3.5 text-slate-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clip-rule="evenodd" />
              </svg>
            </a>
          </nav>

          <!-- Right Actions -->
          <div class="hidden lg:flex items-center gap-3 shrink-0">
            <a
              routerLink="/auth/login"
              class="rounded-full border border-white/25 bg-white/5 px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-white/15 hover:border-white/40 whitespace-nowrap"
            >
              Login
            </a>
            <a
              routerLink="/auth/register"
              class="rounded-full bg-gradient-to-r from-[#19D4C4] to-[#0FA69A] px-5 py-2 text-sm font-bold text-[#051B24] shadow-[0_6px_20px_rgba(20,184,166,0.38)] transition-all hover:brightness-105 hover:-translate-y-0.5 whitespace-nowrap"
            >
              Get Started Free
            </a>
          </div>

          <!-- Mobile & Tablet Toggle -->
          <button
            type="button"
            class="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 cursor-pointer"
            (click)="mobileOpen.set(!mobileOpen())"
            [attr.aria-expanded]="mobileOpen()"
            aria-label="Toggle navigation menu"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              @if (mobileOpen()) {
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
              } @else {
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              }
            </svg>
          </button>
        </div>

        @if (mobileOpen()) {
          <div class="lg:hidden border-t border-white/10 bg-[#0A1931] px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-1.5 text-sm font-medium text-slate-200 max-h-[82dvh] overflow-y-auto">
            <a routerLink="/" (click)="mobileOpen.set(false)" class="flex items-center min-h-[44px] rounded-lg px-3 hover:bg-white/10">Home</a>
            <a routerLink="/tournaments" (click)="mobileOpen.set(false)" class="flex items-center min-h-[44px] rounded-lg px-3 hover:bg-white/10">Tournaments</a>
            <a routerLink="/features" (click)="mobileOpen.set(false)" class="flex items-center min-h-[44px] rounded-lg px-3 hover:bg-white/10">Features</a>
            <a routerLink="/pricing" (click)="mobileOpen.set(false)" class="flex items-center min-h-[44px] rounded-lg px-3 hover:bg-white/10">Pricing</a>
            <a routerLink="/faq" (click)="mobileOpen.set(false)" class="flex items-center min-h-[44px] rounded-lg px-3 hover:bg-white/10">Resources &amp; FAQ</a>
            <div class="pt-3 mt-2 border-t border-white/10 grid grid-cols-2 gap-2.5">
              <a routerLink="/auth/login" (click)="mobileOpen.set(false)" class="flex items-center justify-center min-h-[44px] rounded-full border border-white/25 font-semibold text-white">
                Login
              </a>
              <a routerLink="/auth/register" (click)="mobileOpen.set(false)" class="flex items-center justify-center min-h-[44px] rounded-full bg-[#14B8A6] font-bold text-[#051B24]">
                Get Started Free
              </a>
            </div>
          </div>
        }
      </header>

      <main class="flex-1">
        <ng-content />
      </main>

      <!-- Dark Stadium Footer -->
      <footer class="bg-[#071529] text-slate-300 border-t border-white/10">
        <!-- Multi-sport readiness banner matching reference -->
        <div class="border-b border-white/10 bg-[#0B1E38]">
          <div class="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-3">
              <app-tos-brand-logo theme="dark" />
              <span class="hidden sm:inline-block h-5 w-px bg-white/15"></span>
              <span class="text-xs font-medium text-slate-400">Badminton Tournament Operations SaaS</span>
            </div>
            <div class="flex items-center gap-2.5 text-xs font-semibold text-white">
              <svg class="h-5 w-5 text-[#22E3D1]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3 7 15h10L12 3Zm0 12v4a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2v-1" />
              </svg>
              <span>Built for Badminton. <span class="text-[#22E3D1]">Ready for More Sports.</span></span>
            </div>
          </div>
        </div>

        <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div class="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div class="md:col-span-4 space-y-3">
              <p class="text-sm leading-relaxed text-slate-400 max-w-xs">
                Smart player registration, automated knockouts &amp; round-robin draws, real-time court scoring, QR attendance check-in, and verified PDF certificates.
              </p>
              <div class="flex flex-wrap gap-2 pt-1">
                <span class="inline-flex items-center gap-1.5 rounded-full bg-[#14B8A6]/15 border border-[#14B8A6]/30 px-3 py-1 text-[11px] font-semibold text-[#5EEAD4]">
                  🏸 Badminton Active
                </span>
                <span class="inline-flex items-center rounded-full bg-white/5 border border-white/10 px-3 py-1 text-[11px] font-medium text-slate-400">
                  Multi-Sport Ready Architecture
                </span>
              </div>
            </div>

            <div class="md:col-span-2 space-y-2.5 text-sm">
              <p class="font-semibold text-white">Platform</p>
              <ul class="space-y-2 text-slate-400">
                <li><a routerLink="/tournaments" class="hover:text-white transition-colors">Explore Tournaments</a></li>
                <li><a routerLink="/features" class="hover:text-white transition-colors">Features</a></li>
                <li><a routerLink="/pricing" class="hover:text-white transition-colors">Pricing</a></li>
                <li><a routerLink="/solutions" class="hover:text-white transition-colors">Solutions</a></li>
              </ul>
            </div>

            <div class="md:col-span-3 space-y-2.5 text-sm">
              <p class="font-semibold text-white">Organizers</p>
              <ul class="space-y-2 text-slate-400">
                <li><a routerLink="/auth/register" class="hover:text-white transition-colors">Get Started Free</a></li>
                <li><a routerLink="/auth/login" class="hover:text-white transition-colors">Organizer Login</a></li>
                <li><a routerLink="/faq" class="hover:text-white transition-colors">Resources &amp; FAQ</a></li>
                <li><a routerLink="/about" class="hover:text-white transition-colors">About ScoreBracket</a></li>
              </ul>
            </div>

            <div class="md:col-span-3 space-y-2.5 text-sm">
              <p class="font-semibold text-white">Trust &amp; Legal</p>
              <ul class="space-y-2 text-slate-400">
                <li><a routerLink="/contact" class="hover:text-white transition-colors">Contact Support</a></li>
                <li><a routerLink="/legal/privacy" class="hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a routerLink="/legal/terms" class="hover:text-white transition-colors">Terms &amp; Conditions</a></li>
              </ul>
            </div>
          </div>

          <div class="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <p>© 2026 ScoreBracket (scorebracket.com). Built for modern badminton tournaments.</p>
            <p>Web SaaS Platform • Real-Time Operations • Secure Tenant Isolation</p>
          </div>
        </div>
      </footer>
    </div>
  `,
})
export class MarketingLayoutComponent implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  protected readonly mobileOpen = signal(false);

  constructor() {
    effect(() => {
      const open = this.mobileOpen();
      if (isPlatformBrowser(this.platformId)) {
        document.body.style.overflow = open ? 'hidden' : '';
      }
    });
  }

  ngOnDestroy(): void {
    if (isPlatformBrowser(this.platformId)) {
      document.body.style.overflow = '';
    }
  }
}
