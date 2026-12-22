import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicTournamentSummaryDto } from '../../core/public/public-portal.service';
import { StatusTone, TosStatusBadgeComponent } from './tos-status-badge.component';

@Component({
  selector: 'app-ma-public-tournament-card',
  standalone: true,
  imports: [RouterLink, TosStatusBadgeComponent],
  template: `
    <article
      class="tos-card group overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:border-[#2563EB]/40"
    >
      <!-- Top Visual Header / Crest Strip -->
      <div>
        <div
          class="relative px-5 pt-4 pb-3 bg-gradient-to-r border-b border-[#E2E8F0]"
          [class]="
            isLive()
              ? 'from-[#14243A] via-[#1D3557] to-[#2563EB] text-white'
              : 'from-[#F8FAFC] via-[#EFF6FF] to-[#F0FDFA] text-[#14243A]'
          "
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <div
                class="h-9 w-9 rounded-xl flex items-center justify-center text-base font-bold shrink-0 shadow-xs"
                [class]="isLive() ? 'bg-white/15 text-[#5EEAD4]' : 'bg-[#14243A] text-[#14B8A6]'"
                aria-hidden="true"
              >
                🏸
              </div>
              <div class="min-w-0">
                <p
                  class="text-[11px] font-bold uppercase tracking-wider truncate"
                  [class]="isLive() ? 'text-[#5EEAD4]' : 'text-[#2563EB]'"
                >
                  Badminton · {{ tournament().level }}
                </p>
                <p
                  class="text-xs truncate"
                  [class]="isLive() ? 'text-slate-200' : 'text-[#64748B]'"
                >
                  {{ tournament().organizationName }}
                </p>
              </div>
            </div>

            <app-tos-status-badge [label]="statusLabel()" [tone]="statusTone()" />
          </div>
        </div>

        <!-- Body -->
        <div class="p-5 space-y-3">
          <div>
            <h3 class="text-base font-extrabold text-[#172033] group-hover:text-[#2563EB] transition-colors line-clamp-2">
              {{ tournament().name }}
            </h3>
            @if (tournament().description) {
              <p class="text-xs text-[#64748B] mt-1 line-clamp-2">{{ tournament().description }}</p>
            }
          </div>

          <div class="space-y-1.5 text-xs text-[#475569]">
            <p class="flex items-center gap-1.5">
              <span aria-hidden="true">📍</span>
              <span class="truncate">{{ tournament().venueName || 'Venue TBA' }}{{ tournament().city ? ', ' + tournament().city : '' }}</span>
            </p>
            <p class="flex items-center gap-1.5">
              <span aria-hidden="true">📅</span>
              <span>
                @if (tournament().startDate) {
                  {{ tournament().startDate }}{{ tournament().endDate ? ' – ' + tournament().endDate : '' }}
                } @else {
                  Schedule TBA
                }
              </span>
            </p>
            @if (tournament().showParticipantCount !== false) {
              <p class="flex items-center gap-1.5 font-medium text-[#172033]">
                <span aria-hidden="true">👥</span>
                <span>{{ tournament().registeredCount ?? 0 }} Registered Participants</span>
                @if ((tournament().liveMatchCount ?? 0) > 0) {
                  <span class="ml-auto text-[11px] font-bold text-[#DC2626]">
                    ● {{ tournament().liveMatchCount }} Live
                  </span>
                }
              </p>
            }
          </div>

          <!-- Categories -->
          @if ((tournament().categoryNames?.length ?? 0) > 0) {
            <div class="flex flex-wrap gap-1.5 pt-1">
              @for (cat of (tournament().categoryNames ?? []).slice(0, 3); track cat) {
                <span class="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#334155]">
                  {{ cat }}
                </span>
              }
              @if ((tournament().categoryCount ?? 0) > 3) {
                <span class="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                  +{{ (tournament().categoryCount ?? 0) - 3 }} more
                </span>
              }
            </div>
          }

          <!-- Completed Winners Highlight -->
          @if (tournament().status === 'COMPLETED' && (tournament().winnersSummary?.length ?? 0) > 0) {
            <div class="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 space-y-1 text-xs">
              <p class="font-bold text-amber-900">🏆 Champions</p>
              @for (w of tournament().winnersSummary ?? []; track w) {
                <p class="text-[11px] text-amber-800 truncate">{{ w }}</p>
              }
            </div>
          }
        </div>
      </div>

      <!-- Actions -->
      <div class="px-5 pb-4 pt-3 border-t border-[#F1F5F9] flex items-center gap-2">
        <a
          [routerLink]="['/t', tournament().slug]"
          class="tos-btn-secondary flex-1 justify-center !min-h-[36px] !py-1.5 !text-xs"
        >
          View Tournament
        </a>
        @if (tournament().registrationOpen || tournament().status === 'REGISTRATION_OPEN') {
          <a
            [routerLink]="['/t', tournament().slug, 'register']"
            class="tos-btn-primary flex-1 justify-center !min-h-[36px] !py-1.5 !text-xs"
          >
            Register Now →
          </a>
        } @else if (isLive()) {
          <a
            [routerLink]="['/t', tournament().slug, 'live']"
            class="inline-flex flex-1 items-center justify-center rounded-[10px] bg-[#DC2626] hover:bg-red-700 text-white font-semibold text-xs min-h-[36px] px-3 transition-colors"
          >
            Live Scores ●
          </a>
        } @else if (tournament().status === 'COMPLETED') {
          <a
            [routerLink]="['/t', tournament().slug, 'results']"
            class="inline-flex flex-1 items-center justify-center rounded-[10px] bg-[#14243A] hover:bg-slate-800 text-white font-semibold text-xs min-h-[36px] px-3 transition-colors"
          >
            View Results
          </a>
        }
      </div>
    </article>
  `,
})
export class MaPublicTournamentCardComponent {
  readonly tournament = input.required<PublicTournamentSummaryDto>();

  protected readonly isLive = computed(
    () => this.tournament().status === 'IN_PROGRESS' || (this.tournament().liveMatchCount ?? 0) > 0,
  );

  protected readonly statusLabel = computed(() => {
    const t = this.tournament();
    if (this.isLive()) return 'LIVE NOW';
    if (t.registrationOpen || t.status === 'REGISTRATION_OPEN') return 'REGISTRATION OPEN';
    if (t.status === 'COMPLETED') return 'COMPLETED';
    return t.status.replace(/_/g, ' ');
  });

  protected readonly statusTone = computed<StatusTone>(() => {
    const t = this.tournament();
    if (this.isLive()) return 'live';
    if (t.registrationOpen || t.status === 'REGISTRATION_OPEN') return 'success';
    if (t.status === 'COMPLETED') return 'neutral';
    return 'info';
  });
}
