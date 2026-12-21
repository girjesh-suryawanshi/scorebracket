import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PaymentApiService, PaymentOrderDto } from '../../core/payments/payment.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [RouterLink, AdminLayoutComponent, TosStatusBadgeComponent],
  template: `
    <app-admin-layout
      headerTitle="Server-Verified Checkout"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-xl mx-auto py-8">
        @if (order(); as o) {
          <div class="tos-card p-6 space-y-5">
            <div class="flex items-center justify-between">
              <h1 class="text-xl font-bold text-[#06182F]">Order Checkout</h1>
              <app-tos-status-badge [label]="o.status" [tone]="o.status === 'PAID' ? 'success' : 'warning'" />
            </div>

            <dl class="divide-y divide-[#F1F5F9] text-sm">
              <div class="py-2.5 flex justify-between"><dt class="text-[#64748B]">Gateway Order ID</dt><dd class="font-mono text-xs">{{ o.gatewayOrderId }}</dd></div>
              <div class="py-2.5 flex justify-between"><dt class="text-[#64748B]">Domain</dt><dd class="font-semibold">{{ o.domain }}</dd></div>
              <div class="py-2.5 flex justify-between"><dt class="text-[#64748B]">Amount Due</dt><dd class="text-lg font-extrabold text-[#06182F]">{{ o.currency }} {{ (o.amountMinor / 100).toFixed(2) }}</dd></div>
            </dl>

            @if (o.status !== 'PAID') {
              <p class="text-xs text-[#64748B]">
                Razorpay sandbox checkout validates payment via server-side HMAC-SHA256 verification before marking registrations as PAID.
              </p>
              <button type="button" class="tos-btn-primary w-full justify-center" [disabled]="processing()" (click)="completeSandboxPayment()">
                {{ processing() ? 'Verifying Signature...' : 'Authorize & Verify Payment' }}
              </button>
            } @else {
              <div class="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-[#15803D] font-semibold">
                ✓ Payment verified and captured cleanly. Registration status updated.
              </div>
              <a routerLink="/app/payments" class="tos-btn-primary w-full justify-center">Return to Payments Dashboard</a>
            }
          </div>
        } @else {
          <div class="tos-card p-6 text-center space-y-3">
            <h1 class="text-xl font-bold text-[#06182F]">Checkout Result</h1>
            <p class="text-sm text-[#64748B]">Return to your organization payments ledger to inspect transaction status.</p>
            <a routerLink="/app/payments" class="tos-btn-primary">Open Payments Dashboard</a>
          </div>
        }
      </div>
    </app-admin-layout>
  `,
})
export class CheckoutPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(PaymentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly order = signal<PaymentOrderDto | null>(null);
  protected readonly processing = signal(false);

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const orderId = this.route.snapshot.paramMap.get('orderId');
    if (orgId && orderId) {
      this.api.getOrder(orgId, orderId).subscribe((o) => this.order.set(o));
    }
  }

  protected completeSandboxPayment(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const o = this.order();
    if (!orgId || !o) return;
    this.processing.set(true);
    const gwPayId = `pay_sbx_${Date.now()}`;
    this.api.signCheckoutDev(orgId, o.id, gwPayId).subscribe({
      next: (signed) => {
        this.api.verifyCheckout(orgId, o.id, signed.gatewayPaymentId, signed.signature, 'UPI').subscribe({
          next: (paid) => {
            this.order.set(paid);
            this.processing.set(false);
            this.toast.show({ title: 'Payment verified & captured!', tone: 'success' });
          },
          error: (err) => {
            this.processing.set(false);
            this.toast.show({ title: err?.error?.detail ?? 'Verification failed.', tone: 'error' });
          },
        });
      },
      error: () => {
        this.processing.set(false);
        void this.router.navigateByUrl('/app/payments');
      },
    });
  }
}
