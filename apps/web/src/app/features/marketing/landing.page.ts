import { isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PublicPortalApiService, PublicTournamentSummaryDto } from '../../core/public/public-portal.service';
import { SeoService } from '../../core/seo/seo.service';
import { getActiveSportProfile } from '../../core/sports/sport-profile';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';
import { MaAmbientCanvasComponent } from '../../shared/ui/ma-ambient-canvas.component';
import { MaPublicTournamentCardComponent } from '../../shared/ui/ma-public-tournament-card.component';
import { MaSportBadgeComponent } from '../../shared/ui/ma-sport-badge.component';

type DiscoveryFilter = 'ALL' | 'LIVE' | 'REG_OPEN' | 'UPCOMING' | 'COMPLETED';
type PreviewTabKey = 'SCORING' | 'DRAWS' | 'CHECKIN' | 'CERTIFICATES';

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    MarketingLayoutComponent,
    MaPublicTournamentCardComponent,
    MaSportBadgeComponent,
    MaAmbientCanvasComponent,
  ],
  template: `
    <app-marketing-layout>
      <!-- 1.1 Premium Animated Sports-Tech Hero Section -->
      <section class="relative overflow-hidden bg-gradient-to-br from-[#050A15] via-[#14243A] to-[#0F274A] text-white">
        <!-- Sports Arena Canvas (Badminton shuttle flights, rackets, stadium floodlights & cricket arcs) + Aurora Orbs -->
        <app-ma-ambient-canvas [opacity]="0.92" [density]="30" />
        <div
          class="absolute -top-24 -right-20 h-96 w-96 rounded-full bg-[#14B8A6]/22 blur-3xl pointer-events-none ma-aurora-a"
          aria-hidden="true"
        ></div>
        <div
          class="absolute -bottom-24 -left-16 h-96 w-96 rounded-full bg-[#2563EB]/25 blur-3xl pointer-events-none ma-aurora-b"
          aria-hidden="true"
        ></div>

        <!-- Live Scrolling Sports Telemetry Ticker -->
        <div class="relative z-10 max-w-full border-b border-white/10 bg-[#050A15]/70 backdrop-blur-sm overflow-hidden py-2">
          <div class="ma-ticker-track gap-8 text-[11px] font-semibold tracking-wider text-slate-300 uppercase px-4">
            @for (item of tickerItems(); track $index) {
              <span class="inline-flex items-center gap-2 whitespace-nowrap">
                <span class="h-1.5 w-1.5 rounded-full bg-[#14B8A6]"></span>
                <span class="text-white font-bold">{{ item.label }}</span>
                <span class="text-[#5EEAD4]">{{ item.tag }}</span>
              </span>
            }
          </div>
        </div>

        <div class="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div class="min-w-0 lg:col-span-6 space-y-6 ma-animate-enter">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="inline-flex items-center gap-2 rounded-full border border-[#14B8A6]/40 bg-[#14B8A6]/10 px-3 py-1 text-[11px] font-bold text-[#5EEAD4]">
                <span class="h-2 w-2 rounded-full bg-[#14B8A6] ma-pulse-ring"></span>
                {{ sport().displayName.toUpperCase() }} PLATFORM LIVE
              </span>
              <app-ma-sport-badge variant="dark" [showTagline]="true" />
            </div>

            <h1 class="text-4xl sm:text-5xl font-black tracking-tight leading-[1.08]">
              Every Tournament.<br />
              <span class="text-transparent bg-clip-text bg-gradient-to-r from-[#14B8A6] via-[#38BDF8] to-[#60A5FA]">
                One Powerful Platform.
              </span>
            </h1>

            <p class="text-base sm:text-lg text-slate-200 max-w-xl leading-relaxed">
              Create, manage and experience badminton tournaments effortlessly with intelligent registration, automated draws, smart scheduling and real-time scoring.
            </p>

            <div class="flex flex-wrap items-center gap-3.5 pt-1">
              <a routerLink="/auth/register" class="tos-btn-primary !px-6 !py-3 !text-base">
                Get Started Free →
              </a>
              <a
                href="#discover-tournaments"
                class="inline-flex items-center gap-2 rounded-[10px] border border-white/25 bg-[#0B1626]/70 backdrop-blur px-5 py-3 text-sm font-semibold text-white hover:bg-white/15 transition-colors"
              >
                Explore Tournaments ↓
              </a>
            </div>

            <!-- Trust Pills & Live DB Counters -->
            <div class="grid grid-cols-3 gap-3 pt-3 border-t border-white/10 max-w-lg">
              <div class="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
                <p class="text-2xl font-black text-white tabular-nums">{{ tournaments().length }}</p>
                <p class="text-[11px] text-slate-300">Public Events</p>
              </div>
              <div class="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
                <p class="text-2xl font-black text-[#14B8A6] tabular-nums">{{ liveTournaments().length }}</p>
                <p class="text-[11px] text-slate-300">Live Right Now</p>
              </div>
              <div class="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
                <p class="text-2xl font-black text-[#38BDF8] tabular-nums">{{ regOpenTournaments().length }}</p>
                <p class="text-[11px] text-slate-300">Open Entries</p>
              </div>
            </div>
          </div>

          <!-- Right Glassmorphic MatchArena Interactive Control Terminal -->
          <div class="min-w-0 lg:col-span-6 space-y-3 ma-animate-enter-delay-1">
            <div class="ma-glass-card rounded-2xl overflow-hidden">
              <!-- Terminal Window Chrome + Auto-Cycling Feature Tabs -->
              <div class="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-white/[0.03]">
                <div class="flex items-center gap-1.5" aria-hidden="true">
                  <span class="h-2.5 w-2.5 rounded-full bg-rose-400"></span>
                  <span class="h-2.5 w-2.5 rounded-full bg-amber-400"></span>
                  <span class="h-2.5 w-2.5 rounded-full bg-emerald-400"></span>
                </div>

                <div class="flex flex-wrap gap-1 text-[11px] font-semibold">
                  @for (tb of previewTabs; track tb.key) {
                    <button
                      type="button"
                      class="rounded-lg px-2.5 py-1 transition-colors cursor-pointer"
                      [class]="previewTab() === tb.key ? 'bg-[#2563EB] text-white' : 'text-slate-300 hover:bg-white/10'"
                      (click)="selectPreviewTab(tb.key)"
                    >
                      {{ tb.label }}
                    </button>
                  }
                </div>

                <span class="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#5EEAD4]">
                  <span class="h-1.5 w-1.5 rounded-full bg-[#14B8A6] ma-pulse-ring"></span>
                  ACTIVE
                </span>
              </div>

              <!-- 5s Cycle Progress Line -->
              <div class="h-0.5 w-full bg-white/10 overflow-hidden">
                @if (!tabPaused()) {
                  <div class="h-full bg-gradient-to-r from-[#14B8A6] to-[#2563EB] ma-cycle-sweep"></div>
                }
              </div>

              <!-- Dynamic Tab Body -->
              <div class="p-5 space-y-4 min-h-[255px] flex flex-col justify-between">
                @if (previewTab() === 'SCORING') {
                  <div class="space-y-3 ma-animate-enter">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold text-[#5EEAD4]">LIVE BADMINTON COURT ENGINE</span>
                      <span class="text-slate-300 font-semibold">BWF 3×21 · Doubles &amp; Singles</span>
                    </div>
                    <svg viewBox="0 0 420 155" class="w-full rounded-xl bg-emerald-800/90 border border-emerald-400/30 shadow-inner" aria-hidden="true">
                      <rect x="20" y="14" width="380" height="127" fill="none" stroke="white" stroke-opacity="0.85" stroke-width="2" />
                      <line x1="210" y1="10" x2="210" y2="145" stroke="#14B8A6" stroke-width="3" stroke-dasharray="5 4" />
                      <line x1="20" y1="77" x2="400" y2="77" stroke="white" stroke-opacity="0.7" stroke-width="1.5" />
                      <line x1="145" y1="14" x2="145" y2="141" stroke="white" stroke-opacity="0.7" stroke-width="1.5" />
                      <line x1="275" y1="14" x2="275" y2="141" stroke="white" stroke-opacity="0.7" stroke-width="1.5" />
                      <rect x="24" y="80" width="118" height="58" rx="4" fill="#14B8A6" fill-opacity="0.3" />
                      <circle cx="90" cy="108" r="8" fill="#2563EB" stroke="white" stroke-width="2" />
                      <circle cx="330" cy="46" r="8" fill="#14B8A6" stroke="white" stroke-width="2" />
                      <path d="M98 103 Q210 18 322 50" stroke="#5EEAD4" stroke-width="2" stroke-dasharray="4 4" fill="none" />
                    </svg>
                    <p class="text-xs text-slate-300">
                      Authoritative WebSocket &amp; SSE scoring with set/match victory celebrations and service parity rotation.
                    </p>
                  </div>
                } @else if (previewTab() === 'DRAWS') {
                  <div class="space-y-3 ma-animate-enter">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold text-[#5EEAD4]">AUTO DRAWS &amp; DRAG-DROP EDITOR</span>
                      <span class="text-slate-300 font-semibold">Knockout · Round Robin · Groups</span>
                    </div>
                    <svg viewBox="0 0 380 140" class="w-full rounded-xl bg-white/5 border border-white/10 p-2" aria-hidden="true">
                      <rect x="12" y="16" width="102" height="24" rx="6" fill="#2563EB" fill-opacity="0.75" />
                      <rect x="12" y="48" width="102" height="24" rx="6" fill="#1E293B" />
                      <rect x="12" y="88" width="102" height="24" rx="6" fill="#2563EB" fill-opacity="0.75" />
                      <path d="M114 28 H145 V60 H114 M145 44 H178" stroke="#14B8A6" stroke-width="2" fill="none" />
                      <rect x="178" y="32" width="102" height="24" rx="6" fill="#14B8A6" fill-opacity="0.85" />
                      <path d="M280 44 H305 V68 H320" stroke="#14B8A6" stroke-width="2" fill="none" />
                      <rect x="316" y="54" width="54" height="28" rx="8" fill="#4F46E5" stroke="#5EEAD4" stroke-width="1.5" />
                    </svg>
                    <p class="text-xs text-slate-300">
                      Generate seeded brackets automatically, rearrange matchups via drag-and-drop, and maintain revision history.
                    </p>
                  </div>
                } @else if (previewTab() === 'CHECKIN') {
                  <div class="space-y-3 ma-animate-enter">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold text-[#5EEAD4]">QR ATTENDANCE &amp; SMART FORMS</span>
                      <span class="text-slate-300 font-semibold">Mobile OTP &amp; Reg ID Verified</span>
                    </div>
                    <div class="grid grid-cols-2 gap-3 text-xs">
                      <div class="rounded-xl border border-white/10 bg-white/5 p-3.5 space-y-1.5">
                        <p class="font-bold text-white">Intelligent Forms</p>
                        <p class="text-[11px] text-slate-300">Auto-adapts for Corporate, School, College &amp; Open events.</p>
                      </div>
                      <div class="rounded-xl border border-[#14B8A6]/35 bg-[#14B8A6]/10 p-3.5 space-y-1.5">
                        <p class="font-bold text-[#5EEAD4]">Instant QR Check-In</p>
                        <p class="text-[11px] text-slate-200">Players verify at venue gates; attendance hits dashboard live.</p>
                      </div>
                    </div>
                    <p class="text-xs text-slate-300">
                      Zero manual desk queues — secure non-guessable QR tokens with tournament and match-level check-in.
                    </p>
                  </div>
                } @else {
                  <div class="space-y-3 ma-animate-enter">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold text-[#5EEAD4]">BRANDED CERTIFICATE STUDIO</span>
                      <span class="text-slate-300 font-semibold">Winner · Runner-Up · Participation</span>
                    </div>
                    <div class="rounded-xl border-2 border-amber-400/60 bg-white/5 p-4 text-center space-y-1">
                      <p class="text-[10px] font-bold uppercase tracking-widest text-amber-300">CHAMPIONSHIP AWARD</p>
                      <p class="text-lg font-black text-white">A4 Landscape &amp; Portrait PDF</p>
                      <p class="text-[11px] text-slate-300">Includes Org Logos, Player Photos, Dynamic Placeholders &amp; Bulk ZIP</p>
                    </div>
                    <p class="text-xs text-slate-300">
                      Every issued certificate carries a unique verification ID and scannable ZXing QR code.
                    </p>
                  </div>
                }

                <!-- Animated Pipeline Sync Strip -->
                <div class="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] font-bold">
                  <span class="rounded-lg bg-[#2563EB]/25 border border-[#2563EB]/40 px-3 py-1.5 text-blue-200 flex-1 text-center">
                    Registration &amp; QR
                  </span>
                  <span class="h-7 w-7 rounded-full border border-[#14B8A6]/40 bg-[#050A15] text-[#5EEAD4] flex items-center justify-center ma-slow-spin shrink-0">
                    ⟳
                  </span>
                  <span class="rounded-lg bg-[#14B8A6]/20 border border-[#14B8A6]/40 px-3 py-1.5 text-[#5EEAD4] flex-1 text-center">
                    Draws · Scoring · PDF
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 1.2 & 1.3 Live and Upcoming Public Tournament Discovery (Backend API Driven) -->
      <section id="discover-tournaments" class="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div class="space-y-1">
            <span class="text-xs font-bold uppercase tracking-wider text-[#2563EB]">Live Tournament Discovery</span>
            <h2 class="text-2xl sm:text-3xl font-extrabold text-[#14243A] tracking-tight">
              Explore Badminton Tournaments
            </h2>
            <p class="text-sm text-[#64748B]">
              Real-time directory of published, publicly discoverable badminton events across organizations.
            </p>
          </div>
          <a routerLink="/tournaments" class="tos-btn-secondary text-xs">
            Full Directory &amp; ELO Rankings →
          </a>
        </div>

        <!-- Search & Filters -->
        <div class="tos-card p-4 grid gap-3 sm:grid-cols-12 items-end text-xs">
          <div class="sm:col-span-5">
            <label for="lp-search" class="block font-semibold text-[#334155] mb-1">Search Tournaments or Organizers</label>
            <input
              id="lp-search"
              type="search"
              class="tos-input"
              placeholder="Search championship, club, venue..."
              [(ngModel)]="searchQ"
              (ngModelChange)="loadPublicTournaments()"
            />
          </div>
          <div class="sm:col-span-3">
            <label for="lp-city" class="block font-semibold text-[#334155] mb-1">City</label>
            <input
              id="lp-city"
              type="text"
              class="tos-input"
              placeholder="Filter by city..."
              [(ngModel)]="filterCity"
              (ngModelChange)="loadPublicTournaments()"
            />
          </div>
          <div class="sm:col-span-2">
            <label for="lp-level" class="block font-semibold text-[#334155] mb-1">Level</label>
            <select
              id="lp-level"
              class="tos-input"
              [(ngModel)]="filterLevel"
              (ngModelChange)="loadPublicTournaments()"
            >
              <option value="">All Levels</option>
              <option value="CLUB">Club</option>
              <option value="DISTRICT">District</option>
              <option value="STATE">State</option>
              <option value="NATIONAL">National</option>
              <option value="CORPORATE">Corporate</option>
            </select>
          </div>
          <div class="sm:col-span-2 flex items-center h-[42px]">
            <label class="inline-flex items-center gap-2 font-semibold text-[#172033] cursor-pointer">
              <input type="checkbox" [(ngModel)]="freeOnly" (ngModelChange)="loadPublicTournaments()" class="h-4 w-4 accent-[#2563EB]" />
              <span>Free Entry Only</span>
            </label>
          </div>
        </div>

        <!-- Discovery Section Tabs -->
        <div class="flex flex-wrap gap-2 text-xs font-semibold">
          <button
            type="button"
            class="rounded-full px-4 py-2 transition-colors cursor-pointer"
            [class]="activeFilter() === 'ALL' ? 'bg-[#14243A] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#2563EB]'"
            (click)="activeFilter.set('ALL')"
          >
            All Public ({{ tournaments().length }})
          </button>
          <button
            type="button"
            class="rounded-full px-4 py-2 transition-colors cursor-pointer"
            [class]="activeFilter() === 'LIVE' ? 'bg-[#DC2626] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#DC2626]'"
            (click)="activeFilter.set('LIVE')"
          >
            ● Live Tournaments ({{ liveTournaments().length }})
          </button>
          <button
            type="button"
            class="rounded-full px-4 py-2 transition-colors cursor-pointer"
            [class]="activeFilter() === 'REG_OPEN' ? 'bg-[#16A34A] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#16A34A]'"
            (click)="activeFilter.set('REG_OPEN')"
          >
            Registration Open ({{ regOpenTournaments().length }})
          </button>
          <button
            type="button"
            class="rounded-full px-4 py-2 transition-colors cursor-pointer"
            [class]="activeFilter() === 'UPCOMING' ? 'bg-[#2563EB] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#2563EB]'"
            (click)="activeFilter.set('UPCOMING')"
          >
            Upcoming ({{ upcomingTournaments().length }})
          </button>
          <button
            type="button"
            class="rounded-full px-4 py-2 transition-colors cursor-pointer"
            [class]="activeFilter() === 'COMPLETED' ? 'bg-[#14243A] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#14243A]'"
            (click)="activeFilter.set('COMPLETED')"
          >
            Recently Completed ({{ completedTournaments().length }})
          </button>
        </div>

        @if (loadingTournaments()) {
          <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            @for (sk of [1, 2, 3]; track sk) {
              <div class="tos-card p-5 space-y-3 animate-pulse">
                <div class="h-8 bg-slate-200 rounded-lg"></div>
                <div class="h-5 w-2/3 bg-slate-200 rounded"></div>
                <div class="h-4 w-1/2 bg-slate-100 rounded"></div>
                <div class="h-9 bg-slate-100 rounded-lg"></div>
              </div>
            }
          </div>
        } @else if (visibleTournaments().length === 0) {
          <div class="tos-card p-10 text-center space-y-3">
            <p class="text-base font-bold text-[#14243A]">No matching public tournaments found right now</p>
            <p class="text-sm text-[#64748B] max-w-md mx-auto">
              Clear your search filters or create your organization to publish your first public badminton championship.
            </p>
            <div class="pt-1 flex justify-center gap-3">
              <button type="button" class="tos-btn-secondary text-xs" (click)="resetFilters()">Reset Filters</button>
              <a routerLink="/auth/register" class="tos-btn-primary text-xs">Host a Tournament →</a>
            </div>
          </div>
        } @else {
          <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            @for (t of visibleTournaments(); track t.slug) {
              <app-ma-public-tournament-card [tournament]="t" />
            }
          </div>
        }
      </section>

      <!-- 1.4 How MatchArena Works -->
      <section class="bg-white border-y border-[#E2E8F0] py-14 px-4 sm:px-6">
        <div class="max-w-7xl mx-auto space-y-8">
          <div class="text-center max-w-2xl mx-auto space-y-2">
            <span class="text-xs font-bold uppercase tracking-wider text-[#14B8A6]">Guided End-to-End Flow</span>
            <h2 class="text-3xl font-extrabold text-[#14243A]">How MatchArena Works</h2>
            <p class="text-sm text-[#64748B]">Built so first-time organizers launch in minutes without sacrificing pro tournament control.</p>
          </div>
          <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            @for (step of howItWorks; track step.step) {
              <div class="tos-card p-5 space-y-2.5 hover:-translate-y-0.5 hover:border-[#2563EB]/40 hover:shadow-md transition-all">
                <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB]/10 text-[#2563EB] font-extrabold text-xs">
                  {{ step.step }}
                </span>
                <h3 class="text-base font-bold text-[#14243A]">{{ step.title }}</h3>
                <p class="text-xs text-[#64748B] leading-relaxed">{{ step.desc }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Key Capabilities -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div class="space-y-1">
            <span class="text-xs font-bold uppercase tracking-wider text-[#2563EB]">Core Platform Capabilities</span>
            <h2 class="text-3xl font-extrabold text-[#14243A]">Designed for Every Badminton Format</h2>
          </div>
          <a routerLink="/features" class="text-xs font-bold text-[#2563EB] hover:underline">Explore all capabilities →</a>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          @for (cap of capabilities; track cap.title) {
            <article class="tos-card p-5 space-y-2 hover:-translate-y-0.5 hover:shadow-md transition-all">
              <div class="h-10 w-10 rounded-xl flex items-center justify-center text-lg" [class]="cap.tone">
                {{ cap.icon }}
              </div>
              <h3 class="text-base font-bold text-[#14243A]">{{ cap.title }}</h3>
              <p class="text-xs text-[#64748B] leading-relaxed">{{ cap.desc }}</p>
            </article>
          }
        </div>
      </section>

      <!-- Why Organizations Choose MatchArena & Final CTA -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1626] via-[#14243A] to-[#2563EB] text-white p-8 sm:p-12 grid gap-8 lg:grid-cols-12 items-center shadow-xl">
          <div class="lg:col-span-7 space-y-4">
            <app-ma-sport-badge variant="dark" />
            <h2 class="text-3xl font-extrabold leading-tight">Why Organizations Choose MatchArena</h2>
            <ul class="grid sm:grid-cols-2 gap-3 text-sm text-slate-200 pt-1">
              <li class="flex items-start gap-2"><span class="text-[#14B8A6] font-bold">✓</span> Zero spreadsheets &amp; conflict-free court schedules</li>
              <li class="flex items-start gap-2"><span class="text-[#14B8A6] font-bold">✓</span> Intelligent forms for schools, corporates &amp; clubs</li>
              <li class="flex items-start gap-2"><span class="text-[#14B8A6] font-bold">✓</span> QR attendance check-in &amp; live spectator links</li>
              <li class="flex items-start gap-2"><span class="text-[#14B8A6] font-bold">✓</span> Branded Winner, Runner-Up &amp; Participation PDFs</li>
            </ul>
          </div>
          <div class="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3 justify-end">
            <a routerLink="/auth/register" class="tos-btn-primary !py-3.5 !text-base justify-center">
              Get Started Free →
            </a>
            <a routerLink="/contact" class="inline-flex items-center justify-center rounded-[10px] border border-white/30 bg-white/10 hover:bg-white/20 px-5 py-3 text-sm font-semibold text-white transition-colors">
              Schedule a Walkthrough
            </a>
          </div>
        </div>
      </section>
    </app-marketing-layout>
  `,
})
export class LandingPage implements OnInit, OnDestroy {
  private readonly seo = inject(SeoService);
  private readonly publicApi = inject(PublicPortalApiService);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly sport = computed(() => getActiveSportProfile());
  protected readonly tournaments = signal<PublicTournamentSummaryDto[]>([]);
  protected readonly loadingTournaments = signal(false);
  protected readonly activeFilter = signal<DiscoveryFilter>('ALL');

