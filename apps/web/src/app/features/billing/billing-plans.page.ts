import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CouponPreviewDto, PlanDto, SubscriptionApiService } from '../../core/billing/subscription.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-billing-plans-page',
  standalone: true,
  imports: [FormsModule, RouterLink, AdminLayoutComponent, TosStatusBadgeComponent, TosStatePanelComponent],
  template: `
    <app-admin-layout
      headerTitle="Subscription Plans"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-5xl mx-auto space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Subscription Plans</h1>
            <p class="text-sm text-[#64748B]">Database-driven plan tiers, quotas, and organization entitlements.</p>
          </div>
          <div class="flex gap-2">
            <a routerLink="/app/billing/subscription" class="tos-btn-secondary">Current Subscription</a>
            <a routerLink="/app/billing/invoices" class="tos-btn-secondary">Invoices</a>
          </div>
        </div>

        <section class="tos-card p-5 flex flex-wrap items-end justify-between gap-4 bg-gradient-to-r from-[#EFF6FF] to-white border-[#BFDBFE]">
          <div class="space-y-1 flex-1 min-w-60">
            <p class="text-xs font-bold text-[#0755FF] uppercase tracking-wide">Marketing Launch Promo</p>
            <h2 class="text-sm font-bold text-[#06182F]">Have a Marketing Coupon Code?</h2>
            <p class="text-xs text-[#64748B]">Apply a promotional code (e.g., 100% Free Exploration Offer) to unlock paid plans free of charge.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <label for="billing-coupon" class="sr-only">Promo coupon code</label>
            <input
              id="billing-coupon"
              type="text"
              class="tos-input w-48 font-mono uppercase"
              placeholder="Enter coupon code"
              [(ngModel)]="couponInput"
            />
            <button type="button" class="tos-btn-primary text-xs" (click)="applyCoupon()" [disabled]="!couponInput.trim() || plans().length === 0">
              Apply Offer
            </button>
            @if (appliedCoupon()) {
              <button type="button" class="tos-btn-secondary text-xs" (click)="clearCoupon()">Clear</button>
            }
          </div>
          @if (appliedCoupon(); as cp) {
            <div class="w-full rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800 flex items-center justify-between">
              <span><strong>{{ cp.code }}</strong> applied: {{ cp.title }}</span>
              <span class="font-bold">{{ cp.discountType === 'FREE_100' ? '100% FREE UNLOCK' : (cp.discountValue + '% / Discount Active') }}</span>
            </div>
          }
        </section>

        @if (loading()) {
          <app-tos-state-panel kind="loading" title="Loading subscription plans" />
        } @else if (plans().length === 0) {
          <app-tos-state-panel
            kind="empty"
            title="No plans published yet"
            description="Commercial subscription plans have not been published in this environment."
          />
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            @for (plan of plans(); track plan.id) {
              <article class="tos-card p-6 flex flex-col justify-between gap-5">
                <div class="space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <h2 class="text-lg font-bold text-[#06182F]">{{ plan.name }}</h2>
                    <app-tos-status-badge [label]="plan.billingCycle" tone="info" />
                  </div>
                  <p class="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                    @if (appliedCoupon(); as cp) {
                      <span class="line-through text-base text-[#94A3B8] mr-2">{{ formatPrice(plan.priceMinor, plan.currency) }}</span>
                      <span class="text-emerald-600">{{ formatPrice(discountedPrice(plan.priceMinor, cp), plan.currency) }}</span>
                    } @else {
                      {{ formatPrice(plan.priceMinor, plan.currency) }}
                    }
                    <span class="text-xs font-medium text-[#64748B]">/ {{ plan.billingCycle.toLowerCase() }}</span>
                  </p>
                  @if (plan.description) {
                    <p class="text-xs text-[#64748B]">{{ plan.description }}</p>
                  }
                  <ul class="space-y-1.5 pt-2 border-t border-[#E2E8F0] text-xs text-[#0F172A]">
                    @for (ent of plan.entitlements; track ent.key) {
                      <li class="flex items-center justify-between">
                        <span class="font-mono text-[#64748B]">{{ ent.key }}</span>
                        <span class="font-semibold">
                          @if (!ent.enabled) { Disabled } @else if (ent.limitValue !== null) { {{ ent.limitValue }} } @else { Enabled }
                        </span>
                      </li>
                    }
                  </ul>
                </div>

                <div class="flex flex-wrap gap-2.5 pt-2">
                  @if (plan.trialDays > 0) {
                    <button type="button" class="tos-btn-secondary flex-1" (click)="onTrial(plan.code)">
                      Start {{ plan.trialDays }}-Day Trial
                    </button>
                  }
                  <button type="button" class="tos-btn-primary flex-1" (click)="onSelectPlan(plan.code)">
                    Select Plan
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
export class BillingPlansPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly subApi = inject(SubscriptionApiService);
  private readonly toast = inject(TosToastService);
  private readonly router = inject(Router);

  protected readonly plans = signal<PlanDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly appliedCoupon = signal<CouponPreviewDto | null>(null);
  protected couponInput = '';

  ngOnInit(): void {
    this.subApi.listPublicPlans().subscribe({
      next: (list) => {
        this.plans.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected applyCoupon(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const paidPlan = this.plans().find((p) => p.priceMinor > 0) ?? this.plans()[0];
    if (!orgId || !paidPlan || !this.couponInput.trim()) return;
    this.subApi.validateCoupon(orgId, paidPlan.code, this.couponInput.trim()).subscribe({
      next: (preview) => {
        this.appliedCoupon.set(preview);
        this.toast.show({ title: `Promo ${preview.code} applied!`, tone: 'success' });
      },
      error: (err: HttpErrorResponse) => {
        this.appliedCoupon.set(null);
        this.toast.show({ title: err.error?.detail || 'Invalid coupon code.', tone: 'error' });
      },
    });
  }

  protected clearCoupon(): void {
    this.appliedCoupon.set(null);
    this.couponInput = '';
  }

  protected discountedPrice(originalMinor: number, cp: CouponPreviewDto): number {
    if (cp.discountType === 'FREE_100') return 0;
    if (cp.discountType === 'PERCENT') return Math.max(0, originalMinor - Math.floor((originalMinor * cp.discountValue) / 100));
    return Math.max(0, originalMinor - cp.discountValue);
  }

  protected formatPrice(minor: number, currency: string): string {
    const major = minor / 100;
    return `${currency === 'INR' ? '₹' : currency + ' '}${major.toLocaleString('en-IN')}`;
  }

  protected onTrial(planCode: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.subApi.activateTrial(orgId, planCode).subscribe({
      next: () => {
        this.toast.show({ title: 'Trial activated', tone: 'success' });
        void this.router.navigateByUrl('/app/billing/subscription');
      },
      error: (err: HttpErrorResponse) => {
        this.toast.show({ title: err.error?.detail || 'Cannot activate trial', tone: 'error' });
      },
    });
  }

  protected onSelectPlan(planCode: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    const code = this.appliedCoupon()?.code;
    this.subApi.changePlan(orgId, planCode, code).subscribe({
      next: () => {
        this.toast.show({
          title: code ? `Plan activated free/discounted with ${code}` : 'Subscription updated',
          tone: 'success',
        });
        void this.router.navigateByUrl('/app/billing/subscription');
      },
      error: (err: HttpErrorResponse) => {
        this.toast.show({ title: err.error?.detail || 'Plan update failed', tone: 'error' });
      },
    });
  }
}
