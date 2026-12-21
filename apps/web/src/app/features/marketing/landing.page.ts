import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [RouterLink, MarketingLayoutComponent],
  template: `
    <app-marketing-layout>
      <!-- Hero matching 005-landing-page.png -->
      <section class="relative overflow-hidden bg-gradient-to-br from-[#06182F] via-[#0A254D] to-[#0755FF] text-white">
        <div class="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_75%_25%,#00DCE5_0%,transparent_45%)]"></div>
        <div class="relative max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div class="lg:col-span-6 space-y-6">
            <span class="inline-flex items-center gap-2 rounded-full border border-[#00DCE5]/40 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#00DCE5]">
              🏸 Tournament Management for Badminton
            </span>

            <h1 class="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Run tournaments.<br />
              <span class="text-[#00DCE5]">Not spreadsheets.</span>
            </h1>

            <p class="text-base sm:text-lg text-slate-200 max-w-xl leading-relaxed">
              A complete, easy-to-use platform to plan, run, and manage badminton tournaments — from player registration to live scoring, draws, payments, and results.
            </p>

            <div class="flex flex-wrap items-center gap-3.5 pt-1">
              <a routerLink="/auth/register" class="tos-btn-primary !px-6 !py-3 !text-base">
                Get started →
              </a>
              <a
                routerLink="/features"
                class="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15 transition-colors"
              >
                ▶ Explore features
              </a>
            </div>

            <div class="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-200">
              <span>✓ Set up in minutes</span>
              <span>✓ For clubs, academies &amp; organizers</span>
              <span>✓ Built for badminton events</span>
            </div>
          </div>

          <!-- Right live preview cards (code-rendered SVG/HTML, no static screenshot backgrounds) -->
          <div class="lg:col-span-6 space-y-4">
            <div class="rounded-2xl border border-white/15 bg-[#06182F]/80 backdrop-blur p-5 shadow-2xl space-y-4">
              <div class="flex items-center justify-between">
                <span class="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 border border-red-400/40 px-2.5 py-0.5 text-[11px] font-bold text-red-200">
                  <span class="h-1.5 w-1.5 rounded-full bg-red-400 animate-pulse"></span>
                  LIVE SCORING · SAMPLE PREVIEW
                </span>
                <span class="text-xs text-slate-300 font-semibold">Men's Singles · R16</span>
              </div>
              <div class="space-y-2 text-sm">
                <div class="flex items-center justify-between rounded-lg bg-white/10 px-3.5 py-2.5">
                  <span class="font-semibold">Player A (Seed 1)</span>
                  <div class="flex items-center gap-2 font-mono font-bold tabular-nums">
                    <span class="text-slate-300">21</span>
                    <span class="text-slate-300">18</span>
                    <span class="rounded bg-[#0755FF] px-2 py-0.5 text-white">15</span>
                  </div>
                </div>
                <div class="flex items-center justify-between rounded-lg bg-white/5 px-3.5 py-2.5">
                  <span class="text-slate-200">Player B</span>
                  <div class="flex items-center gap-2 font-mono font-bold tabular-nums text-slate-300">
                    <span>19</span>
                    <span>21</span>
                    <span class="px-2 py-0.5">12</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="rounded-2xl border border-white/15 bg-[#06182F]/80 backdrop-blur p-5 shadow-xl">
              <div class="flex items-center justify-between mb-3">
                <span class="text-xs font-semibold text-[#00DCE5]">Tournament Draw</span>
                <span class="text-[11px] text-slate-300">Knockout Progression</span>
              </div>
              <svg viewBox="0 0 380 110" class="w-full h-24" aria-hidden="true">
                <rect x="8" y="10" width="96" height="22" rx="6" fill="#1E3A8A" />
                <rect x="8" y="40" width="96" height="22" rx="6" fill="#1E293B" />
                <rect x="8" y="76" width="96" height="22" rx="6" fill="#1E3A8A" />
                <path d="M104 21 H135 V51 H104 M135 36 H165" stroke="#00DCE5" stroke-width="2" fill="none" />
                <rect x="165" y="25" width="96" height="22" rx="6" fill="#0755FF" />
                <path d="M261 36 H290 V55 H310" stroke="#00DCE5" stroke-width="2" fill="none" />
                <rect x="310" y="42" width="58" height="26" rx="8" fill="#4F20F5" stroke="#00DCE5" stroke-width="1.5" />
              </svg>
            </div>
          </div>
        </div>
      </section>

      <!-- 6 Feature Cards -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 -mt-8 relative z-10">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          @for (feat of featureCards; track feat.title) {
            <article class="tos-card p-4 space-y-2 hover:shadow-md transition-shadow">
              <div class="h-10 w-10 rounded-lg flex items-center justify-center text-lg" [class]="feat.tone">
                {{ feat.icon }}
              </div>
              <h2 class="text-sm font-bold text-[#0F172A]">{{ feat.title }}</h2>
              <p class="text-xs text-[#64748B] leading-relaxed">{{ feat.desc }}</p>
            </article>
          }
        </div>
      </section>

      <!-- Lower Value Proposition -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div class="lg:col-span-6 tos-card p-6 bg-gradient-to-br from-[#06182F] to-[#0D2B54] text-white space-y-4">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold uppercase tracking-wider text-[#00DCE5]">Unified Workspace</span>
            <span class="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">Web SaaS</span>
          </div>
          <p class="text-lg font-bold">Organizer Console &amp; Mobile Umpire Scoring</p>
          <p class="text-sm text-slate-300">
            Configure categories, accept player entries, generate seeded brackets, assign courts without conflicts, and broadcast live scores.
          </p>
          <div class="grid grid-cols-3 gap-3 pt-2 text-center">
            <div class="rounded-lg bg-white/10 p-3">
              <p class="text-xs text-slate-300">Formats</p>
              <p class="text-sm font-bold mt-0.5">KO · RR · Groups</p>
            </div>
            <div class="rounded-lg bg-white/10 p-3">
              <p class="text-xs text-slate-300">Scoring</p>
              <p class="text-sm font-bold mt-0.5">BWF 3×21</p>
            </div>
            <div class="rounded-lg bg-white/10 p-3">
              <p class="text-xs text-slate-300">Exports</p>
              <p class="text-sm font-bold mt-0.5">PDF · QR · XLSX</p>
            </div>
          </div>
        </div>

        <div class="lg:col-span-6 space-y-5">
          <h2 class="text-3xl font-extrabold text-[#06182F] tracking-tight">
            Everything you need to run a badminton tournament
          </h2>
          <ul class="space-y-3 text-sm text-[#0F172A]">
            <li class="flex items-start gap-2.5">
              <span class="text-[#16A34A] font-bold">✓</span>
              <span>Eliminate manual spreadsheets, duplicate entries, and court scheduling conflicts.</span>
            </li>
            <li class="flex items-start gap-2.5">
              <span class="text-[#16A34A] font-bold">✓</span>
              <span>Deliver a responsive public tournament portal for players and spectators.</span>
            </li>
            <li class="flex items-start gap-2.5">
              <span class="text-[#16A34A] font-bold">✓</span>
              <span>Built for schools, colleges, clubs, academies, companies, and associations.</span>
            </li>
          </ul>
          <div class="pt-2 flex flex-wrap gap-3">
            <a routerLink="/auth/register" class="tos-btn-primary">Create Organization</a>
            <a routerLink="/contact" class="tos-btn-secondary">Talk to Us</a>
          </div>
        </div>
      </section>
    </app-marketing-layout>
  `,
})
export class LandingPage implements OnInit {
  private readonly seo = inject(SeoService);