  protected readonly previewTabs: { key: PreviewTabKey; label: string }[] = [
    { key: 'SCORING', label: 'Live Court' },
    { key: 'DRAWS', label: 'Auto Draws' },
    { key: 'CHECKIN', label: 'QR Check-In' },
    { key: 'CERTIFICATES', label: 'Certificates' },
  ];
  protected readonly previewTab = signal<PreviewTabKey>('SCORING');
  protected readonly tabPaused = signal(false);
  private cycleTimer?: ReturnType<typeof setInterval>;

  protected searchQ = '';
  protected filterCity = '';
  protected filterLevel = '';
  protected freeOnly = false;

  protected readonly tickerItems = computed(() => {
    const base = [
      { label: 'BADMINTON SAAS', tag: 'BWF 3×21 ENGINE' },
      { label: 'SMART DRAWS', tag: 'KNOCKOUT · ROUND ROBIN · GROUPS' },
      { label: 'QR CHECK-IN', tag: 'OTP & REG ID VERIFIED' },
      { label: 'CERTIFICATES', tag: 'WINNER · RUNNER-UP · PARTICIPATION PDF' },
      ...this.tournaments()
        .slice(0, 4)
        .map((t) => ({ label: t.name.toUpperCase(), tag: t.city || t.status })),
    ];
    return [...base, ...base];
  });

