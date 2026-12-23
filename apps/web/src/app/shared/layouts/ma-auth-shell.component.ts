import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MaAmbientCanvasComponent } from '../ui/ma-ambient-canvas.component';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';

@Component({
  selector: 'app-ma-auth-shell',
  standalone: true,
  imports: [RouterLink, TosBrandLogoComponent, MaAmbientCanvasComponent],
  template: `
    <div class="min-h-screen flex flex-col lg:grid lg:grid-cols-12 bg-[#F5F7FA] overflow-x-clip">
      <!-- Mobile Compact Navy Top Bar -->
      <header class="lg:hidden bg-[#14243A] text-white px-4 py-3.5 flex items-center justify-between border-b border-white/10">
        <a routerLink="/" class="rounded-lg">
          <app-tos-brand-logo theme="dark" [size]="32" />
        </a>
        <a
          routerLink="/"
          class="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white"
        >
          ← Back to Home
        </a>
      </header>

      <!-- Left Dark Navy Brand & Sports Visual Panel (Desktop lg:col-span-5/6 split) -->
      <aside class="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-gradient-to-br from-[#0E1B2E] via-[#14243A] to-[#1A355B] text-white flex-col justify-between p-10 xl:p-12">
        <!-- Subtle Sports Motion Canvas -->
        <app-ma-ambient-canvas [opacity]="0.34" [density]="16" />

        <!-- Signature Diagonal Teal Light Wave Sweep (inspired by reference auth images) -->
        <div
          class="pointer-events-none absolute -bottom-28 -right-24 h-[420px] w-[420px] rounded-full bg-gradient-to-tr from-[#2563EB]/30 via-[#14B8A6]/45 to-[#5EEAD4]/25 blur-3xl ma-aurora-a"
          aria-hidden="true"
        ></div>
        <div
          class="pointer-events-none absolute top-0 right-0 bottom-0 w-16 bg-gradient-to-l from-[#14B8A6]/15 to-transparent"
          aria-hidden="true"
        ></div>

        <!-- Top Branding + Pill -->
        <div class="relative z-10 space-y-6 ma-animate-enter">
          <a routerLink="/" class="inline-block rounded-lg">
            <app-tos-brand-logo theme="dark" [size]="38" />
          </a>

          <div class="space-y-4 max-w-lg pt-2">
            <span class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#5EEAD4]">
              🏸 Badminton Tournament Management SaaS
            </span>

            <h1 class="text-4xl xl:text-[42px] font-black leading-[1.1] tracking-tight">
              {{ headline() }}<br />
              <span class="text-[#14B8A6]">{{ accentHeadline() }}</span>
            </h1>

            <p class="text-sm xl:text-base text-slate-200 leading-relaxed max-w-md">
              {{ description() }}
            </p>
          </div>

          <!-- 2x2 Capability Chips -->
          <div class="grid grid-cols-2 gap-3 max-w-md pt-2 text-xs font-semibold">
            <div class="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
              <span class="h-7 w-7 rounded-lg bg-[#2563EB]/35 text-[#5EEAD4] flex items-center justify-center shrink-0">🏆</span>
              <span>Tournaments &amp; Draws</span>
            </div>
            <div class="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
              <span class="h-7 w-7 rounded-lg bg-[#14B8A6]/25 text-[#5EEAD4] flex items-center justify-center shrink-0">👥</span>
              <span>Players &amp; QR Check-In</span>
            </div>
            <div class="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
              <span class="h-7 w-7 rounded-lg bg-[#2563EB]/35 text-[#5EEAD4] flex items-center justify-center shrink-0">📅</span>
              <span>Courts &amp; Scheduling</span>
            </div>
            <div class="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
              <span class="h-7 w-7 rounded-lg bg-[#14B8A6]/25 text-[#5EEAD4] flex items-center justify-center shrink-0">📡</span>
              <span>Live Scoring &amp; PDFs</span>
            </div>
          </div>
        </div>

        <!-- Bottom Sports Arena Illustration (Prominent Badminton Smash + Court + Shuttle) -->
        <div class="relative z-10 pt-4 max-w-lg ma-animate-enter-delay-1">
          <svg viewBox="0 0 460 175" class="w-full h-auto" aria-hidden="true">
            <defs>
              <linearGradient id="authTealSweep" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stop-color="#2563EB" stop-opacity="0.1" />
                <stop offset="100%" stop-color="#14B8A6" stop-opacity="0.55" />
              </linearGradient>
            </defs>
            <!-- Diagonal Teal Arena Beam -->
            <polygon points="90,175 460,30 460,175" fill="url(#authTealSweep)" />
            <!-- Court Net Line -->
            <line x1="20" y1="152" x2="430" y2="152" stroke="#FFFFFF" stroke-opacity="0.24" stroke-width="1.5" />
            <line x1="230" y1="126" x2="230" y2="165" stroke="#5EEAD4" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="4 3" />

            <!-- Badminton Player Smash Silhouette -->
            <g transform="translate(120, 26)">
              <circle cx="52" cy="22" r="13" fill="#1E3A8A" stroke="#5EEAD4" stroke-width="1.4" />
              <path d="M44 37 C60 36 74 48 76 68 L72 114 L92 142 L78 146 L54 114 L32 146 L18 140 L40 100 L38 64 L16 44 L24 34 Z" fill="#0B1626" stroke="#38BDF8" stroke-opacity="0.35" />
              <path d="M62 42 L94 16 L102 22 L72 52 Z" fill="#2563EB" />
            </g>

            <!-- Badminton Racket & Shuttlecock Trajectory -->
            <g transform="translate(226, 28) rotate(32)">
              <ellipse cx="0" cy="-24" rx="20" ry="27" fill="#14B8A6" fill-opacity="0.12" stroke="#5EEAD4" stroke-width="2.5" />
              <line x1="0" y1="3" x2="0" y2="38" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" />
            </g>
            <path d="M242 22 Q320 4 384 52" stroke="#5EEAD4" stroke-width="2" stroke-dasharray="4 4" fill="none" />
            <g transform="translate(388, 56) rotate(22)" class="ma-animate-float">
              <circle cx="0" cy="8" r="6" fill="#FFFFFF" />
              <polygon points="-5,2 -13,-14 13,-14 5,2" fill="#FFFFFF" fill-opacity="0.88" />
              <rect x="-5" y="1" width="10" height="3" fill="#14B8A6" />
            </g>
          </svg>
        </div>
      </aside>

      <!-- Right Crisp Light Form Area -->
      <main class="lg:col-span-6 relative flex-1 flex flex-col justify-between p-5 sm:p-10 bg-gradient-to-br from-[#F5F7FA] via-[#F8FAFC] to-[#ECFEFF]/60 overflow-hidden">
        <!-- Soft decorative corner waves matching reference clean white/blue cards -->
        <div class="pointer-events-none hidden sm:block absolute -top-20 -right-20 h-72 w-72 rounded-full bg-[#14B8A6]/12 blur-2xl" aria-hidden="true"></div>
        <div class="pointer-events-none hidden sm:block absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[#2563EB]/10 blur-2xl" aria-hidden="true"></div>

        <!-- Top Desktop Navigation -->
        <div class="relative z-10 hidden lg:flex items-center justify-between max-w-md w-full mx-auto">
          <a routerLink="/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#14243A] transition-colors">
            ← Back to Home
          </a>
          <a routerLink="/tournaments" class="text-xs font-semibold text-[#2563EB] hover:underline">
            Explore Tournaments
          </a>
        </div>

        <!-- Centered Form Container -->
        <div class="relative z-10 flex-1 flex items-center justify-center py-6">
          <div class="w-full flex justify-center ma-animate-enter">
            <ng-content />
          </div>
        </div>

        <!-- Subtle Compliance Footer Links -->
        <div class="relative z-10 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#64748B] max-w-md w-full mx-auto">
          <a routerLink="/" class="hover:text-[#172033]">Back to Home</a>
          <span aria-hidden="true">·</span>
          <a routerLink="/legal/privacy" class="hover:text-[#172033]">Privacy Policy</a>
          <span aria-hidden="true">·</span>
          <a routerLink="/legal/terms" class="hover:text-[#172033]">Terms and Conditions</a>
        </div>
      </main>
    </div>
  `,
})
export class MaAuthShellComponent {
  readonly headline = input<string>('Your Tournament.');
  readonly accentHeadline = input<string>('Your Arena.');
  readonly description = input<string>(
    'Manage every match, player and tournament with confidence.',
  );
}
