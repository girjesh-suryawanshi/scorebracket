import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CouponPreviewDto, PlanDto } from '../../core/billing/subscription.service';

@Component({
  selector: 'app-ma-plan-catalog-shell',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="rounded-3xl overflow-hidden border border-slate-200/80 shadow-[0_24px_64px_-16px_rgba(6,24,47,0.18)] bg-[#F4F8FD] flex flex-col lg:flex-row">
      <!-- Left Midnight-Navy Sidebar matching Reference Screenshot -->
      <aside class="relative lg:w-[310px] xl:w-[340px] shrink-0 bg-[#061A40] text-white overflow-hidden flex flex-col justify-between p-6 sm:p-8">
        <img
          src="/images/pricing-panel.webp"
          width="900"
          height="1200"
          alt=""
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom opacity-90"
        />
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#061A40]/92 via-[#061A40]/72 to-transparent"
        ></div>

        <div class="relative z-10 space-y-4 pb-24 sm:pb-32 lg:pb-56">
          <div class="inline-flex items-center rounded-full border border-white/25 bg-white/8 px-3.5 py-1 text-[11px] font-semibold text-slate-100">
            Choose a Plan
          </div>

          <div class="space-y-2.5">
            <h2 class="text-2xl sm:text-[26px] font-extrabold leading-tight tracking-tight">
              Power Your Tournaments with <span class="text-[#22E3D1]">ScoreBracket</span>
            </h2>
            <p class="text-xs sm:text-sm leading-relaxed text-slate-200/90">
              Select the right plan for your badminton organization and start managing tournaments effortlessly.
            </p>
          </div>

          <ul class="space-y-2.5 pt-1 text-xs font-medium text-slate-100/95">
            <li class="flex items-center gap-2.5">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white/12 text-[#22E3D1] shrink-0">∞</span>
              <span>Badminton Tournaments &amp; Quotas</span>
            </li>
            <li class="flex items-center gap-2.5">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white/12 text-[#22E3D1] shrink-0">👥</span>
              <span>Players &amp; Doubles Management</span>
            </li>
            <li class="flex items-center gap-2.5">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white/12 text-[#22E3D1] shrink-0">🏆</span>
              <span>Draws, Fixtures &amp; Scheduling</span>
            </li>
            <li class="flex items-center gap-2.5">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white/12 text-[#22E3D1] shrink-0">📡</span>
              <span>Live Scoring &amp; Real-Time Boards</span>
            </li>
            <li class="flex items-center gap-2.5">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white/12 text-[#22E3D1] shrink-0">📊</span>
              <span>Certificates, Reports &amp; Analytics</span>
            </li>
          </ul>
        </div>
      </aside>

      <!-- Right Showcase Content -->
      <div class="flex-1 p-5 sm:p-8 space-y-6">
        <!-- Top Header Row -->
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="space-y-1">
            <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#06182F]">
              {{ pageHeading() }}
            </h1>
            <p class="text-xs sm:text-sm text-[#64748B]">
              {{ pageSubtitle() }}
            </p>
          </div>
          <ng-content select="[headerActions]" />
        </div>

        <!-- Promo Coupon Slot (for authenticated billing page) -->
        <ng-content select="[promoSlot]" />

        <!-- Billing Cycle Switcher (shown cleanly when plans exist) -->
        @if (plans().length > 0 && hasMultipleCycles()) {
          <div class="flex flex-wrap items-center justify-center gap-3">
            <div class="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-sm text-xs font-bold">
              <button
                type="button"
                (click)="cycleFilter.set('ALL')"
                class="rounded-full px-4 py-1.5 transition-colors cursor-pointer"
                [class]="cycleFilter() === 'ALL' ? 'bg-[#2563EB] text-white' : 'text-slate-600 hover:text-[#06182F]'"
              >
                All Plans
              </button>
              <button
                type="button"
                (click)="cycleFilter.set('MONTHLY')"
                class="rounded-full px-4 py-1.5 transition-colors cursor-pointer"
                [class]="cycleFilter() === 'MONTHLY' ? 'bg-[#2563EB] text-white' : 'text-slate-600 hover:text-[#06182F]'"
              >
                Monthly
              </button>
              <button
                type="button"
                (click)="cycleFilter.set('YEARLY')"
                class="rounded-full px-4 py-1.5 transition-colors cursor-pointer"
                [class]="cycleFilter() === 'YEARLY' ? 'bg-[#2563EB] text-white' : 'text-slate-600 hover:text-[#06182F]'"
              >
                Yearly
              </button>
            </div>
            <span class="rounded-full bg-[#16A34A] px-3 py-1 text-[11px] font-bold text-white shadow-sm">
              Save up to 20%
            </span>
          </div>
        }

        <!-- Plan Cards -->
        @if (loading()) {
          <div class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            @for (s of [1, 2, 3]; track s) {
              <div class="rounded-2xl border border-slate-200 bg-white p-6 h-80 animate-pulse space-y-4">
                <div class="h-10 w-10 rounded-xl bg-slate-200"></div>
                <div class="h-5 w-1/2 rounded bg-slate-200"></div>
                <div class="h-8 w-1/3 rounded bg-slate-100"></div>
                <div class="space-y-2 pt-4">
                  <div class="h-3 w-full rounded bg-slate-100"></div>
                  <div class="h-3 w-5/6 rounded bg-slate-100"></div>
                  <div class="h-3 w-2/3 rounded bg-slate-100"></div>
                </div>
              </div>
            }
          </div>
        } @else if (visiblePlans().length === 0) {
          <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3 shadow-sm">
            <h3 class="text-lg font-bold text-[#0F172A]">Commercial Plans Configured Per Tenant</h3>
            <p class="text-xs sm:text-sm text-[#64748B] max-w-lg mx-auto">
              Register your badminton organization to activate a trial workspace or contact our team for tailored club and association pricing.
            </p>
            <div class="flex flex-wrap justify-center gap-3 pt-2">
              <a routerLink="/contact" class="tos-btn-primary">Contact Sales</a>
              <a routerLink="/auth/register" class="tos-btn-secondary">Register Organization</a>
            </div>
          </div>
        } @else {
          <div class="grid gap-5 md:grid-cols-2" [class.xl:grid-cols-3]="showEnterpriseCard() || visiblePlans().length >= 3">
            @for (plan of visiblePlans(); track plan.id; let idx = $index) {
              @let popular = isFeatured(plan, idx);
              <article
                class="relative rounded-2xl bg-white p-6 flex flex-col justify-between gap-5 transition-all"
                [class]="
                  popular
                    ? 'border-2 border-[#2563EB] shadow-[0_18px_40px_-14px_rgba(37,99,235,0.28)]'
                    : 'border border-slate-200/90 shadow-sm hover:shadow-md'
                "
              >
                @if (popular) {
                  <span class="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#2563EB] px-3.5 py-1 text-[11px] font-bold text-white shadow-sm whitespace-nowrap">
                    ★ Most Popular
                  </span>
                }

                <div class="space-y-4">
                  <!-- Icon + Plan Header -->
                  <div class="flex items-start justify-between gap-3">
                    <div
                      class="inline-flex h-11 w-11 items-center justify-center rounded-xl text-lg font-bold"
                      [class]="tierIconBg(plan, idx)"
                    >
                      {{ tierIcon(plan, idx) }}
                    </div>
                    <span class="rounded-full bg-[#EFF6FF] border border-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                      {{ plan.billingCycle }}
                    </span>
                  </div>

                  <div>
                    <h3 class="text-xl font-extrabold text-[#0F172A]">{{ plan.name }}</h3>
                    @if (plan.description) {
                      <p class="text-xs text-[#64748B] mt-1 leading-relaxed">{{ plan.description }}</p>
                    }
                  </div>

                  <!-- Price + Coupon Discount + Trial Badge -->
                  <div class="space-y-2">
                    <p class="text-3xl font-black text-[#06182F] tabular-nums">
                      @if (appliedCoupon(); as cp) {
                        <span class="line-through text-base font-semibold text-slate-400 mr-2">{{ formatPrice(plan.priceMinor, plan.currency) }}</span>
                        <span class="text-[#16A34A]">{{ formatPrice(discountedPrice(plan.priceMinor, cp), plan.currency) }}</span>
                      } @else {
                        {{ formatPrice(plan.priceMinor, plan.currency) }}
                      }
                      <span class="text-xs font-medium text-[#64748B]">/ {{ plan.billingCycle.toLowerCase() }}</span>
                    </p>

                    @if (plan.trialDays > 0) {
                      <span class="inline-block rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        {{ plan.trialDays }}-Day Free Trial Available
                      </span>
                    }
                  </div>

                  <!-- Entitlement Checklist -->
                  <ul class="space-y-2 pt-3 border-t border-slate-100 text-xs text-[#1E293B]">
                    @for (ent of plan.entitlements; track ent.key) {
                      <li class="flex items-start justify-between gap-2">
                        <span class="inline-flex items-center gap-2">
                          <span
                            class="font-bold"
                            [class]="ent.enabled ? 'text-[#16A34A]' : 'text-slate-300'"
                            aria-hidden="true"
                          >
                            {{ ent.enabled ? '✓' : '—' }}
                          </span>
                          <span [class]="ent.enabled ? 'text-[#334155]' : 'text-slate-400 line-through'">
                            {{ formatEntitlementLabel(ent.key) }}
                          </span>
                        </span>
                        <span class="font-bold text-[#0F172A] shrink-0 tabular-nums">
                          @if (!ent.enabled) {
                            Off
                          } @else if (ent.limitValue !== null) {
                            {{ ent.limitValue.toLocaleString('en-IN') }}
                          } @else {
                            Included
                          }
                        </span>
                      </li>
                    }
                  </ul>
                </div>

                <!-- Action Buttons -->
                <div class="pt-2 space-y-2">
                  @if (mode() === 'public') {
                    <a
                      routerLink="/auth/register"
                      class="w-full inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold transition-all"
                      [class]="
                        popular
                          ? 'bg-[#2563EB] text-white shadow-md shadow-blue-600/25 hover:bg-[#1D4ED8]'
                          : 'border border-slate-300 bg-white text-[#06182F] hover:bg-slate-50'
                      "
                    >
                      Get Started ({{ plan.trialDays > 0 ? plan.trialDays + '-day trial' : 'Free' }})
                    </a>
                  } @else {
                    <div class="flex flex-wrap gap-2">
                      @if (plan.trialDays > 0) {
                        <button
                          type="button"
                          class="tos-btn-secondary flex-1 justify-center text-xs cursor-pointer"
                          (click)="trialClicked.emit(plan.code)"
                        >
                          Start {{ plan.trialDays }}-Day Trial
                        </button>
                      }
                      <button
                        type="button"
                        class="flex-1 inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer"
                        [class]="
                          popular
                            ? 'bg-[#2563EB] text-white shadow-md shadow-blue-600/25 hover:bg-[#1D4ED8]'
                            : 'border border-[#2563EB] bg-white text-[#2563EB] hover:bg-blue-50'
                        "
                        (click)="selectClicked.emit(plan.code)"
                      >
                        Select Plan
                      </button>
                    </div>
                  }
                </div>
              </article>
            }

            @if (showEnterpriseCard()) {
              <article class="rounded-2xl border border-slate-200/90 bg-white p-6 flex flex-col justify-between gap-5 shadow-sm hover:shadow-md transition-all">
                <div class="space-y-4">
                  <div class="flex items-start justify-between gap-3">
                    <div class="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 text-lg font-bold">
                      🏛
                    </div>
                    <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                      CUSTOM
                    </span>
                  </div>
                  <div>
                    <h3 class="text-xl font-extrabold text-[#0F172A]">Enterprise</h3>
                    <p class="text-xs text-[#64748B] mt-1">
                      For state associations, multi-venue leagues, and corporate championships.
                    </p>
                  </div>
                  <p class="text-2xl font-black text-[#06182F]">Custom Pricing</p>
                  <ul class="space-y-2 pt-3 border-t border-slate-100 text-xs text-[#334155]">
                    <li class="flex items-center gap-2"><span class="text-[#16A34A] font-bold">✓</span> Unlimited tournaments &amp; courts</li>
                    <li class="flex items-center gap-2"><span class="text-[#16A34A] font-bold">✓</span> Multi-venue &amp; role-based staff</li>
                    <li class="flex items-center gap-2"><span class="text-[#16A34A] font-bold">✓</span> Custom branded certificates</li>
                    <li class="flex items-center gap-2"><span class="text-[#16A34A] font-bold">✓</span> Dedicated tournament onboarding</li>
                  </ul>
                </div>
                <a
                  routerLink="/contact"
                  class="w-full inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#06182F] hover:bg-slate-50 transition-colors"
                >
                  Contact Sales
                </a>
              </article>
            }
          </div>
        }

        <!-- Bottom 4-Column Trust Strip matching Reference Screenshot -->
        <div class="rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div class="flex items-center gap-3">
            <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#2563EB] font-bold">💳</span>
            <div>
              <p class="font-bold text-[#0F172A]">Secure Payments</p>
              <p class="text-[11px] text-[#64748B]">UPI, Cards &amp; Net Banking</p>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#2563EB] font-bold">🛡</span>
            <div>
              <p class="font-bold text-[#0F172A]">Cancel Anytime</p>
              <p class="text-[11px] text-[#64748B]">No long-term lock-in</p>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#2563EB] font-bold">🔄</span>
            <div>
              <p class="font-bold text-[#0F172A]">Upgrade or Downgrade</p>
              <p class="text-[11px] text-[#64748B]">Flexible organization quotas</p>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#2563EB] font-bold">🎧</span>
            <div>
              <p class="font-bold text-[#0F172A]">Help &amp; Support</p>
              <p class="text-[11px] text-[#64748B]">Dedicated organizer assistance</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class MaPlanCatalogShellComponent {
  readonly plans = input<PlanDto[]>([]);
  readonly loading = input<boolean>(false);
  readonly mode = input<'public' | 'billing'>('public');
  readonly pageHeading = input<string>('Choose Your Plan');
  readonly pageSubtitle = input<string>(
    'Flexible and affordable plans for badminton clubs, schools, academies, and associations.',
  );
  readonly appliedCoupon = input<CouponPreviewDto | null>(null);
  readonly showEnterpriseCard = input<boolean>(false);

  readonly trialClicked = output<string>();
  readonly selectClicked = output<string>();

  protected readonly cycleFilter = signal<'ALL' | 'MONTHLY' | 'YEARLY'>('ALL');

  protected readonly hasMultipleCycles = computed(() => {
    const cycles = new Set(this.plans().map((p) => (p.billingCycle || '').toUpperCase()));
    return cycles.size > 1;
  });

  protected readonly visiblePlans = computed(() => {
    const cf = this.cycleFilter();
    const list = this.plans();
    if (cf === 'ALL') return list;
    return list.filter((p) => (p.billingCycle || '').toUpperCase() === cf);
  });

  protected isFeatured(plan: PlanDto, idx: number): boolean {
    const upper = (plan.name + ' ' + plan.code).toUpperCase();
    if (upper.includes('PRO')) return true;
    return this.visiblePlans().length >= 2 && idx === 1 && plan.priceMinor > 0;
  }

  protected tierIcon(plan: PlanDto, idx: number): string {
    if (plan.priceMinor === 0 && idx === 0) return '🌱';
    if (this.isFeatured(plan, idx)) return '🏆';
    return '⚡';
  }

  protected tierIconBg(plan: PlanDto, idx: number): string {
    if (plan.priceMinor === 0 && idx === 0) return 'bg-emerald-50 text-emerald-600';
    if (this.isFeatured(plan, idx)) return 'bg-amber-50 text-amber-600';
    return 'bg-sky-50 text-[#2563EB]';
  }

  protected formatPrice(minor: number, currency: string): string {
    const major = minor / 100;
    const prefix = currency === 'INR' ? '₹' : currency + ' ';
    return `${prefix}${major.toLocaleString('en-IN')}`;
  }

  protected discountedPrice(originalMinor: number, cp: CouponPreviewDto): number {
    if (cp.discountType === 'FREE_100') return 0;
    if (cp.discountType === 'PERCENT') {
      return Math.max(0, originalMinor - Math.floor((originalMinor * cp.discountValue) / 100));
    }
    return Math.max(0, originalMinor - cp.discountValue);
  }

  protected formatEntitlementLabel(key: string): string {
    const labels: Record<string, string> = {
      active_tournaments: 'Active Tournaments',
      total_players: 'Registered Players',
      auto_scheduling: 'Auto Scheduling & Courts',
      live_scoring: 'Live BWF Scoring',
      custom_certificates: 'Branded PDF Certificates',
      qr_checkin: 'QR Check-In & Attendance',
    };
    return labels[key] ?? key;
  }
}
