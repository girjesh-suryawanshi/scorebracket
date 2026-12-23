import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CouponPreviewDto, PlanDto, SubscriptionApiService } from '../../core/billing/subscription.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { MaPlanCatalogShellComponent } from '../../shared/ui/ma-plan-catalog-shell.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-billing-plans-page',
  standalone: true,
  imports: [FormsModule, RouterLink, AdminLayoutComponent, MaPlanCatalogShellComponent],
  template: `
    <app-admin-layout
      headerTitle="Subscription Plans"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto">
        <app-ma-plan-catalog-shell
          [plans]="plans()"
          [loading]="loading()"
          mode="billing"
          pageHeading="Subscription Plans"
          pageSubtitle="Choose your plan — database-driven badminton tiers, quotas, and marketing promo coupon support."
          [appliedCoupon]="appliedCoupon()"
          (trialClicked)="onTrial($event)"
          (selectClicked)="onSelectPlan($event)"
        >
          <div headerActions class="flex flex-wrap gap-2">
            <a routerLink="/app/billing/subscription" class="tos-btn-secondary text-xs">Current Subscription</a>
            <a routerLink="/app/billing/invoices" class="tos-btn-secondary text-xs">Invoices</a>
          </div>

          <section
            promoSlot
            class="rounded-2xl border border-[#BFDBFE] bg-gradient-to-r from-[#EFF6FF] to-white p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4 shadow-sm"
          >
            <div class="space-y-1 flex-1 min-w-56">
              <p class="text-[11px] font-bold text-[#0755FF] uppercase tracking-wider">Marketing Launch Promo</p>
              <h3 class="text-sm font-bold text-[#06182F]">Have a Marketing Coupon Code?</h3>
              <p class="text-xs text-[#64748B]">
                Apply a promotional code (e.g., 100% Free Exploration Offer) to unlock paid plans free of charge.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <label for="billing-coupon" class="sr-only">Promo coupon code</label>
              <input
                id="billing-coupon"
                type="text"
                class="tos-input w-48 font-mono uppercase bg-white"
                placeholder="Enter coupon code"
                [(ngModel)]="couponInput"
              />
              <button
                type="button"
                class="tos-btn-primary text-xs"
                (click)="applyCoupon()"
                [disabled]="!couponInput.trim() || plans().length === 0"
              >
                Apply Offer
              </button>
              @if (appliedCoupon()) {
                <button type="button" class="tos-btn-secondary text-xs" (click)="clearCoupon()">Clear</button>
              }
            </div>
            @if (appliedCoupon(); as cp) {
              <div class="w-full rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800 flex items-center justify-between">
                <span><strong>{{ cp.code }}</strong> applied: {{ cp.title }}</span>
                <span class="font-bold">{{ cp.discountType === 'FREE_100' ? '100% FREE UNLOCK' : (cp.discountValue + '% / Discount Active') }}</span>
              </div>
            }
          </section>
        </app-ma-plan-catalog-shell>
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
