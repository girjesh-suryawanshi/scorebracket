import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { OrgMemberView, TenantService } from '../../core/auth/tenant.service';
import { CategoryDto, TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-staff-rules-page',
  standalone: true,
  imports: [FormsModule, RouterLink, AdminLayoutComponent, TosStatusBadgeComponent],
  template: `
    <app-admin-layout
      headerTitle="Tournament Staff & Rules"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (detail(); as t) {
        <div class="max-w-5xl mx-auto space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-xs text-[#64748B]">{{ t.name }}</p>
              <h1 class="text-2xl font-bold text-[#06182F]">
                {{ mode() === 'rules' ? 'Category Scoring Rules' : 'Tournament Staff & Roles' }}
              </h1>
            </div>
            <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="tos-btn-secondary">← Back to Overview</a>
          </div>

          @if (mode() === 'staff') {
            <section class="tos-card p-6 space-y-4">
              <h2 class="text-base font-bold text-[#0F172A]">Assign Organization Member</h2>
              <div class="grid gap-3 sm:grid-cols-3 items-end">
                <div>
                  <label for="st-user" class="block text-xs font-semibold text-[#334155] mb-1">Member</label>
                  <select id="st-user" class="tos-input" [(ngModel)]="selectedUserId">
                    @for (m of orgMembers(); track m.userId) {
                      <option [value]="m.userId">{{ m.fullName }} ({{ m.email }})</option>
                    }
                  </select>
                </div>
                <div>
                  <label for="st-role" class="block text-xs font-semibold text-[#334155] mb-1">Role</label>
                  <select id="st-role" class="tos-input" [(ngModel)]="selectedRole">
                    <option value="TOURNAMENT_DIRECTOR">Tournament Director</option>
                    <option value="REGISTRATION_MANAGER">Registration Manager</option>
                    <option value="FINANCE_MANAGER">Finance Manager</option>
                    <option value="UMPIRE">Umpire / Referee</option>
                    <option value="COURT_MANAGER">Court Manager</option>
                  </select>
                </div>
                <button type="button" class="tos-btn-primary" (click)="assignStaff()">Assign</button>
              </div>

              <ul class="divide-y divide-[#E2E8F0] pt-2">
                @for (s of t.staff; track s.id) {
                  <li class="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p class="text-sm font-semibold text-[#0F172A]">{{ s.fullName }}</p>
                      <p class="text-xs text-[#64748B]">{{ s.email }}</p>
                    </div>
                    <div class="flex items-center gap-3">
                      <app-tos-status-badge [label]="s.staffRole" tone="info" />
                      <button type="button" class="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer" (click)="removeStaff(s.id)">
                        Remove
                      </button>
                    </div>
                  </li>
                }
              </ul>
            </section>
          } @else {
            <div class="space-y-4">
              @for (cat of t.categories; track cat.id) {
                <section class="tos-card p-5 space-y-4">
                  <div class="flex items-center justify-between">
                    <h2 class="text-base font-bold text-[#0F172A]">{{ cat.name }} ({{ cat.discipline }})</h2>
                    <button type="button" class="tos-btn-primary" (click)="saveRules(cat)">Save Rules</button>
                  </div>
                  <div class="grid gap-3 sm:grid-cols-5">
                    <div>
                      <label [for]="'r-games-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Best of Games</label>
                      <input [id]="'r-games-' + cat.id" type="number" min="1" max="5" class="tos-input" [(ngModel)]="cat.rules.bestOfGames" />
                    </div>
                    <div>
                      <label [for]="'r-pts-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Points to Win</label>
                      <input [id]="'r-pts-' + cat.id" type="number" min="5" max="30" class="tos-input" [(ngModel)]="cat.rules.pointsToWin" />
                    </div>
                    <div>
                      <label [for]="'r-cap-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Cap Points</label>
                      <input [id]="'r-cap-' + cat.id" type="number" min="11" max="35" class="tos-input" [(ngModel)]="cat.rules.capPoints" />
                    </div>
                    <div>
                      <label [for]="'r-seeds-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Seeded Slots</label>
                      <input [id]="'r-seeds-' + cat.id" type="number" min="0" max="32" class="tos-input" [(ngModel)]="cat.rules.seededSlots" />
                    </div>
                    <div>
                      <label [for]="'r-grace-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Walkover Grace (min)</label>
                      <input [id]="'r-grace-' + cat.id" type="number" min="5" max="60" class="tos-input" [(ngModel)]="cat.rules.walkoverGraceMinutes" />
                    </div>
                  </div>
                </section>
              }
            </div>
          }
        </div>
      }
    </app-admin-layout>
  `,
})
export class TournamentStaffRulesPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(TournamentApiService);
  private readonly tenant = inject(TenantService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(TosToastService);

  protected readonly detail = signal<TournamentDetailDto | null>(null);
  protected readonly orgMembers = signal<OrgMemberView[]>([]);
  protected readonly mode = signal<'staff' | 'rules'>('staff');
  protected selectedUserId = '';
  protected selectedRole = 'TOURNAMENT_DIRECTOR';

  ngOnInit(): void {
    this.mode.set((this.route.snapshot.data['mode'] as 'staff' | 'rules') ?? 'staff');
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.route.snapshot.paramMap.get('id');
    if (orgId) {
      this.tenant.listMembers(orgId).subscribe((m) => {
        this.orgMembers.set(m);
        if (m.length > 0) this.selectedUserId = m[0].userId;
      });
    }
    if (orgId && id) {
      this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
    }
  }

  protected assignStaff(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id || !this.selectedUserId) return;
    this.api.assignStaff(orgId, id, this.selectedUserId, this.selectedRole).subscribe({
      next: () => {
        this.toast.show({ title: 'Staff assigned.', tone: 'success' });
        this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
      },
    });
  }

  protected removeStaff(staffId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id) return;
    this.api.removeStaff(orgId, id, staffId).subscribe({
      next: () => {
        this.toast.show({ title: 'Staff removed.', tone: 'success' });
        this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
      },
    });
  }

  protected saveRules(cat: CategoryDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id) return;
    this.api.updateCategoryRules(orgId, id, cat.id, cat.rules).subscribe({
      next: () => this.toast.show({ title: `Rules saved for ${cat.name}.`, tone: 'success' }),
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to save rules.', tone: 'error' }),
    });
  }
}
