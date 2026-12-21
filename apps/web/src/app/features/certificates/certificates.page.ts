import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  CertificateDto,
  CertificatesWorkspaceDto,
  ResultsCertificatesApiService,
} from '../../core/results/results-certificates.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-certificates-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Certificates & QR Verification"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (ws(); as w) {
        <div class="max-w-7xl mx-auto space-y-5">
          <!-- Banner matching 014 / 037 -->
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-xs text-[#00DCE5] font-semibold">{{ w.tournamentName }} · PDFBox &amp; ZXing QR Issuance</p>
              <h1 class="text-2xl font-bold">Tournament Certificates</h1>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="rounded-lg bg-white text-[#06182F] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold cursor-pointer" (click)="issueBulk('PODIUM')">
                ✨ Issue Podium Certificates
              </button>
              <button type="button" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold cursor-pointer" (click)="issueBulk('PARTICIPANTS')">
                Issue Participation Certificates
              </button>
              <a [routerLink]="['/app/tournaments', w.tournamentId, 'results']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold">
                ← Results
              </a>
            </div>
          </section>

          <section class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <app-tos-kpi-card label="Templates" [value]="w.templates.length" tone="blue"><span kpiIcon>🎨</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Total Issued" [value]="w.totalIssued" tone="green"><span kpiIcon>📜</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Active Valid" [value]="w.totalIssued - w.revokedCount" tone="purple"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Revoked" [value]="w.revokedCount" tone="red"><span kpiIcon>⊘</span></app-tos-kpi-card>
          </section>

          <div class="grid gap-4 lg:grid-cols-12 items-start">
            <!-- Template Editor (5 cols) -->
            <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-4">
              <h2 class="text-base font-bold text-[#0F172A]">Branded Template Config</h2>
              <form [formGroup]="tplForm" (ngSubmit)="saveTemplate()" class="space-y-3 text-xs">
                <div>
                  <label for="cert-tpl-name" class="block font-semibold text-[#334155] mb-1">Template Name</label>
                  <input id="cert-tpl-name" type="text" formControlName="name" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label for="cert-tpl-title" class="block font-semibold text-[#334155] mb-1">Headline</label>
                  <input id="cert-tpl-title" type="text" formControlName="titleText" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label for="cert-tpl-sub" class="block font-semibold text-[#334155] mb-1">Subtitle</label>
                  <input id="cert-tpl-sub" type="text" formControlName="subtitleText" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label for="cert-pri-col" class="block font-semibold text-[#334155] mb-1">Primary Color</label>
                    <input id="cert-pri-col" type="text" formControlName="primaryColor" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 font-mono" />
                  </div>
                  <div>
                    <label for="cert-acc-col" class="block font-semibold text-[#334155] mb-1">Accent Color</label>
                    <input id="cert-acc-col" type="text" formControlName="accentColor" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 font-mono" />
                  </div>
                </div>
                <label class="flex items-center gap-2 font-semibold text-[#334155]">
                  <input type="checkbox" formControlName="showQr" /> Embed QR Verification Code in PDF
                </label>
                <button type="submit" [disabled]="tplForm.invalid" class="tos-btn-primary px-4 py-2 text-xs cursor-pointer">
                  Save Branded Template
                </button>
              </form>
            </section>

            <!-- Live Certificate Visual Preview matching 037 (7 cols) -->
            <section class="min-w-0 lg:col-span-7 tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Live Certificate Preview</h2>
              <div class="rounded-xl p-6 text-center space-y-2 bg-white border-4"
                   [style.borderColor]="tplForm.getRawValue().primaryColor">
                <p class="text-xs font-bold uppercase tracking-widest" [style.color]="tplForm.getRawValue().primaryColor">
                  {{ w.tournamentName }}
                </p>
                <h3 class="text-2xl font-black text-[#0F172A]">{{ tplForm.getRawValue().titleText }}</h3>
                <p class="text-xs text-[#64748B]">{{ tplForm.getRawValue().subtitleText }}</p>
                <p class="text-2xl font-extrabold pt-2" [style.color]="tplForm.getRawValue().primaryColor">
                  {{ previewRecipient() }}
                </p>
                <p class="inline-block rounded-full px-4 py-1 text-xs font-bold text-black"
                   [style.backgroundColor]="tplForm.getRawValue().accentColor">
                  {{ previewAward() }}
                </p>
              </div>
            </section>
          </div>

          <!-- Issued Certificates Table -->
          <section class="tos-card p-5 space-y-3 overflow-x-auto">
            <h2 class="text-base font-bold text-[#0F172A]">Issued Certificates ({{ w.certificates.length }})</h2>
            @if (w.certificates.length === 0) {
              <p class="text-xs text-[#64748B]">Click Issue Podium Certificates or Issue Participation Certificates above.</p>
            } @else {
              <table class="w-full text-left text-xs">
                <thead>
                  <tr class="border-b border-[#E2E8F0] text-[#64748B]">
                    <th class="py-2 pr-3">Code</th>
                    <th class="py-2 pr-3">Recipient</th>
                    <th class="py-2 pr-3">Award / Event</th>
                    <th class="py-2 pr-3">Status</th>
                    <th class="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#F1F5F9]">
                  @for (c of w.certificates; track c.id) {
                    <tr>
                      <td class="py-2.5 pr-3 font-mono font-bold text-[#0755FF]">{{ c.verificationCode }}</td>
                      <td class="py-2.5 pr-3 font-bold text-[#0F172A]">{{ c.recipientName }}</td>
                      <td class="py-2.5 pr-3">{{ c.awardTitle }} · {{ c.categoryName }}</td>
                      <td class="py-2.5 pr-3">
                        <app-tos-status-badge [label]="c.status" [tone]="c.status === 'ISSUED' ? 'success' : 'danger'" />
                      </td>
                      <td class="py-2.5 text-right space-x-2">
                        <a [href]="pdfUrl(c)" target="_blank" rel="noopener" class="text-[#0755FF] font-semibold hover:underline">
                          Download PDF
                        </a>
                        <a [routerLink]="['/verify', c.verificationCode]" class="text-emerald-700 font-semibold hover:underline">
                          Verify
                        </a>
                        @if (c.status === 'ISSUED') {
                          <button type="button" class="text-red-600 font-semibold hover:underline cursor-pointer" (click)="revoke(c)">
                            Revoke
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </section>
        </div>
      }
    </app-admin-layout>
  `,
})
export class CertificatesPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ResultsCertificatesApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly ws = signal<CertificatesWorkspaceDto | null>(null);

  protected readonly tplForm = this.fb.nonNullable.group({
    name: ['Champion & Podium Certificate', Validators.required],
    templateType: ['WINNER'],
    titleText: ['Certificate of Achievement', Validators.required],
    subtitleText: ['Awarded for excellence in Badminton Competition', Validators.required],
    primaryColor: ['#0755FF', Validators.required],
    accentColor: ['#F4B400', Validators.required],
    showQr: [true],
  });

  protected readonly previewRecipient = computed(
    () => this.ws()?.certificates[0]?.recipientName ?? 'Rohan Kulkarni',
  );
  protected readonly previewAward = computed(
    () => this.ws()?.certificates[0]?.awardTitle ?? 'Champion · Men’s Singles',
  );

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.api.getCertificates(orgId, tid).subscribe((data) => {
      this.ws.set(data);
      if (data.templates.length > 0) {
        const t = data.templates[0];
        this.tplForm.patchValue({
          name: t.name,
          templateType: t.templateType,
          titleText: t.titleText,
          subtitleText: t.subtitleText,
          primaryColor: t.primaryColor,
          accentColor: t.accentColor,
          showQr: t.showQr,
        });
      }
    });
  }

  protected saveTemplate(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid || this.tplForm.invalid) return;
    this.api.saveTemplate(orgId, tid, this.tplForm.getRawValue()).subscribe({
      next: () => {
        this.toast.show({ title: 'Certificate template saved.', tone: 'success' });
        this.api.getCertificates(orgId, tid).subscribe((d) => this.ws.set(d));
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to save template.', tone: 'error' }),
    });
  }

  protected issueBulk(scope: 'PODIUM' | 'PARTICIPANTS'): void {
    const orgId = this.auth.activeOrganization()?.id;
    const w = this.ws();
    if (!orgId || !w) return;
    this.api.bulkIssue(orgId, w.tournamentId, scope, w.templates[0]?.id).subscribe({
      next: (updated) => {
        this.ws.set(updated);
        this.toast.show({ title: `${updated.totalIssued} certificate(s) issued.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Issuance failed.', tone: 'error' }),
    });
  }

  protected revoke(cert: CertificateDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid) return;
    this.api.revokeCertificate(orgId, tid, cert.id, 'Revoked via Certificate Desk').subscribe({
      next: (updated) => {
        this.ws.set(updated);
        this.toast.show({ title: `Certificate ${cert.verificationCode} revoked.`, tone: 'warning' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Revoke failed.', tone: 'error' }),
    });
  }

  protected pdfUrl(cert: CertificateDto): string {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    return orgId && tid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/${cert.id}/pdf` : '#';
  }
}
