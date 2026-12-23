import { isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PublicPortalApiService, PublicTournamentSummaryDto } from '../../core/public/public-portal.service';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';
import { MaAmbientCanvasComponent } from '../../shared/ui/ma-ambient-canvas.component';
import { MaPublicTournamentCardComponent } from '../../shared/ui/ma-public-tournament-card.component';

type DiscoveryTab = 'ALL' | 'LIVE' | 'REGISTRATION_OPEN' | 'UPCOMING' | 'COMPLETED';

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    MarketingLayoutComponent,
    MaAmbientCanvasComponent,
    MaPublicTournamentCardComponent,
  ],
  template: `
    <app-marketing-layout>
      <!-- 1. HERO SECTION (Matches Reference Left Hero) -->
      <section class="relative overflow-hidden bg-gradient-to-br from-[#061326] via-[#0A2141] to-[#0D335E] text-white pt-10 pb-24 sm:pt-14 sm:pb-28">
        <!-- Stadium Floodlights & Ambient Sports Motion -->
        <app-ma-ambient-canvas variant="dark" [opacity]="0.32" />
        <div
          aria-hidden="true"
          class="pointer-events-none absolute -top-28 right-[8%] h-96 w-96 rounded-full bg-[#38BDF8]/20 blur-[100px]"
        ></div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute -bottom-24 left-[18%] h-80 w-80 rounded-full bg-[#14B8A6]/18 blur-[90px]"
        ></div>

        <div class="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div class="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <!-- Left Hero Copy -->
            <div class="lg:col-span-6 space-y-6 ma-fade-up">
              <div class="inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/30 bg-white/8 px-3.5 py-1.5 text-xs font-semibold text-slate-100 backdrop-blur-sm">
                <span class="text-sm" aria-hidden="true">🏸</span>
                <span>Badminton Tournament Management Platform</span>
              </div>

              <h1 class="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[52px] lg:leading-[1.08]">
                Every Tournament.<br />
                <span class="text-[#22E3D1]">One Powerful Platform.</span>
              </h1>

              <p class="max-w-xl text-base leading-relaxed text-slate-200/90 sm:text-[17px]">
                Create, manage and experience badminton tournaments effortlessly with intelligent registration, automated draws, smart scheduling and real-time scoring.
              </p>

              <!-- Primary & Secondary Pill CTAs -->
              <div class="flex flex-wrap items-center gap-3.5 pt-1">
                <a
                  routerLink="/auth/register"
                  class="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#19D4C4] to-[#0FA69A] px-6 py-3.5 text-sm font-bold text-[#051B24] shadow-[0_12px_28px_-6px_rgba(20,184,166,0.5)] transition-all hover:brightness-105 hover:-translate-y-0.5"
                >
                  <span>Get Started Free</span>
                  <span aria-hidden="true">→</span>
                </a>
                <a
                  routerLink="/tournaments"
                  class="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/8 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/15 hover:border-white/50"
                >
                  Explore Tournaments
                </a>
              </div>

              <!-- Audience Checkmarks -->
              <div class="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-slate-200">
                <span class="inline-flex items-center gap-1.5">
                  <span class="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-bold text-white" aria-hidden="true">✓</span>
                  For Clubs
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-bold text-white" aria-hidden="true">✓</span>
                  For Schools
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-bold text-white" aria-hidden="true">✓</span>
                  For Colleges
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-bold text-white" aria-hidden="true">✓</span>
                  For Corporates
                </span>
              </div>
            </div>

            <!-- Right Hero Dynamic Badminton Stadium Artwork -->
            <div class="lg:col-span-6">
              <div class="relative mx-auto max-w-xl rounded-3xl border border-white/15 bg-gradient-to-br from-[#0A2549]/85 via-[#091D39]/90 to-[#06293E]/90 p-4 sm:p-5 shadow-[0_30px_70px_-20px_rgba(3,12,28,0.85)]">
                <!-- Glowing floodlight SVG illustration: Athlete silhouette + Racket Smash + Feathered Shuttlecock + Stadium Court -->
                <div class="relative overflow-hidden rounded-2xl bg-[#071830] aspect-[16/10]">
                  <svg viewBox="0 0 640 400" class="h-full w-full" aria-label="Badminton championship stadium illustration">
                    <defs>
                      <radialGradient id="hero-floodlight" cx="76%" cy="22%" r="65%">
                        <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.55" />
                        <stop offset="45%" stop-color="#14B8A6" stop-opacity="0.22" />
                        <stop offset="100%" stop-color="#071830" stop-opacity="0" />
                      </radialGradient>
                      <linearGradient id="court-floor" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="#0E4A5C" stop-opacity="0.65" />
                        <stop offset="100%" stop-color="#062238" stop-opacity="0.95" />
                      </linearGradient>
                      <linearGradient id="speed-ribbon" x1="0" y1="1" x2="1" y2="0">
                        <stop offset="0%" stop-color="#2563EB" stop-opacity="0.1" />
                        <stop offset="50%" stop-color="#14B8A6" stop-opacity="0.7" />
                        <stop offset="100%" stop-color="#22E3D1" stop-opacity="0.95" />
                      </linearGradient>
                    </defs>

                    <!-- Backdrop -->
                    <rect width="640" height="400" fill="#071830" />
                    <rect width="640" height="400" fill="url(#hero-floodlight)" />

                    <!-- Distant Stadium Floodlight Beams -->
                    <polygon points="480,0 640,0 410,360 220,360" fill="#38BDF8" opacity="0.06" />
                    <polygon points="560,0 640,40 520,360 360,360" fill="#14B8A6" opacity="0.07" />
                    <circle cx="520" cy="42" r="26" fill="#E0F2FE" opacity="0.18" />
                    <circle cx="520" cy="42" r="7" fill="#FFFFFF" opacity="0.85" />
                    <circle cx="576" cy="54" r="18" fill="#BAE6FD" opacity="0.16" />
                    <circle cx="576" cy="54" r="5" fill="#FFFFFF" opacity="0.75" />

                    <!-- Perspective Badminton Court -->
                    <polygon points="40,385 180,265 620,265 570,385" fill="url(#court-floor)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" />
                    <line x1="250" y1="265" x2="160" y2="385" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" />
                    <line x1="480" y1="265" x2="430" y2="385" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" />
                    <line x1="115" y1="322" x2="594" y2="322" stroke="rgba(255,255,255,0.38)" stroke-width="1.6" stroke-dasharray="6 4" />

                    <!-- Dynamic Neon Motion Arcs -->
                    <path d="M60 320 C190 290, 320 205, 515 112" fill="none" stroke="url(#speed-ribbon)" stroke-width="5" stroke-linecap="round" opacity="0.85" />
                    <path d="M100 348 C240 310, 370 232, 540 132" fill="none" stroke="#38BDF8" stroke-width="2" stroke-linecap="round" opacity="0.55" />

                    <!-- Stylized Badminton Smash Athlete Silhouette + Racket -->
                    <g transform="translate(215 62)">
                      <!-- Torso & Jersey -->
                      <path d="M118 118 C132 106, 165 112, 182 135 L208 228 L138 232 L110 165 Z" fill="#1E40AF" stroke="#60A5FA" stroke-width="1.5" />
                      <!-- MatchArena chest mark -->
                      <path d="M148 148 l6 -10 l6 7 l6 -7 l6 10" fill="none" stroke="#22E3D1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                      <!-- Head -->
                      <circle cx="144" cy="76" r="24" fill="#0F172A" stroke="#38BDF8" stroke-width="2" />
                      <!-- Extended Smash Arm -->
                      <path d="M122 126 L68 96 L46 72" fill="none" stroke="#38BDF8" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" />
                      <path d="M174 138 L228 164 L268 158" fill="none" stroke="#1D4ED8" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
                      <!-- Badminton Racket held forward -->
                      <g transform="translate(-14 -8) rotate(-26 60 72)">
                        <line x1="60" y1="78" x2="26" y2="128" stroke="#E2E8F0" stroke-width="4" stroke-linecap="round" />
                        <ellipse cx="76" cy="48" rx="34" ry="44" fill="rgba(56,189,248,0.12)" stroke="#38BDF8" stroke-width="3" />
                        <line x1="52" y1="48" x2="100" y2="48" stroke="rgba(226,232,240,0.45)" stroke-width="1" />
                        <line x1="54" y1="30" x2="98" y2="30" stroke="rgba(226,232,240,0.45)" stroke-width="1" />
                        <line x1="54" y1="66" x2="98" y2="66" stroke="rgba(226,232,240,0.45)" stroke-width="1" />
                        <line x1="76" y1="8" x2="76" y2="88" stroke="rgba(226,232,240,0.45)" stroke-width="1" />
                        <line x1="62" y1="14" x2="62" y2="82" stroke="rgba(226,232,240,0.45)" stroke-width="1" />
                        <line x1="90" y1="14" x2="90" y2="82" stroke="rgba(226,232,240,0.45)" stroke-width="1" />
                      </g>
                    </g>

                    <!-- Feathered Shuttlecock soaring in top-right -->
                    <g transform="translate(505 64) rotate(-24)" class="ma-float-slow">
                      <polygon points="18,4 54,18 44,44 6,28" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.2" />
                      <line x1="16" y1="12" x2="48" y2="24" stroke="#CBD5E1" stroke-width="1" />
                      <line x1="12" y1="20" x2="44" y2="34" stroke="#CBD5E1" stroke-width="1" />
                      <circle cx="9" cy="15" r="10" fill="#FFFFFF" stroke="#14B8A6" stroke-width="2" />
                      <path d="M5 10 A8 8 0 0 1 13 20" fill="none" stroke="#14B8A6" stroke-width="2" />
                    </g>
                  </svg>

                  <!-- Crisp floating micro court tag -->
                  <div class="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-[#071529]/85 backdrop-blur-md border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-white">
                    <span class="h-2 w-2 rounded-full bg-[#22E3D1] animate-pulse"></span>
                    Real-Time BWF Scoring &amp; Automated Brackets
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. FLOATING DARK-NAVY 6-FEATURE GLASS BAR (Overlaps Hero Bottom) -->
      <section class="relative z-20 -mt-12 px-4 sm:px-6 lg:px-8" aria-label="Core platform capabilities">
        <div class="mx-auto max-w-6xl rounded-2xl border border-white/15 bg-[#0C2140]/95 px-4 py-5 text-white shadow-[0_24px_56px_-16px_rgba(6,19,38,0.55)] backdrop-blur-md sm:px-6">
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6 lg:gap-0 lg:divide-x lg:divide-white/12">
            @for (item of heroPillars; track item.title) {
              <div class="flex flex-col items-center justify-center gap-2 px-3 py-1 text-center">
                <span class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/8 text-[#22E3D1]">
                  @switch (item.icon) {
                    @case ('users') {
                      <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    }
                    @case ('bracket') {
                      <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h5v4H4zM4 14h5v4H4zM9 8h4v8H9m4-4h7" />
                        <circle cx="20" cy="12" r="2" />
                      </svg>
                    }
                    @case ('live') {
                      <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <circle cx="12" cy="12" r="2" fill="currentColor" />
                        <path stroke-linecap="round" d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.83a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14" />
                      </svg>
                    }
                    @case ('trophy') {
                      <svg class="h-5 w-5 text-[#FBBF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8m-4-4v4m-5-9h10a2 2 0 0 0 2-2V4H5v6a2 2 0 0 0 2 2Z" />
                        <path stroke-linecap="round" d="M5 6H3v2a3 3 0 0 0 2 2.83M19 6h2v2a3 3 0 0 1-2 2.83" />
                      </svg>
                    }
                    @case ('analytics') {
                      <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 20V10m6 10V4m6 16v-7m6 7V8" />
                      </svg>
                    }
                    @default {
                      <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3 4 7v6c0 4.9 3.4 9.4 8 10 4.6-.6 8-5.1 8-10V7l-8-4Z" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4" />
                      </svg>
                    }
                  }
                </span>
                <span class="text-xs font-semibold leading-tight text-slate-100">{{ item.title }}</span>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- 3. LIVE & UPCOMING TOURNAMENT DISCOVERY (Matches Reference Center Section) -->
      <section id="live-tournaments" class="bg-[#F3F7FC] py-14 sm:py-16">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-7">
          <!-- Centered Header matching Reference -->
          <div class="text-center max-w-2xl mx-auto space-y-2">
            <p class="text-[11px] font-bold uppercase tracking-[0.2em] text-[#2563EB]">LIVE TOURNAMENTS</p>
            <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14243A]">
              Ongoing &amp; Upcoming Badminton Tournaments
            </h2>
            <p class="text-sm text-slate-600">
              Discover and participate in open badminton tournaments from clubs, schools, colleges and organizations.
            </p>
          </div>

          <!-- Centered White Segmented Filter Pills -->
          <div class="flex flex-col items-center gap-4">
            <div class="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-slate-200 bg-white p-1.5 shadow-sm">
              <button
                type="button"
                (click)="activeTab.set('LIVE')"
                [class]="tabPillClass('LIVE')"
                class="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all"
              >
                <span class="h-2 w-2 rounded-full" [class]="activeTab() === 'LIVE' ? 'bg-red-400 animate-pulse' : 'bg-red-500'"></span>
                Live Now ({{ tabCount('LIVE') }})
              </button>
              <button
                type="button"
                (click)="activeTab.set('REGISTRATION_OPEN')"
                [class]="tabPillClass('REGISTRATION_OPEN')"
                class="rounded-full px-4 py-2 text-xs font-bold transition-all"
              >
                Registration Open ({{ tabCount('REGISTRATION_OPEN') }})
              </button>
              <button
                type="button"
                (click)="activeTab.set('UPCOMING')"
                [class]="tabPillClass('UPCOMING')"
                class="rounded-full px-4 py-2 text-xs font-bold transition-all"
              >
                Upcoming ({{ tabCount('UPCOMING') }})
              </button>
              <button
                type="button"
                (click)="activeTab.set('COMPLETED')"
                [class]="tabPillClass('COMPLETED')"
                class="rounded-full px-4 py-2 text-xs font-bold transition-all"
              >
                Completed ({{ tabCount('COMPLETED') }})
              </button>
              <button
                type="button"
                (click)="activeTab.set('ALL')"
                [class]="tabPillClass('ALL')"
                class="rounded-full px-3.5 py-2 text-xs font-semibold transition-all"
              >
                All ({{ tournaments().length }})
              </button>
            </div>

            <!-- Compact Search & Location Bar -->
            <form
              (submit)="$event.preventDefault(); loadTournaments()"
              class="flex w-full max-w-2xl flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
            >
              <input
                id="lp-search"
                type="search"
                [ngModel]="searchQuery()"
                (ngModelChange)="searchQuery.set($event)"
                name="q"
                placeholder="Search tournament or organization..."
                aria-label="Search tournaments"
                class="flex-1 rounded-xl border border-transparent bg-slate-50 px-3.5 py-2 text-xs text-[#172033] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                [ngModel]="cityFilter()"
                (ngModelChange)="cityFilter.set($event)"
                name="city"
                placeholder="City"
                aria-label="Filter by city"
                class="sm:w-36 rounded-xl border border-transparent bg-slate-50 px-3.5 py-2 text-xs text-[#172033] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                class="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] transition-colors"
              >
                Filter
              </button>
              @if (searchQuery() || cityFilter()) {
                <button
                  type="button"
                  (click)="resetFilters()"
                  class="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Clear
                </button>
              }
            </form>
          </div>

          <!-- Tournament Grid -->
          @if (loading()) {
            <div class="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              @for (n of [1, 2, 3]; track n) {
                <div class="rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse">
                  <div class="h-32 bg-slate-200"></div>
                  <div class="p-5 space-y-3">
                    <div class="h-5 w-3/4 rounded bg-slate-200"></div>
                    <div class="h-3 w-1/2 rounded bg-slate-100"></div>
                    <div class="h-3 w-2/3 rounded bg-slate-100"></div>
                    <div class="h-9 rounded-xl bg-slate-100 mt-4"></div>
                  </div>
                </div>
              }
            </div>
          } @else if (loadError()) {
            <div class="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
              <p class="text-sm font-bold text-[#14243A]">Unable to load live tournaments</p>
              <p class="mt-1 text-xs text-slate-500">{{ loadError() }}</p>
              <button type="button" (click)="loadTournaments()" class="mt-4 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white">
                Retry
              </button>
            </div>
          } @else if (visibleTournaments().length === 0) {
            <div class="mx-auto max-w-xl rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p class="text-base font-bold text-[#14243A]">No tournaments match this view right now</p>
              <p class="mt-1 text-xs text-slate-500">
                Try switching tabs above or create the next badminton event with your club or academy.
              </p>
              <div class="mt-4 flex flex-wrap justify-center gap-3">
                @if (activeTab() !== 'ALL' && tournaments().length > 0) {
                  <button
                    type="button"
                    (click)="activeTab.set('ALL')"
                    class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#172033] hover:bg-slate-50"
                  >
                    Show All {{ tournaments().length }} Public Events
                  </button>
                }
                <a
                  routerLink="/auth/register"
                  class="rounded-full bg-[#2563EB] px-5 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8]"
                >
                  Create Tournament →
                </a>
              </div>
            </div>
          } @else {
            <div class="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              @for (t of visibleTournaments().slice(0, 6); track t.slug) {
                <app-ma-public-tournament-card [tournament]="t" />
              }
            </div>
          }

          <!-- View All Tournaments Pill -->
          <div class="text-center pt-2">
            <a
              routerLink="/tournaments"
              class="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-2.5 text-xs font-bold text-[#14243A] shadow-sm transition-all hover:bg-slate-50 hover:border-slate-400"
            >
              <span>View All Tournaments</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </section>

      <!-- 4. HOW MATCHARENA WORKS (5-Step Connected Flow matching Reference Bottom) -->
      <section id="how-it-works" class="bg-white border-y border-slate-200/80 py-14 sm:py-16">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div class="text-center max-w-2xl mx-auto space-y-2 mb-12">
            <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14243A]">
              How MatchArena Works
            </h2>
            <p class="text-sm text-slate-600">
              Create your tournament and go live in just a few easy steps.
            </p>
          </div>

          <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5 items-start">
            @for (step of howItWorksSteps; track step.title; let last = $last) {
              <div class="relative flex flex-col items-center text-center px-2">
                <!-- Connector arrow on large screens -->
                @if (!last) {
                  <div
                    aria-hidden="true"
                    class="hidden lg:flex items-center justify-center absolute top-6 -right-4 w-8 text-slate-300"
                  >
                    <svg class="h-4 w-8" viewBox="0 0 36 16" fill="none" stroke="currentColor" stroke-width="1.6">
                      <line x1="2" y1="8" x2="30" y2="8" stroke-dasharray="3 3" />
                      <path stroke-linecap="round" stroke-linejoin="round" d="m26 4 5 4-5 4" />
                    </svg>
                  </div>
                }

                <div class="relative flex h-14 w-14 items-center justify-center rounded-2xl border shadow-sm" [class]="step.badgeBg">
                  <span class="text-lg font-extrabold" [class]="step.iconColor">{{ step.num }}</span>
                </div>
                <h3 class="mt-4 text-sm font-bold text-[#14243A]">{{ step.title }}</h3>
                <p class="mt-1 text-xs text-slate-500 max-w-[180px]">{{ step.subtitle }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- 5. PLATFORM CAPABILITIES -->
      <section class="bg-[#F5F7FA] py-14 sm:py-16">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div class="text-center max-w-2xl mx-auto space-y-2 mb-10">
            <p class="text-[11px] font-bold uppercase tracking-[0.2em] text-[#2563EB]">CAPABILITIES</p>
            <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14243A]">
              Built for Modern Badminton Operations
            </h2>
            <p class="text-sm text-slate-600">
              Everything clubs, associations, schools, colleges, and corporate sports committees need on court and online.
            </p>
          </div>

          <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            @for (feat of platformFeatures; track feat.title) {
              <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
                <div class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#2563EB] font-bold text-base">
                  {{ feat.icon }}
                </div>
                <h3 class="mt-3.5 text-sm font-bold text-[#14243A]">{{ feat.title }}</h3>
                <p class="mt-1.5 text-xs leading-relaxed text-slate-600">{{ feat.desc }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- 6. FINAL CONVERSION CTA -->
      <section class="bg-[#F5F7FA] pb-16 px-4 sm:px-6 lg:px-8">
        <div class="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-br from-[#071529] via-[#0B2547] to-[#0E3A5E] px-6 py-12 text-center text-white shadow-xl sm:px-12">
          <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Ready to Organize Your Next Tournament?
          </h2>
          <p class="mx-auto mt-3 max-w-xl text-sm text-slate-200/90">
            Bring your tournament operations, players, courts, and live matches together with MatchArena.
          </p>
          <div class="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <a
              routerLink="/auth/register"
              class="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#19D4C4] to-[#0FA69A] px-6 py-3 text-sm font-bold text-[#051B24] shadow-lg transition-all hover:brightness-105"
            >
              <span>Create Your Tournament</span>
              <span aria-hidden="true">→</span>
            </a>
            <a
              routerLink="/tournaments"
              class="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/8 px-6 py-3 text-sm font-semibold text-white hover:bg-white/15"
            >
              Explore Live Tournaments
            </a>
          </div>
        </div>
      </section>
    </app-marketing-layout>
  `,
})
export class LandingPage implements OnInit {
  private readonly publicApi = inject(PublicPortalApiService);
  private readonly seo = inject(SeoService);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly tournaments = signal<PublicTournamentSummaryDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly activeTab = signal<DiscoveryTab>('ALL');