  protected readonly liveTournaments = computed(() =>
    this.tournaments().filter((t) => t.status === 'IN_PROGRESS' || (t.liveMatchCount ?? 0) > 0),
  );
  protected readonly regOpenTournaments = computed(() =>
    this.tournaments().filter((t) => t.registrationOpen || t.status === 'REGISTRATION_OPEN'),
  );
  protected readonly upcomingTournaments = computed(() =>
    this.tournaments().filter(
      (t) =>
        t.status !== 'IN_PROGRESS' &&
        (t.liveMatchCount ?? 0) === 0 &&
        !t.registrationOpen &&
        t.status !== 'REGISTRATION_OPEN' &&
        t.status !== 'COMPLETED',
    ),
  );
  protected readonly completedTournaments = computed(() =>
    this.tournaments().filter((t) => t.status === 'COMPLETED'),
  );

  protected readonly visibleTournaments = computed(() => {
    switch (this.activeFilter()) {
      case 'LIVE':
        return this.liveTournaments();
      case 'REG_OPEN':
        return this.regOpenTournaments();
      case 'UPCOMING':
        return this.upcomingTournaments();
      case 'COMPLETED':
        return this.completedTournaments();
      default:
        return this.tournaments().slice(0, 9);
    }
  });

  protected readonly howItWorks = [
    { step: '01', title: 'Guided Setup Wizard', desc: 'Pick competition level & type — MatchArena auto-configures badminton categories, rules & forms.' },
    { step: '02', title: 'Public Registration & QR', desc: 'Share your public tournament link & QR code. Players register and check in from mobile in seconds.' },
    { step: '03', title: 'Auto-Draws & Scheduling', desc: 'Generate knockout, round-robin, or group draws, refine via drag-and-drop, and auto-schedule courts.' },
    { step: '04', title: 'Live Scoring & Certificates', desc: 'Score BWF rally matches live with celebration overlays and issue verifiable QR PDF certificates.' },
  ];

