import { inject, Injectable, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { DashboardTournamentItemDto, OrganizationAdminService } from '../org/organization-admin.service';

/**
 * Shared reactive state store keeping the 14-stage Guided Tournament Workflow,
 * completion progress, and next-action indicators synchronized across the sidebar,
 * dashboard, and tournament workspace pages in real time without page reloads.
 */
@Injectable({ providedIn: 'root' })
export class TournamentWorkflowStateService {
  private readonly auth = inject(AuthService);
  private readonly orgAdmin = inject(OrganizationAdminService);

  readonly orgTournaments = signal<DashboardTournamentItemDto[]>([]);
  readonly loading = signal(false);
  readonly lastUpdatedAt = signal<number | null>(null);

  private activeOrgId: string | null = null;
  private inflightOrgId: string | null = null;
  private pendingRefresh = false;

  ensureLoaded(orgId?: string): void {
    const id = orgId ?? this.auth.activeOrganization()?.id;
    if (!id) {
      this.orgTournaments.set([]);
      this.activeOrgId = null;
      return;
    }
    if (this.inflightOrgId === id) {
      return;
    }
    if (this.activeOrgId !== id || this.orgTournaments().length === 0) {
      this.refreshNow(id);
    }
  }

  refreshNow(orgIdOverride?: string): void {
    const orgId = orgIdOverride ?? this.auth.activeOrganization()?.id;
    if (!orgId) {
      return;
    }
    if (this.inflightOrgId === orgId) {
      this.pendingRefresh = true;
      return;
    }
    this.activeOrgId = orgId;
    this.inflightOrgId = orgId;
    this.loading.set(true);

    this.orgAdmin.getDashboard(orgId).subscribe({
      next: (dash) => {
        if (this.activeOrgId === orgId) {
          this.orgTournaments.set(dash.tournaments ?? []);
          this.lastUpdatedAt.set(Date.now());
        }
        this.loading.set(false);
        this.inflightOrgId = null;
        if (this.pendingRefresh) {
          this.pendingRefresh = false;
          this.refreshNow(orgId);
        }
      },
      error: () => {
        this.loading.set(false);
        this.inflightOrgId = null;
        this.pendingRefresh = false;
      },
    });
  }

  notifyMutation(orgIdOverride?: string): void {
    this.refreshNow(orgIdOverride);
  }
}
