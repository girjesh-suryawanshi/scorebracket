import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MaAmbientCanvasComponent } from '../ui/ma-ambient-canvas.component';
import { MaSportBadgeComponent } from '../ui/ma-sport-badge.component';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';

@Component({
  selector: 'app-ma-auth-shell',
  standalone: true,
  imports: [RouterLink, TosBrandLogoComponent, MaSportBadgeComponent, MaAmbientCanvasComponent],
  template: `
    <div class="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#050A15] via-[#14243A] to-[#0F274A] flex flex-col">
      <!-- Sports Arena Canvas (Flying shuttles, rackets, stadium floodlights & cricket arcs) + Aurora orbs -->
      <app-ma-ambient-canvas [opacity]="0.9" [density]="24" />
      <div
        class="absolute -top-28 right-8 h-96 w-96 rounded-full bg-[#14B8A6]/20 blur-3xl pointer-events-none ma-aurora-a"
        aria-hidden="true"
      ></div>
      <div
        class="absolute -bottom-28 left-8 h-96 w-96 rounded-full bg-[#2563EB]/25 blur-3xl pointer-events-none ma-aurora-b"
        aria-hidden="true"
      ></div>

      <!-- Glassmorphic header bar -->
      <header class="relative z-10 h-16 border-b border-white/10 bg-[#050A15]/75 backdrop-blur-md">
        <div class="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <a routerLink="/" class="rounded-lg">
            <app-tos-brand-logo theme="dark" />
          </a>
          <div class="flex items-center gap-3">
            <span class="hidden sm:inline-flex">
              <app-ma-sport-badge variant="dark" />
            </span>
            <a
              routerLink="/"
              class="rounded-[10px] border border-white/20 bg-white/5 hover:bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors"
            >
              ← Back to Home
            </a>
          </div>
        </div>
      </header>

      <main class="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        <div class="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <!-- Left Executive Visual Panel -->
          <div class="hidden lg:block lg:col-span-5 text-white space-y-6 ma-animate-enter">
            <div class="inline-flex items-center gap-2 rounded-full border border-[#14B8A6]/35 bg-[#14B8A6]/10 px-3 py-1 text-[11px] font-bold text-[#5EEAD4]">
              <span class="h-2 w-2 rounded-full bg-[#14B8A6] ma-pulse-ring"></span>
              REAL-TIME TOURNAMENT ENGINE
            </div>

            <h1 class="text-4xl font-black leading-tight tracking-tight">
              {{ headline() }} <span class="text-[#14B8A6]">{{ accentHeadline() }}</span>
            </h1>
            <p class="text-sm text-slate-300 leading-relaxed max-w-md">{{ description() }}</p>

            <!-- Glassmorphic Terminal Preview Card inspired by EmployeeSync & LuminaQuant -->
            <div class="ma-glass-card rounded-2xl p-4 space-y-3.5 ma-animate-enter-delay-1">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-[#5EEAD4] tracking-wider uppercase">MatchArena Control Deck</span>
                <span class="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <span class="h-1.5 w-1.5 rounded-full bg-emerald-400 ma-pulse-ring"></span>
                  LIVE READY
                </span>
              </div>

              <svg viewBox="0 0 340 112" class="w-full rounded-xl bg-emerald-800/80 border border-white/15 shadow-inner" aria-hidden="true">
                <rect x="14" y="12" width="312" height="88" fill="none" stroke="white" stroke-opacity="0.82" stroke-width="1.8" />
                <line x1="170" y1="8" x2="170" y2="104" stroke="#14B8A6" stroke-width="2.5" stroke-dasharray="4 3" />
                <line x1="14" y1="56" x2="326" y2="56" stroke="white" stroke-opacity="0.65" stroke-width="1.2" />
                <line x1="115" y1="12" x2="115" y2="100" stroke="white" stroke-opacity="0.65" stroke-width="1.2" />
                <line x1="225" y1="12" x2="225" y2="100" stroke="white" stroke-opacity="0.65" stroke-width="1.2" />
                <circle cx="72" cy="76" r="7" fill="#2563EB" stroke="white" stroke-width="1.5" />
                <circle cx="272" cy="34" r="7" fill="#14B8A6" stroke="white" stroke-width="1.5" />
                <path d="M78 72 Q170 16 265 36" stroke="#5EEAD4" stroke-width="1.8" stroke-dasharray="4 4" fill="none" />
              </svg>

              <!-- Pipeline bridge inspired by EmployeeSync -->
              <div class="flex items-center justify-between gap-2 pt-1 text-[11px] font-bold">
                <span class="rounded-lg bg-[#2563EB]/25 border border-[#2563EB]/40 px-2.5 py-1.5 text-blue-200 flex-1 text-center">
                  QR Registration
                </span>
                <span class="h-7 w-7 rounded-full border border-[#14B8A6]/40 bg-[#0B1626] text-[#5EEAD4] flex items-center justify-center ma-slow-spin shrink-0">
                  ⟳
                </span>
                <span class="rounded-lg bg-[#14B8A6]/20 border border-[#14B8A6]/40 px-2.5 py-1.5 text-[#5EEAD4] flex-1 text-center">
                  Draws &amp; Live PDF
                </span>
              </div>
            </div>
          </div>

          <!-- Right Card Container -->
          <div class="lg:col-span-7 flex justify-center w-full ma-animate-enter-delay-1">
            <ng-content />
          </div>
        </div>
      </main>
    </div>
  `,
})
export class MaAuthShellComponent {
  readonly headline = input<string>('Manage Badminton Tournaments');
  readonly accentHeadline = input<string>('Effortlessly.');
  readonly description = input<string>(
    'From smart player registration and QR check-in to automated draws, court scheduling, live scoring, and verified certificates.',
  );
}