  protected readonly featureCards = [
    { icon: '📅', title: 'Scheduling', desc: 'Plan tournaments, rounds, and conflict-free court slots.', tone: 'bg-blue-50 text-[#0755FF]' },
    { icon: '📡', title: 'Live Scoring', desc: 'Authoritative match scoring with real-time updates.', tone: 'bg-red-50 text-[#DC2626]' },
    { icon: '👥', title: 'Player Registration', desc: 'Online entries for singles, doubles & mixed pairs.', tone: 'bg-indigo-50 text-[#4F20F5]' },
    { icon: '🔀', title: 'Draws & Fixtures', desc: 'Reproducible knockout, round robin, and group draws.', tone: 'bg-cyan-50 text-[#0891B2]' },
    { icon: '💳', title: 'Payments', desc: 'Collect entry fees online with verified webhooks.', tone: 'bg-emerald-50 text-[#16A34A]' },
    { icon: '📊', title: 'Analytics', desc: 'Operational insights, reports, and QR certificates.', tone: 'bg-amber-50 text-[#D97706]' },
  ];

  ngOnInit(): void {
    this.seo.update({
      title: 'TournamentOS — Badminton Tournament Management Platform',
      description:
        'Plan, schedule, score, and publish badminton tournaments end-to-end — registrations, seeded draws, court scheduling, live scoring, and certificates.',
      path: '/',
    });
  }
}
