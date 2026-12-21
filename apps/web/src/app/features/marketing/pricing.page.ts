import { isPlatformBrowser } from '@angular/common';
import { Component, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlanDto, SubscriptionApiService } from '../../core/billing/subscription.service';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';

@Component({
  selector: 'app-pricing-page',
  standalone: true,
  imports: [RouterLink, MarketingLayoutComponent],
  template: `
    <app-marketing-layout>
      <section class="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div class="text-center max-w-2xl mx-auto space-y-3">
          <p class="text-xs font-semibold uppercase tracking-wider text-[#0755FF]">Plans &amp; Entitlements</p>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#06182F]">Database-Driven SaaS Plans</h1>
          <p class="text-base text-[#64748B]">
            TournamentOS enforces organization quotas dynamically from configured subscription plans. Players never pay a SaaS subscription to register for tournaments.
          </p>
        </div>

        @if (loading()) {
          <div class="grid gap-6 md:grid-cols-2">
            <div class="tos-card p-6 h-56 animate-pulse bg-[#F8FAFC]"></div>
            <div class="tos-card p-6 h-56 animate-pulse bg-[#F8FAFC]"></div>
          </div>
        } @else if (plans().length > 0) {
          <div class="grid gap-6 md:grid-cols-2">
            @for (plan of plans(); track plan.id) {
              <article class="tos-card p-6 flex flex-col justify-between space-y-5">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <h2 class="text-xl font-bold text-[#0F172A]">{{ plan.name }}</h2>
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#0755FF]">
                      {{ plan.billingCycle }}
                    </span>
                  </div>
                  @if (plan.description) {
                    <p class="text-sm text-[#64748B]">{{ plan.description }}</p>
                  }
                  <p class="text-2xl font-extrabold text-[#06182F] tabular-nums pt-2">
                    {{ formatPrice(plan.priceMinor, plan.currency) }}
                    <span class="text-xs font-medium text-[#64748B]">/ {{ plan.billingCycle.toLowerCase() }}</span>
                  </p>
                </div>

                <ul class="space-y-1.5 text-sm text-[#334155]">
                  @for (ent of plan.entitlements; track ent.key) {
                    <li class="flex items-center justify-between border-b border-[#F1F5F9] py-1">
                      <span>{{ ent.key }}</span>
                      <span class="font-semibold text-[#0F172A]">
                        {{ ent.limitValue !== null ? ent.limitValue : (ent.enabled ? 'Included' : 'Disabled') }}
                      </span>
                    </li>
                  }
                </ul>

                <div class="pt-2">
                  <a routerLink="/auth/register" class="tos-btn-primary w-full justify-center">
                    Get Started ({{ plan.trialDays }}-day trial)
                  </a>
                </div>
              </article>
            }
          </div>
        } @else {
          <div class="tos-card p-8 text-center space-y-4">
            <h2 class="text-xl font-bold text-[#0F172A]">Commercial Plans Configured Per Tenant</h2>
            <p class="text-sm text-[#64748B] max-w-xl mx-auto">
              Register your badminton organization to view active workspace plans and start your configured trial, or contact our team for custom association pricing.
            </p>
            <div class="flex flex-wrap justify-center gap-3 pt-2">
              <a routerLink="/contact" class="tos-btn-primary">Contact Sales</a>
              <a routerLink="/auth/register" class="tos-btn-secondary">Register Organization</a>
            </div>
          </div>
        }
      </section>
    </app-marketing-layout>
  `,
})
export class PricingPage implements OnInit {
  private readonly seo = inject(SeoService);
  private readonly api = inject(SubscriptionApiService);
  private readonly platformId = inject(PLATFORM_ID);

  readonly loading = signal(false);
  readonly plans = signal<PlanDto[]>([]);

  ngOnInit(): void {
    this.seo.update({
      title: 'Pricing — TournamentOS',
      description: 'Configurable organization plans and entitlements for badminton tournament organizers.',
      path: '/pricing',
    });
    if (isPlatformBrowser(this.platformId)) {
      this.loading.set(true);
      this.api.listPublicPlans().subscribe({
        next: (rows) => {
          this.plans.set(rows);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
        },
      });
    }
  }

  formatPrice(minor: number, currency: string): string {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}
