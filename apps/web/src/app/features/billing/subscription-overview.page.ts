import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SubscriptionApiService, SubscriptionSummaryDto } from '../../core/billing/subscription.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-subscription-overview-page',
  standalone: true,
  imports: [DatePipe, RouterLink, AdminLayoutComponent, TosStatusBadgeComponent, TosStatePanelComponent],
  template: `
    <app-admin-layout
      headerTitle="Subscription & Usage"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-5xl mx-auto space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Subscription &amp; Usage</h1>
            <p class="text-sm text-[#64748B]">Track active plan period, quota usage, and billing actions.</p>
          </div>
          <div class="flex gap-2">
            <a routerLink="/app/billing/plans" class="tos-btn-primary">Compare Plans</a>
            <a routerLink="/app/billing/invoices" class="tos-btn-secondary">Invoices</a>
          </div>
        </div>

        @if (loading()) {
          <app-tos-state-panel kind="loading" title="Loading subscription" />
        } @else if (!subscription()) {
          <app-tos-state-panel
            kind="empty"
            title="No active subscription"
            description="Choose a plan to activate quotas and organization features."
            actionLabel="View Plans"
          />
        } @else {
          <section class="tos-card p-6 space-y-5">
            <div class="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div>
                <div class="flex items-center gap-2.5">
                  <h2 class="text-xl font-bold text-[#06182F]">{{ subscription()!.plan.name }}</h2>
                  <app-tos-status-badge
                    [label]="subscription()!.status"
                    [tone]="subscription()!.status === 'ACTIVE' ? 'success' : subscription()!.status === 'TRIAL' ? 'info' : 'warning'"
                  />
                </div>
                <p class="text-xs text-[#64748B] mt-1">
                  Valid until {{ subscription()!.currentPeriodEnd | date: 'mediumDate' }}
                </p>
              </div>
              @if (subscription()!.status !== 'CANCELLED') {
                <button type="button" class="tos-btn-secondary text-[#DC2626]" (click)="onCancel()">
                  Cancel Subscription
                </button>
              }
            </div>

            <div class="space-y-4">
              <h3 class="text-sm font-bold text-[#0F172A]">Entitlement Usage</h3>
              @for (item of subscription()!.usage; track item.metricKey) {
                <div class="space-y-1.5">
                  <div class="flex justify-between text-xs">
                    <span class="font-mono text-[#64748B]">{{ item.metricKey }}</span>
                    <span class="font-semibold text-[#0F172A] tabular-nums">
                      {{ item.currentValue }} / {{ item.limitValue ?? '∞' }}
                    </span>
                  </div>
                  <div class="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      class="h-full bg-[#0755FF] rounded-full"
                      [style.width.%]="percent(item.currentValue, item.limitValue)"
                    ></div>
                  </div>
                </div>
              }
            </div>
          </section>
        }
      </div>
    </app-admin-layout>
  `,
})
export class SubscriptionOverviewPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly subApi = inject(SubscriptionApiService);
  private readonly toast = inject(TosToastService);

  protected readonly subscription = signal<SubscriptionSummaryDto | null>(null);
  protected readonly loading = signal(true);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.subApi.getOrganizationSubscription(orgId).subscribe({
      next: (sub) => {
        this.subscription.set(sub);
        this.loading.set(false);
      },
      error: () => {
        this.subscription.set(null);
        this.loading.set(false);
      },
    });
  }

  protected percent(val: number, limit: number | null): number {
    if (!limit || limit <= 0) return 0;
    return Math.min(100, Math.round((val / limit) * 100));
  }

  protected onCancel(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.subApi.cancelSubscription(orgId).subscribe({
      next: (sub) => {
        this.subscription.set(sub);
        this.toast.show({ title: 'Subscription cancelled', tone: 'warning' });
      },
      error: (err: HttpErrorResponse) => {
        this.toast.show({ title: err.error?.detail || 'Cancel failed', tone: 'error' });
      },
    });
  }
}
