import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminPlanDto, AdminPlanEntitlementInput, PlatformAdminService } from '../../core/admin/platform-admin.service';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';
import { PlatformAdminShellComponent } from './platform-admin-shell.component';

@Component({
  selector: 'app-platform-plans-page',
  standalone: true,
  imports: [CurrencyPipe, FormsModule, PlatformAdminShellComponent, TosModalShellComponent],
  template: `
    <app-platform-admin-shell title="Plans & Versioned Entitlements">
      <div class="space-y-6">
        <div class="rounded-2xl bg-white border border-[#E2E8F0] p-5">
          <h1 class="text-lg font-extrabold text-[#0F172A]">Subscription Plan Catalog</h1>
          <p class="text-xs text-[#64748B] mt-1">
            Editing an active plan with existing subscribers automatically creates an immutable new plan version so current subscribers retain their contracted price and limits until renewal.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          @for (plan of plans(); track plan.id) {
            <div [class]="'rounded-2xl border p-5 space-y-4 ' + (plan.active ? 'bg-white border-[#E2E8F0]' : 'bg-slate-50 border-slate-200 opacity-75')">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-xs font-bold text-[#0755FF]">{{ plan.code }}</span>
                    <span class="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#334155]">v{{ plan.planVersion }}</span>
                    @if (plan.active) {
                      <span class="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">ACTIVE</span>
                    } @else {
                      <span class="rounded-full bg-slate-200 text-slate-600 px-2 py-0.5 text-[10px] font-bold">SUPERSEDED</span>
                    }
                  </div>
                  <h2 class="text-base font-extrabold text-[#0F172A] mt-1">{{ plan.name }}</h2>
                  <p class="text-xs text-[#64748B]">{{ plan.description }}</p>
                </div>
                <div class="text-right">
                  <p class="text-xl font-extrabold text-[#0F172A]">{{ plan.priceMinor / 100 | currency:plan.currency:'symbol':'1.0-0' }}</p>
                  <p class="text-[11px] text-[#64748B]">{{ plan.billingCycle }} · {{ plan.activeSubscribers }} active subs</p>
                </div>
              </div>

              <div class="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1.5 text-xs">
                @for (ent of plan.entitlements; track ent.key) {
                  <div class="flex items-center justify-between">
                    <span class="font-mono text-[#334155]">{{ ent.key }}</span>
                    <span class="font-semibold text-[#0F172A]">{{ ent.enabled ? (ent.limitValue ?? 'Unlimited / On') : 'Disabled' }}</span>
                  </div>
                }
              </div>

              @if (plan.active) {
                <div class="flex justify-end">
                  <button type="button" class="tos-btn-primary text-xs" (click)="openEdit(plan)">
                    Publish New Version
                  </button>
                </div>
              }
            </div>
          }
        </div>
      </div>

      <app-tos-modal-shell
        [open]="!!editingPlan()"
        title="Publish Plan Version"
        [subtitle]="'Updating ' + (editingPlan()?.code || '') + ' preserves existing subscriber contracts until renewal.'"
        (closed)="editingPlan.set(null)"
      >
        <div class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="plan-name" class="block text-xs font-semibold text-[#0F172A] mb-1">Display Name</label>
              <input id="plan-name" type="text" class="tos-input" [(ngModel)]="editName" />
            </div>
            <div>
              <label for="plan-price" class="block text-xs font-semibold text-[#0F172A] mb-1">Price (Minor Paise)</label>
              <input id="plan-price" type="number" class="tos-input" [(ngModel)]="editPriceMinor" />
            </div>
          </div>

          <div>
            <label for="plan-desc" class="block text-xs font-semibold text-[#0F172A] mb-1">Description</label>
            <input id="plan-desc" type="text" class="tos-input" [(ngModel)]="editDescription" />
          </div>

          <div class="space-y-2">
            <p class="text-xs font-bold text-[#0F172A]">Entitlements</p>
            @for (ent of editEntitlements; track ent.key) {
              <div class="flex items-center gap-3 text-xs">
                <span class="font-mono w-40 shrink-0">{{ ent.key }}</span>
                <label class="inline-flex items-center gap-1.5">
                  <input type="checkbox" [(ngModel)]="ent.enabled" />
                  <span>Enabled</span>
                </label>
                <input
                  type="number"
                  class="tos-input w-28"
                  placeholder="Limit"
                  [(ngModel)]="ent.limitValue"
                  [attr.aria-label]="'Limit for ' + ent.key"
                />
              </div>
            }
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary" (click)="editingPlan.set(null)">Cancel</button>
            <button type="button" class="tos-btn-primary" (click)="savePlan()">Save Version</button>
          </div>
        </div>
      </app-tos-modal-shell>
    </app-platform-admin-shell>
  `,
})
export class PlatformPlansPage implements OnInit {
  private readonly adminService = inject(PlatformAdminService);
  private readonly toast = inject(TosToastService);

  protected readonly plans = signal<AdminPlanDto[]>([]);
  protected readonly editingPlan = signal<AdminPlanDto | null>(null);
  protected editName = '';
  protected editDescription = '';
  protected editPriceMinor = 0;
  protected editEntitlements: AdminPlanEntitlementInput[] = [];

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.adminService.listPlans().subscribe({ next: (rows) => this.plans.set(rows) });
  }

  protected openEdit(plan: AdminPlanDto): void {
    this.editingPlan.set(plan);
    this.editName = plan.name;
    this.editDescription = plan.description || '';
    this.editPriceMinor = plan.priceMinor;
    this.editEntitlements = plan.entitlements.map((e) => ({ ...e }));
  }

  protected savePlan(): void {
    const target = this.editingPlan();
    if (!target) {
      return;
    }
    this.adminService
      .updatePlan(target.id, {
        name: this.editName,
        description: this.editDescription,
        billingCycle: target.billingCycle,
        priceMinor: Number(this.editPriceMinor),
        trialDays: target.trialDays,
        graceDays: target.graceDays,
        publicPlan: target.publicPlan,
        entitlements: this.editEntitlements,
      })
      .subscribe({
        next: (saved) => {
          this.toast.show({
            tone: 'success',
            title: `Published ${saved.code} v${saved.planVersion}. Existing subscribers unaffected.`,
          });
          this.editingPlan.set(null);
          this.load();
        },
        error: (err) => this.toast.show({ tone: 'error', title: err.error?.detail || 'Failed to update plan.' }),
      });
  }
}