  protected readonly searchQuery = signal('');
  protected readonly cityFilter = signal('');

  protected readonly heroPillars = [
    { icon: 'users', title: 'Online Registration' },
    { icon: 'bracket', title: 'Automatic Draws & Fixtures' },
    { icon: 'live', title: 'Live Scoring & Results' },
    { icon: 'trophy', title: 'Certificates & Awards' },
    { icon: 'analytics', title: 'Reports & Analytics' },
    { icon: 'shield', title: 'Cloud Based & Secure' },
  ];

  protected readonly howItWorksSteps = [
    {
      num: '01',
      title: 'Create Account',
      subtitle: 'Register your organization',
      badgeBg: 'bg-[#EEF5FF] border-blue-200',
      iconColor: 'text-[#2563EB]',
    },
    {
      num: '02',
      title: 'Set Up Tournament',
      subtitle: 'Add event details & categories',
      badgeBg: 'bg-[#F3E8FF] border-purple-200',
      iconColor: 'text-[#7C3AED]',
    },
    {
      num: '03',
      title: 'Open Registration',
      subtitle: 'Share link or QR code',
      badgeBg: 'bg-[#ECFEFF] border-teal-200',
      iconColor: 'text-[#0D9488]',
    },
    {
      num: '04',
      title: 'Run & Manage',
      subtitle: 'Draws, schedule & live scoring',
      badgeBg: 'bg-[#EFF6FF] border-indigo-200',
      iconColor: 'text-[#4F46E5]',
    },
    {
      num: '05',
      title: 'Publish Results',
      subtitle: 'Certificates, reports & more',
      badgeBg: 'bg-[#F0FDFA] border-emerald-200',
      iconColor: 'text-[#059669]',
    },
  ];

