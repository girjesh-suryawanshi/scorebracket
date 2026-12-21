import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TournamentApiService, TournamentSummaryDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { StatusTone, TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-list-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosStatusBadgeComponent,
    TosStatePanelComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Tournaments"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Tournaments</h1>
            <p class="text-sm text-[#64748B]">Create, configure, publish, and duplicate badminton tournaments for your organization.</p>
          </div>
          <a routerLink="/app/tournaments/new" class="tos-btn-primary">+ Create Tournament</a>
        </div>

        <div class="tos-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            @for (tab of statusTabs; track tab.key) {
              <button
                type="button"
                class="rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                [class]="
                  activeStatus() === tab.key
                    ? 'bg-[#0755FF] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:bg-slate-200'
                "
                (click)="selectStatus(tab.key)"
              >
                {{ tab.label }}
              </button>
            }
          </div>

          <input
            type="search"
            class="tos-input w-full sm:w-64"
            placeholder="Search tournament or city..."
            [(ngModel)]="searchText"
            (ngModelChange)="loadTournaments()"
          />
        </div>

        @if (loading()) {
          <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div class="tos-card p-6 h-44 animate-pulse bg-[#F8FAFC]"></div>
            <div class="tos-card p-6 h-44 animate-pulse bg-[#F8FAFC]"></div>
          </div>
        } @else if (filtered().length === 0) {
          <app-tos-state-panel
            variant="empty"
            title="No tournaments found"
            description="Start the 7-step tournament wizard to configure badminton categories, rules, and dates."
          >
            <a actionSlot routerLink="/app/tournaments/new" class="tos-btn-primary">Launch 7-Step Wizard</a>
          </app-tos-state-panel>
        } @else {
          <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            @for (t of filtered(); track t.id) {
              <article class="tos-card p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow">
                <div class="space-y-2.5">
                  <div class="flex items-start justify-between gap-2">
                    <app-tos-status-badge [label]="t.status" [tone]="statusTone(t.status)" />
                    <span class="text-xs font-semibold text-[#0755FF] bg-[#EFF6FF] px-2 py-0.5 rounded">
                      {{ t.level }}
                    </span>
                  </div>
                  <h2 class="text-base font-bold text-[#0F172A] leading-snug">{{ t.name }}</h2>
                  <p class="text-xs text-[#64748B]">
                    {{ t.venueName || 'Venue TBA' }}{{ t.city ? ' · ' + t.city : '' }}
                  </p>
                  <p class="text-xs text-[#475569] tabular-nums">
                    {{ t.startDate || 'Dates TBA' }}{{ t.endDate ? ' → ' + t.endDate : '' }}
                  </p>
                  <div class="flex items-center justify-between text-xs pt-1 border-t border-[#F1F5F9]">
                    <span class="text-[#64748B]">{{ t.categoryCount }} Categories</span>
                    <span class="text-[#64748B] font-mono">/{{ t.slug }}</span>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 pt-2">
                  <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="tos-btn-primary flex-1 justify-center">
                    Overview
                  </a>
                  <a [routerLink]="['/app/tournaments', t.id, 'categories']" class="tos-btn-secondary">
                    Categories
                  </a>
                  <button type="button" class="tos-btn-secondary" (click)="duplicate(t.id)">
                    Duplicate
                  </button>
                </div>
              </article>
            }
          </div>
        }
      </div>
    </app-admin-layout>
  `,
})
export class TournamentListPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(TournamentApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly loading = signal(true);
  protected readonly tournaments = signal<TournamentSummaryDto[]>([]);
  protected readonly activeStatus = signal('ALL');
  protected searchText = '';

  protected readonly statusTabs = [
    { key: 'ALL', label: 'All' },
    { key: 'DRAFT', label: 'Drafts' },
    { key: 'PUBLISHED', label: 'Published' },
    { key: 'REGISTRATION_OPEN', label: 'Registration Open' },
    { key: 'IN_PROGRESS', label: 'Live' },
  ];

  protected readonly filtered = computed(() => this.tournaments());

  ngOnInit(): void {
    this.loadTournaments();
  }

  protected selectStatus(key: string): void {
    this.activeStatus.set(key);
    this.loadTournaments();
  }

  protected loadTournaments(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      this.loading.set(false);
      return;
    }
    this.api.listTournaments(orgId, this.activeStatus(), this.searchText).subscribe({
      next: (rows) => {
        this.tournaments.set(rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected duplicate(tournamentId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.duplicateTournament(orgId, tournamentId).subscribe({
      next: (copy) => {
        this.toast.show({ title: 'Tournament structure duplicated as Draft.', tone: 'success' });
        void this.router.navigate(['/app/tournaments', copy.id, 'overview']);
      },
      error: (err) => {
        this.toast.show({ title: err?.error?.detail ?? 'Unable to duplicate tournament.', tone: 'error' });
      },
    });
  }

  protected statusTone(status: string): StatusTone {
    switch (status) {
      case 'PUBLISHED':
      case 'REGISTRATION_OPEN':
      case 'COMPLETED':
        return 'success';
      case 'IN_PROGRESS':
        return 'live';
      case 'DRAFT':
        return 'warning';
      case 'CANCELLED':
        return 'danger';
      default:
        return 'neutral';
    }
  }
}
