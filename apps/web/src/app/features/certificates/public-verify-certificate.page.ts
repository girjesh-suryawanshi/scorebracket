import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CertificateVerifyDto,
  ResultsCertificatesApiService,
} from '../../core/results/results-certificates.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-public-verify-certificate-page',
  standalone: true,
  imports: [RouterLink, TosBrandLogoComponent, TosStatusBadgeComponent],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] flex flex-col items-center justify-center p-6">
      <div class="w-full max-w-lg space-y-5">
        <div class="flex justify-center">
          <a routerLink="/"><app-tos-brand-logo theme="light" /></a>
        </div>

        @if (error()) {
          <section class="tos-card p-6 text-center space-y-3">
            <app-tos-status-badge label="NOT FOUND" tone="danger" />
            <h1 class="text-xl font-bold text-[#0F172A]">Certificate Code Invalid</h1>
            <p class="text-xs text-[#64748B]">No certificate matches code {{ code() }}.</p>
          </section>
        } @else if (cert(); as c) {
          <section class="tos-card p-6 space-y-4">
            <div class="flex items-center justify-between">
              <span class="font-mono text-xs font-bold text-[#0755FF]">{{ c.verificationCode }}</span>
              <app-tos-status-badge [label]="c.valid ? 'VERIFIED AUTHENTIC' : 'REVOKED'" [tone]="c.valid ? 'success' : 'danger'" />
            </div>

            <div class="border-t border-b border-[#E2E8F0] py-4 space-y-1.5">
              <p class="text-xs text-[#64748B]">{{ c.organizationName }} · {{ c.tournamentName }}</p>
              <h1 class="text-2xl font-black text-[#0F172A]">{{ c.recipientName }}</h1>
              <p class="text-sm font-bold text-[#0755FF]">{{ c.awardTitle }}</p>
              @if (c.categoryName) {
                <p class="text-xs text-[#334155]">Category: {{ c.categoryName }}</p>
              }
            </div>

            @if (!c.valid && c.revokedReason) {
              <p class="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                Revocation notice: {{ c.revokedReason }}
              </p>
            }

            @if (c.valid) {
              <div class="flex flex-wrap items-center gap-2.5 pt-2">
                <a
                  [href]="publicPdfUrl(c.verificationCode, true)"
                  download
                  class="tos-btn-primary text-xs inline-flex items-center gap-1.5"
                >
                  ⬇ Download Official Certificate PDF
                </a>
                <a
                  [href]="publicPdfUrl(c.verificationCode, false)"
                  target="_blank"
                  rel="noopener"
                  class="tos-btn-secondary text-xs"
                >
                  View PDF ↗
                </a>
              </div>
            }

            <p class="text-[11px] text-[#64748B]">Issued timestamp: {{ c.issuedAt }}</p>
          </section>
        }
      </div>
    </div>
  `,
})
export class PublicVerifyCertificatePage implements OnInit {
  private readonly api = inject(ResultsCertificatesApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly code = signal('');
  protected readonly cert = signal<CertificateVerifyDto | null>(null);
  protected readonly error = signal(false);

  protected publicPdfUrl(code: string, download = true): string {
    return this.api.publicPdfUrl(code, download);
  }

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('certCode') ?? '';
    this.code.set(code);
    if (!code) {
      this.error.set(true);
      return;
    }
    this.api.verifyPublic(code).subscribe({
      next: (res) => this.cert.set(res),
      error: () => this.error.set(true),
    });
  }
}