  protected readonly capabilities = [
    { icon: '🧭', title: 'Intelligent Registration Forms', desc: 'Auto-generated templates for Corporate, School, University & Open badminton championships.', tone: 'bg-blue-50 text-[#2563EB]' },
    { icon: '🔀', title: 'Automated + Manual Draws', desc: 'BWF mirrored brackets, BYE placement, seeding separation & controlled revision history.', tone: 'bg-teal-50 text-[#0F766E]' },
    { icon: '🏟', title: 'Conflict-Free Scheduling', desc: 'Multi-court timeline scheduler preventing overlapping categories and player rest violations.', tone: 'bg-indigo-50 text-[#4F46E5]' },
    { icon: '📡', title: 'Authoritative Live Scoring', desc: 'Real-time STOMP + public SSE scoreboard for umpires, spectators, and venue TV screens.', tone: 'bg-red-50 text-[#DC2626]' },
    { icon: '📱', title: 'QR Check-In & Verification', desc: 'Tokenized public QR check-in preventing unauthorized check-ins with live dashboard attendance.', tone: 'bg-amber-50 text-[#D97706]' },
    { icon: '📜', title: 'Branded PDF Certificates', desc: 'Winner, Runner-Up, and Participation templates with org logos, player photos & QR verify codes.', tone: 'bg-emerald-50 text-[#16A34A]' },
  ];

