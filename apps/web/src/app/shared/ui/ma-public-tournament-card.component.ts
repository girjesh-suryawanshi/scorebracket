import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicTournamentSummaryDto } from '../../core/public/public-portal.service';

@Component({
  selector: 'app-ma-public-tournament-card',
  standalone: true,
  imports: [RouterLink],
  template: `
    @let t = tournament();
    <article
      class="group rounded-2xl bg-white border border-slate-200/80 shadow-[0_10px_28px_-12px_rgba(15,30,51,0.12)] hover:shadow-[0_20px_44px_-14px_rgba(15,30,51,0.18)] hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col h-full"
    >
      <!-- Top Visual Stadium Header -->
      <div class="relative h-32 w-full overflow-hidden" [class]="headerGradient()">
        <img
          [src]="bannerImage()"
          [alt]="t.name + ' badminton tournament banner'"
          width="960"
          height="360"
          loading="lazy"
          class="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />

        <!-- Subtle left & bottom contrast gradient for pill/readability -->
        <div class="absolute inset-0 bg-gradient-to-r from-[#061428]/55 via-transparent to-transparent"></div>
        <div class="absolute inset-0 bg-gradient-to-t from-[#061428]/65 via-transparent to-transparent"></div>

        <!-- Top-left Status Badge -->
        <div class="relative z-10 flex items-start justify-between p-3.5">
          <span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide shadow-sm" [class]="badgeClasses()">
            @if (effectiveStatus() === 'LIVE') {
              <span class="h-2 w-2 rounded-full bg-white animate-pulse"></span>
              LIVE
            } @else {
              {{ badgeLabel() }}
            }
          </span>

          @if ((t.liveMatchCount ?? 0) > 0) {
            <span class="rounded-full bg-[#061428]/75 backdrop-blur-sm border border-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-teal-200">
              {{ t.liveMatchCount }} Court{{ t.liveMatchCount === 1 ? '' : 's' }} Live
            </span>
          }
        </div>
      </div>

      <!-- Card Body -->
      <div class="p-5 flex-1 flex flex-col justify-between">
        <div>
          <h3 class="text-[17px] font-bold text-[#14243A] leading-snug line-clamp-2 group-hover:text-[#2563EB] transition-colors">
            {{ t.name }}
          </h3>

          <div class="mt-3 space-y-1.5 text-xs text-slate-600">
            <p class="flex items-center gap-2 truncate">
              <svg class="h-3.5 w-3.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4" />
              </svg>
              <span class="truncate font-medium text-slate-700">{{ t.organizationName }}</span>
            </p>
            <p class="flex items-center gap-2 truncate">
              <svg class="h-3.5 w-3.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" />
                <circle cx="12" cy="11" r="2" />
              </svg>
              <span class="truncate">{{ locationLabel() }}</span>
            </p>
            <p class="flex items-center gap-2 truncate">
              <svg class="h-3.5 w-3.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path stroke-linecap="round" d="M16 3v4M8 3v4M3 10h18" />
              </svg>
              <span>{{ dateRangeLabel() }}</span>
            </p>
          </div>
        </div>

        <div class="mt-4 space-y-3.5">
          <!-- Soft-Blue Participant & Category Strip -->
          <div class="rounded-xl bg-[#EEF5FF] border border-blue-100/90 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#1E3A5F]">
            <span class="inline-flex items-center gap-1.5 truncate">
              <svg class="h-3.5 w-3.5 text-[#2563EB] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span class="truncate">{{ participantSummary() }}</span>
            </span>
            <span class="h-3.5 w-px bg-blue-200 shrink-0"></span>
            <span class="inline-flex items-center gap-1.5 truncate">
              <svg class="h-3.5 w-3.5 text-[#14B8A6] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8m-4-4v4m-5-9h10a2 2 0 0 0 2-2V5H5v5a2 2 0 0 0 2 2Z" />
              </svg>
              <span class="truncate">{{ categorySummary() }}</span>
            </span>
          </div>

          <!-- Dual Action Buttons -->
          <div class="grid grid-cols-2 gap-2.5">
            <a
              [routerLink]="['/tournaments', t.slug]"
              class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#172033] transition-colors hover:bg-slate-50 hover:border-slate-300"
            >
              View Details
            </a>

            @if (effectiveStatus() === 'LIVE') {
              <a
                [routerLink]="['/tournaments', t.slug]"
                class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EF4444] px-3 py-2.5 text-xs font-bold text-white shadow-sm shadow-red-500/25 transition-all hover:bg-[#DC2626]"
              >
                <span>Live Scoring</span>
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                  <circle cx="12" cy="12" r="2" fill="currentColor" />
                  <path stroke-linecap="round" d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49" />
                </svg>
              </a>
            } @else if (effectiveStatus() === 'REGISTRATION_OPEN') {
              <a
                [routerLink]="['/tournaments', t.slug]"
                class="inline-flex items-center justify-center gap-1 rounded-xl bg-[#16A34A] px-3 py-2.5 text-xs font-bold text-white shadow-sm shadow-emerald-600/25 transition-all hover:bg-[#15803D]"
              >
                <span>Register Now</span>
                <span aria-hidden="true">→</span>
              </a>
            } @else if (effectiveStatus() === 'COMPLETED') {
              <a
                [routerLink]="['/tournaments', t.slug]"
                class="inline-flex items-center justify-center gap-1 rounded-xl bg-[#14243A] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#0D1A2B]"
              >
                <span>View Results</span>
                <span aria-hidden="true">→</span>
              </a>
            } @else {
              <a
                [routerLink]="['/tournaments', t.slug]"
                class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2.5 text-xs font-bold text-white shadow-sm shadow-blue-600/25 transition-all hover:bg-[#1D4ED8]"
              >
                <span>View Schedule</span>
              </a>
            }
          </div>
        </div>
      </div>
    </article>
  `,
})
export class MaPublicTournamentCardComponent {
  readonly tournament = input.required<PublicTournamentSummaryDto>();