  protected readonly platformFeatures = [
    { icon: '📝', title: 'Smart Player Registration', desc: 'Auto-tailored forms by competition level plus QR links and mobile check-in.' },
    { icon: '🏆', title: 'Automatic Draw Generation', desc: 'Balanced knockouts, round-robin groups, byes, and drag-and-drop bracket controls.' },
    { icon: '📅', title: 'Intelligent Scheduling', desc: 'Conflict-free court time slots with instant player rest-window checks.' },
    { icon: '🏟', title: 'Court Management', desc: 'Assign umpires, assign courts, and track ongoing matches in one screen.' },
    { icon: '⚡', title: 'Live Badminton Scoring', desc: 'Interactive court tracker with BWF scoring rules, undo, and real-time public boards.' },
    { icon: '📊', title: 'Results and Standings', desc: 'Instant winner progression, group tables, and final podium standings.' },
    { icon: '🎖', title: 'Digital Certificates', desc: 'Winner, Runner-up, and Participation templates with QR verification and ZIP export.' },
    { icon: '📈', title: 'Tournament Analytics', desc: 'Live attendance rate, match pace, category turnout, and registration exports.' },
  ];

  protected readonly visibleTournaments = computed(() => {
    const tab = this.activeTab();
    const q = this.searchQuery().trim().toLowerCase();
    const city = this.cityFilter().trim().toLowerCase();
    return this.tournaments().filter((t) => {
      if (tab !== 'ALL' && this.classifyTab(t) !== tab) return false;
      if (q && !(`${t.name} ${t.organizationName} ${t.city ?? ''}`.toLowerCase().includes(q))) return false;
      if (city && !(t.city ?? '').toLowerCase().includes(city)) return false;
      return true;
    });
  });

