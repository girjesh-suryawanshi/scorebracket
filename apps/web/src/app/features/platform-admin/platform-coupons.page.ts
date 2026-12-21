import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MarketingCouponDto, PlatformAdminService } from '../../core/admin/platform-admin.service';
import { TosToastService } from '../../shared/ui/tos-toast.component';
import { PlatformAdminShellComponent } from './platform-admin-shell.component';

@Component({
  selector: 'app-platform-coupons-page',
  standalone: true,
  imports: [DatePipe, FormsModule, PlatformAdminShellComponent],
  template: `
    <app-platform-admin-shell title="Marketing Coupons & Launch Offers">
      <div class="space-y-6">
        <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] p-6 text-white">
          <p class="text-xs font-semibold uppercase tracking-wider text-[#00DCE5]">Growth &amp; Onboarding Offers</p>
          <h1 class="text-xl font-extrabold mt-1">Promo Code Generator</h1>
          <p class="text-xs text-slate-200 mt-1">
            Generate marketing promo codes (100% Free Exploration, Percentage Discounts, or Flat Waivers) for organizers to unlock plans or waive entry fees.
          </p>
        </section>

        <section class="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-4">
          <h2 class="text-sm font-bold text-[#0F172A]">Generate New Marketing Coupon</h2>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label for="cp-code" class="block text-xs font-semibold text-[#334155] mb-1">Coupon Code (leave blank to auto-generate)</label>
              <div class="flex gap-2">
                <input id="cp-code" type="text" class="tos-input font-mono uppercase" [(ngModel)]="code" placeholder="EXPLORE100" />
                <button type="button" class="tos-btn-secondary shrink-0 text-xs" (click)="randomizeCode()">Auto</button>
              </div>
            </div>
            <div class="sm:col-span-2">
              <label for="cp-title" class="block text-xs font-semibold text-[#334155] mb-1">Marketing Campaign Title *</label>
              <input id="cp-title" type="text" class="tos-input" [(ngModel)]="title" placeholder="New Platform Free Trial Exploration Offer" />
            </div>
            <div>
              <label for="cp-scope" class="block text-xs font-semibold text-[#334155] mb-1">Valid Scope</label>
              <select id="cp-scope" class="tos-input" [(ngModel)]="scope">
                <option value="ALL">All (Plans + Entry Fees)</option>
                <option value="SUBSCRIPTION">Subscription Plans Only</option>
                <option value="ENTRY_FEE">Tournament Entry Fees Only</option>
              </select>
            </div>
            <div>
              <label for="cp-type" class="block text-xs font-semibold text-[#334155] mb-1">Discount Offer Type</label>
              <select id="cp-type" class="tos-input" [(ngModel)]="discountType">
                <option value="FREE_100">100% Free Exploration Offer</option>
                <option value="PERCENT">Percentage Discount (%)</option>
                <option value="FLAT_MINOR">Flat Amount (Paise)</option>
              </select>
            </div>
            <div>
              <label for="cp-val" class="block text-xs font-semibold text-[#334155] mb-1">Discount Value / Max Uses</label>
              <div class="grid grid-cols-2 gap-2">
                <input id="cp-val" type="number" min="0" class="tos-input" [(ngModel)]="discountValue" [disabled]="discountType === 'FREE_100'" placeholder="100" />
                <input type="number" min="1" class="tos-input" [(ngModel)]="maxRedemptions" placeholder="Max uses" aria-label="Max redemptions" />
              </div>
            </div>
          </div>
          <div class="flex justify-end">
            <button type="button" class="tos-btn-primary text-xs" (click)="createCoupon()">Create Coupon Code</button>
          </div>
        </section>

        <section class="rounded-2xl bg-white border border-[#E2E8F0] overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase tracking-wider">
              <tr>
                <th class="px-4 py-3 font-semibold">Promo Code</th>
                <th class="px-4 py-3 font-semibold">Offer</th>
                <th class="px-4 py-3 font-semibold">Scope</th>
                <th class="px-4 py-3 font-semibold">Redemptions</th>
                <th class="px-4 py-3 font-semibold">Status</th>
                <th class="px-4 py-3 font-semibold">Created</th>
                <th class="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#E2E8F0]">
              @for (c of coupons(); track c.id) {
                <tr class="hover:bg-[#F8FAFC]">
                  <td class="px-4 py-3 font-mono font-extrabold text-[#0755FF]">{{ c.code }}</td>
                  <td class="px-4 py-3">
                    <p class="font-bold text-[#0F172A]">{{ c.title }}</p>
                    <p class="text-[11px] text-[#64748B]">
                      @if (c.discountType === 'FREE_100') { 100% Free Unlock }
                      @else if (c.discountType === 'PERCENT') { {{ c.discountValue }}% Off }
                      @else { &#8377;{{ (c.discountValue / 100).toFixed(0) }} Flat Off }
                    </p>
                  </td>
                  <td class="px-4 py-3">{{ c.scope }}</td>
                  <td class="px-4 py-3 font-semibold">{{ c.usedCount }} / {{ c.maxRedemptions ?? '∞' }}</td>
                  <td class="px-4 py-3">
                    @if (c.active) {
                      <span class="rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-0.5 text-[11px] font-bold">ACTIVE</span>
                    } @else {
                      <span class="rounded-full bg-slate-200 text-slate-600 px-2.5 py-0.5 text-[11px] font-bold">PAUSED</span>
                    }
                  </td>
                  <td class="px-4 py-3 text-[#64748B]">{{ c.createdAt | date:'shortDate' }}</td>
                  <td class="px-4 py-3 text-right">
                    <button type="button" class="tos-btn-secondary text-xs" (click)="toggle(c)">
                      {{ c.active ? 'Pause' : 'Activate' }}
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="px-4 py-8 text-center text-[#64748B]">No marketing coupons generated yet.</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      </div>
    </app-platform-admin-shell>
  `,
})
export class PlatformCouponsPage implements OnInit {
  private readonly adminService = inject(PlatformAdminService);
  private readonly toast = inject(TosToastService);

  protected readonly coupons = signal<MarketingCouponDto[]>([]);
  protected code = '';
  protected title = 'Free Launch Exploration Offer';
  protected scope = 'ALL';
  protected discountType = 'FREE_100';
  protected discountValue = 100;
  protected maxRedemptions: number | null = 100;

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.adminService.listCoupons().subscribe({ next: (rows) => this.coupons.set(rows) });
  }

  protected randomizeCode(): void {
    this.code = 'TOS-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  protected createCoupon(): void {
    this.adminService
      .createCoupon({
        code: this.code.trim() || null,
        title: this.title.trim(),
        scope: this.scope,
        discountType: this.discountType,
        discountValue: this.discountType === 'FREE_100' ? 100 : Number(this.discountValue || 0),
        maxRedemptions: this.maxRedemptions,
      })
      .subscribe({
        next: (created) => {
          this.toast.show({ tone: 'success', title: `Marketing coupon ${created.code} created.` });
          this.code = '';
          this.load();
        },
        error: (err) => this.toast.show({ tone: 'error', title: err?.error?.detail || 'Failed to create coupon.' }),
      });
  }

  protected toggle(c: MarketingCouponDto): void {
    this.adminService.toggleCoupon(c.id).subscribe({
      next: (updated) => {
        this.toast.show({ tone: 'info', title: `${updated.code} is now ${updated.active ? 'ACTIVE' : 'PAUSED'}.` });
        this.load();
      },
    });
  }
}