  protected readonly effectiveStatus = computed(() => {
    const t = this.tournament();
    if (t.status === 'IN_PROGRESS' || (t.liveMatchCount ?? 0) > 0) return 'LIVE';
    if (t.status === 'REGISTRATION_OPEN' || t.registrationOpen) return 'REGISTRATION_OPEN';
    if (t.status === 'COMPLETED') return 'COMPLETED';
    return 'UPCOMING';
  });

  protected readonly bannerImage = computed(() => {
    switch (this.effectiveStatus()) {
      case 'LIVE':
        return '/images/card-live.webp';
      case 'REGISTRATION_OPEN':
        return '/images/card-registration.webp';
      case 'COMPLETED':
        return '/images/card-completed.webp';
      default:
        return '/images/card-upcoming.webp';
    }
  });

  protected readonly headerGradient = computed(() => {
    switch (this.effectiveStatus()) {
      case 'LIVE':
        return 'bg-gradient-to-br from-[#071B36] via-[#0B2A52] to-[#0D4A5E]';
      case 'REGISTRATION_OPEN':
        return 'bg-gradient-to-br from-[#062229] via-[#0B3942] to-[#0F5447]';
      case 'COMPLETED':
        return 'bg-gradient-to-br from-[#121C32] via-[#1C2C4E] to-[#283B66]';
      default:
        return 'bg-gradient-to-br from-[#07162B] via-[#0F2A4D] to-[#163C6B]';
    }
  });

  protected readonly badgeClasses = computed(() => {
    switch (this.effectiveStatus()) {
      case 'LIVE':
        return 'bg-[#EF4444] text-white';
      case 'REGISTRATION_OPEN':
        return 'bg-[#16A34A] text-white';
      case 'COMPLETED':
        return 'bg-[#0F1E33]/90 text-slate-100 border border-white/15';
      default:
        return 'bg-[#2563EB] text-white';
    }
  });

  protected readonly badgeLabel = computed(() => {
    switch (this.effectiveStatus()) {
      case 'LIVE':
        return 'LIVE';
      case 'REGISTRATION_OPEN':
        return 'Registration Open';
      case 'COMPLETED':
        return 'Completed';
      default:
        return 'Upcoming';
    }
  });

  protected readonly locationLabel = computed(() => {
    const t = this.tournament();
    return [t.venueName, t.city].filter(Boolean).join(', ') || 'Location TBA';
  });

  protected readonly dateRangeLabel = computed(() => {
    const t = this.tournament();
    if (!t.startDate) return 'Schedule TBA';
    const start = this.formatDate(t.startDate);
    if (!t.endDate || t.endDate === t.startDate) return start;
    return `${start} – ${this.formatDate(t.endDate)}`;
  });

  protected readonly participantSummary = computed(() => {
    const t = this.tournament();
    if (t.showParticipantCount === false) return 'Verified Entries';
    const count = t.registeredCount ?? 0;
    return `${count} ${count === 1 ? 'Player' : 'Players'}`;
  });

  protected readonly categorySummary = computed(() => {
    const t = this.tournament();
    const count = t.categoryCount ?? t.categoryNames?.length ?? 0;
    if (count > 0) return `${count} ${count === 1 ? 'Category' : 'Categories'}`;
    return 'Badminton';
  });

  private formatDate(iso: string): string {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}