  ngOnInit(): void {
    this.seo.update({
      title: 'MatchArena — Badminton Tournament Management SaaS',
      description:
        'Create, manage and experience badminton tournaments effortlessly with intelligent registration, automated draws, smart scheduling and real-time scoring.',
      path: '/',
    });
    if (isPlatformBrowser(this.platformId)) {
      this.loadTournaments();
    } else {
      this.loading.set(false);
    }
  }

  loadTournaments(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.publicApi
      .listTournaments({
        q: this.searchQuery().trim() || undefined,
        city: this.cityFilter().trim() || undefined,
      })
      .subscribe({
        next: (rows) => {
          this.tournaments.set(rows);
          this.loading.set(false);
        },
        error: () => {
          this.loadError.set('Please verify your connection and try again.');
          this.loading.set(false);
        },
      });
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.cityFilter.set('');
    this.activeTab.set('ALL');
    this.loadTournaments();
  }

  protected tabCount(tab: Exclude<DiscoveryTab, 'ALL'>): number {
    return this.tournaments().filter((t) => this.classifyTab(t) === tab).length;
  }

  protected tabPillClass(tab: DiscoveryTab): string {
    return this.activeTab() === tab
      ? 'bg-[#2563EB] text-white shadow-sm'
      : 'text-slate-600 hover:bg-slate-100 hover:text-[#14243A]';
  }

  private classifyTab(t: PublicTournamentSummaryDto): Exclude<DiscoveryTab, 'ALL'> {
    if (t.status === 'IN_PROGRESS' || (t.liveMatchCount ?? 0) > 0) return 'LIVE';
    if (t.status === 'REGISTRATION_OPEN' || t.registrationOpen) return 'REGISTRATION_OPEN';
    if (t.status === 'COMPLETED') return 'COMPLETED';
    return 'UPCOMING';
  }
}