  ngOnInit(): void {
    this.seo.update({
      title: 'MatchArena — Badminton Tournament Management Platform',
      description:
        'Create, manage and experience badminton tournaments effortlessly with intelligent registration, automated draws, smart scheduling and real-time scoring.',
      path: '/',
    });
    if (isPlatformBrowser(this.platformId)) {
      this.loadPublicTournaments();
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReduced) {
        this.cycleTimer = setInterval(() => {
          if (this.tabPaused()) return;
          const keys = this.previewTabs.map((t) => t.key);
          const idx = keys.indexOf(this.previewTab());
          this.previewTab.set(keys[(idx + 1) % keys.length]);
        }, 5000);
      }
    }
  }

  ngOnDestroy(): void {
    if (this.cycleTimer) clearInterval(this.cycleTimer);
  }

  protected selectPreviewTab(key: PreviewTabKey): void {
    this.tabPaused.set(true);
    this.previewTab.set(key);
  }

  protected loadPublicTournaments(): void {
    this.loadingTournaments.set(true);
    this.publicApi
      .listTournaments({
        q: this.searchQ.trim() || undefined,
        city: this.filterCity.trim() || undefined,
        level: this.filterLevel || undefined,
        freeOnly: this.freeOnly,
      })
      .subscribe({
        next: (list) => {
          this.tournaments.set(list);
          this.loadingTournaments.set(false);
        },
        error: () => {
          this.loadingTournaments.set(false);
        },
      });
  }

  protected resetFilters(): void {
    this.searchQ = '';
    this.filterCity = '';
    this.filterLevel = '';
    this.freeOnly = false;
    this.activeFilter.set('ALL');
    this.loadPublicTournaments();
  }
}
