import { isPlatformBrowser } from '@angular/common';
import { Component, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlanDto, SubscriptionApiService } from '../../core/billing/subscription.service';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';
import { MaPlanCatalogShellComponent } from '../../shared/ui/ma-plan-catalog-shell.component';

@Component({
  selector: 'app-pricing-page',
  standalone: true,
  imports: [RouterLink, MarketingLayoutComponent, MaPlanCatalogShellComponent],
  template: `
    <app-marketing-layout>
      <section class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="font-semibold uppercase tracking-wider text-[#2563EB]">Plans &amp; Entitlements</span>
          <span class="text-[#64748B]">Players never pay a SaaS subscription to register for tournaments.</span>
        </div>

        <app-ma-plan-catalog-shell
          [plans]="plans()"
          [loading]="loading()"
          mode="public"
          pageHeading="Database-Driven SaaS Plans"
          pageSubtitle="Choose your plan — flexible badminton organization tiers, quotas, and trial options backed by live entitlements."
          [showEnterpriseCard]="true"
        >
          <a headerActions routerLink="/auth/register" class="tos-btn-primary text-xs">
            Start Free Organization →
          </a>
        </app-ma-plan-catalog-shell>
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
      title: 'Pricing — ScoreBracket Badminton SaaS',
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
}
