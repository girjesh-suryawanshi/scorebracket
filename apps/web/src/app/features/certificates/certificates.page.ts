import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  CertificateDto,
  CertificatePresetDto,
  CertificatesWorkspaceDto,
  EligibleRecipientDto,
  ResultsCertificatesApiService,
} from '../../core/results/results-certificates.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { MaBreadcrumbsComponent } from '../../shared/ui/ma-breadcrumbs.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

type CertTypeTab = 'WINNER' | 'RUNNER_UP' | 'PARTICIPATION';

@Component({
  selector: 'app-certificates-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    MaBreadcrumbsComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Certificate Designer & Verification"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'MA').slice(0, 2).toUpperCase()"
    >
      @if (ws(); as w) {
        <div class="max-w-7xl mx-auto space-y-5">
          <app-ma-breadcrumbs
            [items]="[
              { label: 'Tournaments', route: '/app/tournaments' },
              { label: w.tournamentName, route: ['/app/tournaments', w.tournamentId, 'overview'] },
              { label: 'Certificates' },
            ]"
          />

          <!-- Top Banner -->
          <section class="relative overflow-hidden rounded-2xl bg-[#06182F] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
            <img
              src="/images/certificates-podium-banner.webp"
              width="1600"
              height="620"
              alt=""
              aria-hidden="true"
              class="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-2/3 object-cover object-right opacity-85"
            />
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06182F] via-[#06182F]/90 to-transparent"
            ></div>
            <div class="relative z-10">
              <p class="text-xs text-[#5EEAD4] font-semibold">
                {{ w.tournamentName }} · High-Resolution A4 PDF + ZXing QR Verification
              </p>
              <h1 class="text-2xl font-black">Certificate Template Studio &amp; Issuance</h1>
            </div>
            <div class="relative z-10 flex flex-wrap gap-2">
              <button
                type="button"
                class="rounded-[10px] bg-white text-[#14243A] hover:bg-slate-100 px-3.5 py-2 text-xs font-extrabold cursor-pointer"
                (click)="issueBulk('PODIUM')"
              >
                ✨ Issue Podium Certificates
              </button>
              <button
                type="button"
                class="rounded-[10px] bg-[#14B8A6] text-[#0B1626] hover:bg-teal-400 px-3.5 py-2 text-xs font-extrabold cursor-pointer"
                (click)="issueBulk('PARTICIPANTS')"
              >
                Issue Participation Certificates
              </button>
              @if (w.totalIssued - w.revokedCount > 0) {
                <a
                  [href]="zipUrl()"
                  class="rounded-[10px] border border-white/30 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  📦 Download Bulk ZIP
                </a>
              }
              <a
                [routerLink]="['/app/tournaments', w.tournamentId, 'results']"
                class="rounded-[10px] bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold text-white"
              >
                ← Results
              </a>
            </div>
          </section>

          <!-- KPI Strip -->
          <section class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <app-tos-kpi-card label="Design Presets" [value]="(w.presets?.length ?? 0)" tone="blue"><span kpiIcon>🎨</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Total Issued" [value]="w.totalIssued" tone="green"><span kpiIcon>📜</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Active Valid" [value]="w.totalIssued - w.revokedCount" tone="purple"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Revoked" [value]="w.revokedCount" tone="red"><span kpiIcon>⊘</span></app-tos-kpi-card>
          </section>

          <!-- Step 1 & 2: Certificate Type Selector + Preset Gallery -->
          <section class="tos-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-base font-bold text-[#14243A]">1. Select Certificate Type &amp; Design Template</h2>
                <p class="text-xs text-[#64748B]">Distinct professional designs for Champions, Runners-Up, and Participants.</p>
              </div>
              <div class="flex flex-wrap gap-2 text-xs font-bold">
                <button
                  type="button"
                  class="rounded-full px-4 py-1.5 cursor-pointer transition-colors"
                  [class]="activeType() === 'WINNER' ? 'bg-[#D97706] text-white' : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]'"
                  (click)="selectType('WINNER')"
                >
                  🏆 Winner
                </button>
                <button
                  type="button"
                  class="rounded-full px-4 py-1.5 cursor-pointer transition-colors"
                  [class]="activeType() === 'RUNNER_UP' ? 'bg-[#475569] text-white' : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]'"
                  (click)="selectType('RUNNER_UP')"
                >
                  🥈 Runner-Up
                </button>
                <button
                  type="button"
                  class="rounded-full px-4 py-1.5 cursor-pointer transition-colors"
                  [class]="activeType() === 'PARTICIPATION' ? 'bg-[#14B8A6] text-[#0B1626]' : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]'"
                  (click)="selectType('PARTICIPATION')"
                >
                  🏸 Participation
                </button>
              </div>
            </div>

            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              @for (preset of filteredPresets(); track preset.presetKey) {
                <button
                  type="button"
                  class="text-left rounded-xl border p-3.5 space-y-2 transition-all cursor-pointer"
                  [class]="
                    tplForm.getRawValue().presetKey === preset.presetKey
                      ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-2 ring-[#2563EB]/20'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]'
                  "
                  (click)="applyPreset(preset)"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-extrabold text-[#14243A]">{{ preset.name }}</span>
                    <span class="flex gap-1">
                      <span class="h-3 w-3 rounded-full border border-white shadow-xs" [style.backgroundColor]="preset.primaryColor"></span>
                      <span class="h-3 w-3 rounded-full border border-white shadow-xs" [style.backgroundColor]="preset.accentColor"></span>
                    </span>
                  </div>
                  <p class="text-[11px] text-[#64748B] leading-snug">{{ preset.description }}</p>
                </button>
              }
            </div>
          </section>

          <!-- Step 3 & 4: Customization Editor (5 cols) + Real-Time Match-PDF Preview (7 cols) -->
          <div class="grid gap-5 lg:grid-cols-12 items-start">
            <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-4">
              <h2 class="text-base font-bold text-[#14243A]">2. Customize Template &amp; Assets</h2>
              <form [formGroup]="tplForm" (ngSubmit)="saveTemplate()" class="space-y-3 text-xs">
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label for="cert-tpl-name" class="block font-semibold text-[#334155] mb-1">Template Name</label>
                    <input id="cert-tpl-name" type="text" formControlName="name" class="tos-input !h-9 text-xs" />
                  </div>
                  <div>
                    <label for="cert-orient" class="block font-semibold text-[#334155] mb-1">Paper Orientation</label>
                    <select id="cert-orient" formControlName="orientation" class="tos-input !h-9 text-xs">
                      <option value="LANDSCAPE">A4 Landscape</option>
                      <option value="PORTRAIT">A4 Portrait</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label for="cert-tpl-title" class="block font-semibold text-[#334155] mb-1">Certificate Title</label>
                  <input id="cert-tpl-title" type="text" formControlName="titleText" class="tos-input !h-9 text-xs" />
                </div>

                <div>
                  <label for="cert-tpl-sub" class="block font-semibold text-[#334155] mb-1">Subtitle / Citation Text</label>
                  <textarea id="cert-tpl-sub" rows="2" formControlName="subtitleText" class="w-full rounded-[10px] border border-[#E2E8F0] px-3 py-2 text-xs"></textarea>
                  <div class="flex flex-wrap gap-1 pt-1.5">
                    @for (ph of placeholders; track ph) {
                      <button
                        type="button"
                        class="rounded bg-[#F1F5F9] hover:bg-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-mono text-[#14243A] cursor-pointer"
                        (click)="insertPlaceholder(ph)"
                      >
                        + {{ ph }}
                      </button>
                    }
                  </div>
                </div>

                <div class="grid grid-cols-3 gap-2">
                  <div>
                    <label for="cert-font" class="block font-semibold text-[#334155] mb-1">Font</label>
                    <select id="cert-font" formControlName="fontFamily" class="tos-input !h-9 text-xs">
                      <option value="HELVETICA">Sans (Helvetica)</option>
                      <option value="TIMES">Serif (Times)</option>
                      <option value="COURIER">Mono (Courier)</option>
                    </select>
                  </div>
                  <div>
                    <label for="cert-scale" class="block font-semibold text-[#334155] mb-1">Text Size</label>
                    <select id="cert-scale" formControlName="fontSizeScale" class="tos-input !h-9 text-xs">
                      <option value="SMALL">Compact</option>
                      <option value="MEDIUM">Balanced</option>
                      <option value="LARGE">Large</option>
                    </select>
                  </div>
                  <div>
                    <label for="cert-align" class="block font-semibold text-[#334155] mb-1">Alignment</label>
                    <select id="cert-align" formControlName="textAlignment" class="tos-input !h-9 text-xs">
                      <option value="CENTER">Center</option>
                      <option value="LEFT">Left</option>
                      <option value="RIGHT">Right</option>
                    </select>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label for="cert-pri-col" class="block font-semibold text-[#334155] mb-1">Primary Color</label>
                    <div class="flex gap-1.5">
                      <input type="color" [value]="tplForm.getRawValue().primaryColor" (input)="setColor('primaryColor', $event)" class="h-9 w-10 rounded border border-[#E2E8F0] cursor-pointer" aria-label="Primary color picker" />
                      <input id="cert-pri-col" type="text" formControlName="primaryColor" class="tos-input !h-9 text-xs font-mono" />
                    </div>
                  </div>
                  <div>
                    <label for="cert-acc-col" class="block font-semibold text-[#334155] mb-1">Accent Color</label>
                    <div class="flex gap-1.5">
                      <input type="color" [value]="tplForm.getRawValue().accentColor" (input)="setColor('accentColor', $event)" class="h-9 w-10 rounded border border-[#E2E8F0] cursor-pointer" aria-label="Accent color picker" />
                      <input id="cert-acc-col" type="text" formControlName="accentColor" class="tos-input !h-9 text-xs font-mono" />
                    </div>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label for="cert-dir" class="block font-semibold text-[#334155] mb-1">Signatory 1 Name</label>
                    <input id="cert-dir" type="text" formControlName="directorLabel" class="tos-input !h-9 text-xs" />
                  </div>
                  <div>
                    <label for="cert-ref" class="block font-semibold text-[#334155] mb-1">Signatory 2 Name</label>
                    <input id="cert-ref" type="text" formControlName="refereeLabel" class="tos-input !h-9 text-xs" />
                  </div>
                </div>

                <!-- Logo Uploads -->
                <div class="grid grid-cols-2 gap-3 pt-1">
                  <label class="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2.5 text-center cursor-pointer hover:border-[#2563EB]">
                    <span class="block font-semibold text-[#14243A]">Upload Org Logo</span>
                    <span class="block text-[10px] text-[#64748B] truncate">{{ orgLogoName() || 'PNG / JPG' }}</span>
                    <input type="file" accept="image/png,image/jpeg" class="hidden" (change)="onUploadBrandAsset('ORG_LOGO', $event)" />
                  </label>
                  <label class="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2.5 text-center cursor-pointer hover:border-[#2563EB]">
                    <span class="block font-semibold text-[#14243A]">Upload Event Logo</span>
                    <span class="block text-[10px] text-[#64748B] truncate">{{ tourneyLogoName() || 'PNG / JPG' }}</span>
                    <input type="file" accept="image/png,image/jpeg" class="hidden" (change)="onUploadBrandAsset('TOURNAMENT_LOGO', $event)" />
                  </label>
                </div>

                <div class="flex flex-wrap gap-4 pt-1">
                  <label class="flex items-center gap-2 font-semibold text-[#334155] cursor-pointer">
                    <input type="checkbox" formControlName="showQr" class="h-4 w-4 accent-[#2563EB]" /> Embed QR Verification
                  </label>
                  <label class="flex items-center gap-2 font-semibold text-[#334155] cursor-pointer">
                    <input type="checkbox" formControlName="includePlayerPhoto" class="h-4 w-4 accent-[#2563EB]" /> Include Player Photo
                  </label>
                </div>

                <button type="submit" [disabled]="tplForm.invalid" class="tos-btn-primary w-full justify-center">
                  Save Branded Template
                </button>
              </form>
            </section>

            <!-- Real-Time WYSIWYG Preview matching PDF layout -->
            <section class="min-w-0 lg:col-span-7 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-base font-bold text-[#14243A]">3. Live Certificate Preview ({{ tplForm.getRawValue().orientation }})</h2>
                <span class="text-[11px] font-semibold text-[#64748B]">Matches PDFBox Print Output</span>
              </div>

              <div class="flex justify-center bg-slate-100 rounded-xl p-2.5 sm:p-4 overflow-x-auto">
                <div
                  class="relative bg-[#FCFDFE] shadow-xl flex flex-col justify-between p-4 sm:p-6 transition-all"
                  [class]="tplForm.getRawValue().orientation === 'PORTRAIT' ? 'w-full max-w-[440px] min-h-[440px] sm:min-h-[580px]' : 'w-full min-h-[300px] sm:min-h-[380px]'"
                  [style.fontFamily]="previewFontCss()"
                  [style.border]="
                    activeType() === 'WINNER'
                      ? '6px solid ' + tplForm.getRawValue().accentColor
                      : activeType() === 'RUNNER_UP'
                        ? '4px solid ' + tplForm.getRawValue().primaryColor
                        : '1.5px solid #CBD5E1'
                  "
                >
                  <!-- Distinct Top / Side Decoration per Type -->
                  @if (activeType() === 'WINNER') {
                    <div class="absolute top-0 left-0 right-0 h-3" [style.backgroundColor]="tplForm.getRawValue().primaryColor"></div>
                  } @else if (activeType() === 'RUNNER_UP') {
                    <div class="absolute top-0 left-0 right-0 h-2.5 bg-slate-200"></div>
                  } @else {
                    <div class="absolute top-0 bottom-0 left-0 w-3" [style.backgroundColor]="tplForm.getRawValue().primaryColor"></div>
                    <div class="absolute top-0 bottom-0 left-3 w-1" [style.backgroundColor]="tplForm.getRawValue().accentColor"></div>
                  }

                  <!-- Header Logos & Org Name -->
                  <div class="flex items-start justify-between gap-3 pt-2">
                    <div class="h-12 w-12 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                      @if (orgLogoPreviewUrl()) {
                        <img [src]="orgLogoPreviewUrl()" alt="Organization logo" class="h-full w-full object-contain" />
                      } @else {
                        <span class="text-xs font-bold text-slate-400">ORG</span>
                      }
                    </div>
                    <div
                      class="flex-1 px-2"
                      [class]="
                        tplForm.getRawValue().textAlignment === 'LEFT'
                          ? 'text-left'
                          : tplForm.getRawValue().textAlignment === 'RIGHT'
                            ? 'text-right'
                            : 'text-center'
                      "
                    >
                      <p class="text-[11px] font-bold uppercase tracking-wider" [style.color]="tplForm.getRawValue().primaryColor">
                        {{ w.organizationName || auth.activeOrganization()?.name }}
                      </p>
                      <p class="text-sm font-black text-[#2563EB]">{{ w.tournamentName }}</p>
                    </div>
                    <div class="h-12 w-12 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                      @if (tourneyLogoPreviewUrl()) {
                        <img [src]="tourneyLogoPreviewUrl()" alt="Tournament logo" class="h-full w-full object-contain" />
                      } @else {
                        <span class="text-base" aria-hidden="true">🏸</span>
                      }
                    </div>
                  </div>

                  <!-- Center Achievement & Recipient Block -->
                  <div
                    class="py-4 flex flex-wrap items-center gap-4"
                    [class]="
                      tplForm.getRawValue().textAlignment === 'LEFT'
                        ? 'text-left justify-start'
                        : tplForm.getRawValue().textAlignment === 'RIGHT'
                          ? 'text-right justify-end'
                          : 'text-center justify-center'
                    "
                  >
                    <div class="flex-1 min-w-[200px] space-y-2">
                      <span
                        class="inline-block rounded-full px-3 py-0.5 text-[10px] font-black tracking-widest uppercase text-white"
                        [style.backgroundColor]="tplForm.getRawValue().accentColor"
                      >
                        {{
                          activeType() === 'RUNNER_UP'
                            ? 'DISTINGUISHED RUNNER-UP'
                            : activeType() === 'PARTICIPATION'
                              ? 'OFFICIAL PARTICIPATION'
                              : 'CHAMPIONSHIP AWARD'
                        }}
                      </span>
                      <h3 class="text-2xl font-black text-[#172033]">{{ resolvedPreviewTitle() }}</h3>
                      <p class="text-xs text-[#64748B] leading-relaxed">{{ resolvedPreviewSubtitle() }}</p>
                      <p class="text-2xl font-extrabold pt-2" [style.color]="tplForm.getRawValue().primaryColor">
                        {{ previewRecipient() }}
                      </p>
                      <p class="text-sm font-bold" [style.color]="tplForm.getRawValue().accentColor">
                        {{ previewAward() }}
                      </p>
                      <p class="text-[11px] text-[#64748B]">
                        {{ w.venueText || 'Badminton Arena' }}{{ w.tournamentDateText ? ' · ' + w.tournamentDateText : '' }}
                      </p>
                    </div>

                    @if (tplForm.getRawValue().includePlayerPhoto) {
                      <div class="h-24 w-24 rounded-xl border-2 overflow-hidden bg-slate-100 flex items-center justify-center shrink-0 mx-auto"
                           [style.borderColor]="tplForm.getRawValue().accentColor">
                        @if (previewPlayerPhotoUrl()) {
                          <img [src]="previewPlayerPhotoUrl()" alt="Player photo" class="h-full w-full object-cover" />
                        } @else {
                          <span class="text-xl font-black text-slate-400">
                            {{ previewRecipient().slice(0, 2).toUpperCase() }}
                          </span>
                        }
                      </div>
                    }
                  </div>

                  <!-- Signatures & QR Strip -->
                  <div class="pt-4 border-t border-slate-200 grid grid-cols-3 items-end gap-3 text-center">
                    <div>
                      <div class="border-b border-slate-400 pb-1 text-xs font-bold text-[#172033]">
                        {{ tplForm.getRawValue().directorLabel }}
                      </div>
                      <p class="text-[10px] text-[#64748B] pt-0.5">{{ tplForm.getRawValue().directorDesignation }}</p>
                    </div>
                    <div class="flex flex-col items-center justify-center">
                      @if (tplForm.getRawValue().showQr) {
                        <div class="h-11 w-11 rounded border border-slate-300 bg-white flex items-center justify-center text-[9px] font-mono font-bold text-[#14243A]">
                          QR
                        </div>
                      }
                      <span class="text-[9px] font-mono text-[#64748B] pt-0.5">{{ previewCertCode() }}</span>
                    </div>
                    <div>
                      <div class="border-b border-slate-400 pb-1 text-xs font-bold text-[#172033]">
                        {{ tplForm.getRawValue().refereeLabel }}
                      </div>
                      <p class="text-[10px] text-[#64748B] pt-0.5">{{ tplForm.getRawValue().refereeDesignation }}</p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <!-- Step 5: Eligible Players Selection & Custom Photo Assignment -->
          <section class="tos-card p-5 space-y-3 overflow-x-auto">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-base font-bold text-[#14243A]">4. Select Eligible Players &amp; Generate PDFs</h2>
                <p class="text-xs text-[#64748B]">
                  Choose players individually or upload/override player photographs before generating {{ activeType() }} certificates.
                </p>
              </div>
              <button
                type="button"
                class="tos-btn-primary text-xs"
                [disabled]="selectedRegIds().length === 0"
                (click)="issueSelected()"
              >
                Generate Selected ({{ selectedRegIds().length }}) as {{ activeType() }}
              </button>
            </div>

            @if ((w.eligibleRecipients?.length ?? 0) === 0) {
              <p class="text-xs text-[#64748B]">Approve player registrations or complete matches to populate eligible recipients.</p>
            } @else {
              <div class="space-y-2">
                <div class="flex items-center justify-between px-3 py-1.5 border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                  <label class="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" [checked]="allSelected()" (change)="toggleSelectAll($event)" aria-label="Select all eligible players" />
                    <span>Select All ({{ w.eligibleRecipients?.length ?? 0 }})</span>
                  </label>
                  <span>Standing · Photo · Status</span>
                </div>
                <div class="divide-y divide-[#F1F5F9]">
                  @for (er of w.eligibleRecipients ?? []; track er.registrationId) {
                    <div class="py-2.5 px-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[#F8FAFC] rounded-lg">
                      <label class="flex items-center gap-3 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          [checked]="selectedRegIds().includes(er.registrationId)"
                          (change)="toggleSelect(er.registrationId)"
                          [attr.aria-label]="'Select ' + er.participantName"
                        />
                        <div>
                          <p class="font-bold text-[#172033]">{{ er.participantName }}</p>
                          <p class="text-[11px] text-[#64748B]">{{ er.categoryName }}</p>
                        </div>
                      </label>
                      <div class="flex flex-wrap items-center gap-3">
                        <span class="rounded-full bg-[#EFF6FF] text-[#2563EB] px-2.5 py-0.5 text-[10px] font-bold">
                          {{ er.awardLabel }} ({{ er.suggestedType }})
                        </span>
                        <label class="inline-flex items-center gap-1.5 text-[#2563EB] font-semibold cursor-pointer hover:underline">
                          <span>{{ photoOverride(er) ? '✓ Photo Ready · Change' : 'Upload Photo' }}</span>
                          <input type="file" accept="image/png,image/jpeg" class="hidden" (change)="onUploadPlayerPhoto(er.registrationId, $event)" />
                        </label>
                        <app-tos-status-badge [label]="er.alreadyIssued ? 'ISSUED' : 'ELIGIBLE'" [tone]="er.alreadyIssued ? 'success' : 'info'" />
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </section>

          <!-- Issued Certificates Table -->
          <section class="tos-card p-5 space-y-3 overflow-x-auto">
            <h2 class="text-base font-bold text-[#14243A]">Issued Certificates ({{ w.certificates.length }})</h2>
            @if (w.certificates.length === 0) {
              <p class="text-xs text-[#64748B]">Click Issue Podium Certificates, Issue Participation Certificates, or select players above.</p>
            } @else {
              <table class="w-full text-left text-xs">
                <thead>
                  <tr class="border-b border-[#E2E8F0] text-[#64748B]">
                    <th class="py-2 pr-3">Code</th>
                    <th class="py-2 pr-3">Type</th>
                    <th class="py-2 pr-3">Recipient</th>
                    <th class="py-2 pr-3">Award / Event</th>
                    <th class="py-2 pr-3">Status</th>
                    <th class="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#F1F5F9]">
                  @for (c of w.certificates; track c.id) {
                    <tr>
                      <td class="py-2.5 pr-3 font-mono font-bold text-[#2563EB]">{{ c.verificationCode }}</td>
                      <td class="py-2.5 pr-3">
                        <span class="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#14243A]">
                          {{ c.certificateType || 'WINNER' }}
                        </span>
                      </td>
                      <td class="py-2.5 pr-3 font-bold text-[#172033]">{{ c.recipientName }}</td>
                      <td class="py-2.5 pr-3">{{ c.awardTitle }} · {{ c.categoryName }}</td>
                      <td class="py-2.5 pr-3">
                        <app-tos-status-badge [label]="c.status" [tone]="c.status === 'ISSUED' ? 'success' : 'danger'" />
                      </td>
                      <td class="py-2.5 text-right space-x-2 whitespace-nowrap">
                        <a [href]="pdfUrl(c)" target="_blank" rel="noopener" class="text-[#2563EB] font-semibold hover:underline">
                          Download PDF
                        </a>
                        <a [routerLink]="['/verify', c.verificationCode]" class="text-emerald-700 font-semibold hover:underline">
                          Verify
                        </a>
                        @if (c.status === 'ISSUED') {
                          <button type="button" class="text-amber-700 font-semibold hover:underline cursor-pointer" (click)="regenerate(c)">
                            Regenerate
                          </button>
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
  protected readonly activeType = signal<CertTypeTab>('WINNER');
  protected readonly selectedRegIds = signal<string[]>([]);
  protected readonly photoOverrides = signal<Record<string, string>>({});
  protected readonly orgLogoName = signal<string>('');
  protected readonly tourneyLogoName = signal<string>('');

  protected readonly placeholders = [
    '{{PLAYER_NAME}}',
    '{{TOURNAMENT_NAME}}',
    '{{CATEGORY_NAME}}',
    '{{ACHIEVEMENT}}',
    '{{ORGANIZATION_NAME}}',
    '{{TOURNAMENT_DATE}}',
    '{{VENUE}}',
    '{{CERTIFICATE_ID}}',
  ];

  protected readonly tplForm = this.fb.nonNullable.group({
    name: ['Champion & Podium Certificate', Validators.required],
    templateType: ['WINNER'],
    presetKey: ['PREMIUM_GOLD'],
    orientation: ['LANDSCAPE'],
    backgroundStyle: ['ROYAL_BORDER'],
    fontFamily: ['TIMES'],
    fontSizeScale: ['MEDIUM'],
    textAlignment: ['CENTER'],
    titleText: ['Certificate of Championship', Validators.required],
    subtitleText: ['Awarded to {{PLAYER_NAME}} for winning {{ACHIEVEMENT}} in {{CATEGORY_NAME}}', Validators.required],
    primaryColor: ['#14243A', Validators.required],
    accentColor: ['#D97706', Validators.required],
    directorLabel: ['Tournament Director', Validators.required],
    directorDesignation: ['Organizer Signatory'],
    refereeLabel: ['Chief Referee', Validators.required],
    refereeDesignation: ['Technical Official'],
    orgLogoAssetId: [''],
    tournamentLogoAssetId: [''],
    showQr: [true],
    includePlayerPhoto: [true],
  });

  protected readonly filteredPresets = computed(() =>
    (this.ws()?.presets ?? []).filter((p) => p.templateType === this.activeType()),
  );

  protected readonly previewRecipient = computed(() => {
    const first = this.ws()?.eligibleRecipients?.find((r) => r.suggestedType === this.activeType()) ?? this.ws()?.eligibleRecipients?.[0];
    return this.ws()?.certificates[0]?.recipientName ?? first?.participantName ?? 'Rohan Kulkarni';
  });

  protected readonly previewAward = computed(() => {
    if (this.activeType() === 'RUNNER_UP') return 'Runner-Up · Men’s Singles';
    if (this.activeType() === 'PARTICIPATION') return 'Official Participant';
    return this.ws()?.certificates[0]?.awardTitle ?? 'Champion · Men’s Singles';
  });

  protected readonly previewCertCode = computed(() => this.ws()?.certificates[0]?.verificationCode ?? 'MA-SAMPLE01');

  protected readonly orgLogoPreviewUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    const aid = this.tplForm.getRawValue().orgLogoAssetId || this.ws()?.defaultOrgLogoAssetId;
    return orgId && tid && aid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/assets/${aid}` : null;
  });

  protected readonly tourneyLogoPreviewUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    const aid = this.tplForm.getRawValue().tournamentLogoAssetId;
    return orgId && tid && aid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/assets/${aid}` : null;
  });

  protected readonly previewPlayerPhotoUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    const first = this.ws()?.eligibleRecipients?.[0];
    const aid =
      this.ws()?.certificates[0]?.playerPhotoAssetId ||
      (first ? this.photoOverrides()[first.registrationId] ?? first.existingPhotoAssetId : null);
    return orgId && tid && aid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/assets/${aid}` : null;
  });

  protected readonly allSelected = computed(() => {
    const list = this.ws()?.eligibleRecipients ?? [];
    return list.length > 0 && list.every((r) => this.selectedRegIds().includes(r.registrationId));
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.api.getCertificates(orgId, tid).subscribe((data) => {
      this.ws.set(data);
      if (data.templates.length > 0) {
        const t = data.templates[0];
        this.activeType.set((t.templateType as CertTypeTab) || 'WINNER');
        this.tplForm.patchValue({
          name: t.name,
          templateType: t.templateType,
          presetKey: t.presetKey ?? 'PREMIUM_GOLD',
          orientation: t.orientation ?? 'LANDSCAPE',
          backgroundStyle: t.backgroundStyle ?? 'ROYAL_BORDER',
          fontFamily: t.fontFamily ?? 'HELVETICA',
          fontSizeScale: t.fontSizeScale ?? 'MEDIUM',
          textAlignment: t.textAlignment ?? 'CENTER',
          titleText: t.titleText,
          subtitleText: t.subtitleText,
          primaryColor: t.primaryColor,
          accentColor: t.accentColor,
          directorLabel: t.directorLabel,
          directorDesignation: t.directorDesignation ?? 'Organizer Signatory',
          refereeLabel: t.refereeLabel,
          refereeDesignation: t.refereeDesignation ?? 'Technical Official',
          orgLogoAssetId: t.orgLogoAssetId ?? data.defaultOrgLogoAssetId ?? '',
          tournamentLogoAssetId: t.tournamentLogoAssetId ?? '',
          showQr: t.showQr,
          includePlayerPhoto: t.includePlayerPhoto ?? true,
        });
      } else if (data.defaultOrgLogoAssetId) {
        this.tplForm.patchValue({ orgLogoAssetId: data.defaultOrgLogoAssetId });
      }
    });
  }

  protected selectType(type: CertTypeTab): void {
    this.activeType.set(type);
    const saved = this.ws()?.templates.find((t) => t.templateType === type);
    if (saved) {
      this.tplForm.patchValue({
        name: saved.name,
        templateType: saved.templateType,
        presetKey: saved.presetKey ?? 'PREMIUM_GOLD',
        titleText: saved.titleText,
        subtitleText: saved.subtitleText,
        primaryColor: saved.primaryColor,
        accentColor: saved.accentColor,
        fontFamily: saved.fontFamily ?? 'HELVETICA',
        backgroundStyle: saved.backgroundStyle ?? 'ROYAL_BORDER',
      });
      return;
    }
    const preset = this.filteredPresets()[0];
    if (preset) this.applyPreset(preset);
  }

  protected applyPreset(p: CertificatePresetDto): void {
    this.tplForm.patchValue({
      name: `${p.name} (${p.templateType})`,
      templateType: p.templateType,
      presetKey: p.presetKey,
      titleText: p.titleText,
      subtitleText: p.subtitleText,
      primaryColor: p.primaryColor,
      accentColor: p.accentColor,
      backgroundStyle: p.backgroundStyle,
      fontFamily: p.fontFamily,
    });
  }

  protected insertPlaceholder(ph: string): void {
    const cur = this.tplForm.getRawValue().subtitleText;
    this.tplForm.patchValue({ subtitleText: `${cur} ${ph}`.trim() });
  }

  protected setColor(control: 'primaryColor' | 'accentColor', ev: Event): void {
    const val = (ev.target as HTMLInputElement).value;
    this.tplForm.patchValue({ [control]: val });
  }

  protected onUploadBrandAsset(kind: 'ORG_LOGO' | 'TOURNAMENT_LOGO', ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!file || !orgId || !tid) return;
    this.api.uploadCertificateAsset(orgId, tid, kind, file).subscribe({
      next: (res) => {
        if (kind === 'ORG_LOGO') {
          this.tplForm.patchValue({ orgLogoAssetId: res.assetId });
          this.orgLogoName.set(res.filename);
        } else {
          this.tplForm.patchValue({ tournamentLogoAssetId: res.assetId });
          this.tourneyLogoName.set(res.filename);
        }
        this.toast.show({ title: `${res.filename} uploaded.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Upload failed.', tone: 'error' }),
    });
  }

  protected onUploadPlayerPhoto(registrationId: string, ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!file || !orgId || !tid) return;
    this.api.uploadCertificateAsset(orgId, tid, 'PLAYER_PHOTO', file).subscribe({
      next: (res) => {
        this.photoOverrides.update((prev) => ({ ...prev, [registrationId]: res.assetId }));
        this.toast.show({ title: 'Player photograph attached.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Photo upload failed.', tone: 'error' }),
    });
  }

  protected photoOverride(er: EligibleRecipientDto): string | null {
    return this.photoOverrides()[er.registrationId] ?? er.existingPhotoAssetId ?? null;
  }

  protected toggleSelect(regId: string): void {
    this.selectedRegIds.update((list) =>
      list.includes(regId) ? list.filter((x) => x !== regId) : [...list, regId],
    );
  }

  protected toggleSelectAll(ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    this.selectedRegIds.set(checked ? (this.ws()?.eligibleRecipients ?? []).map((r) => r.registrationId) : []);
  }

  protected saveTemplate(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid || this.tplForm.invalid) return;
    const raw = this.tplForm.getRawValue();
    this.api
      .saveTemplate(orgId, tid, {
        ...raw,
        orgLogoAssetId: raw.orgLogoAssetId || null,
        tournamentLogoAssetId: raw.tournamentLogoAssetId || null,
      })
      .subscribe({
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
    const tplId = w.templates.find((t) => t.templateType === this.activeType())?.id ?? w.templates[0]?.id;
    this.api
      .bulkIssue(orgId, w.tournamentId, scope, tplId, {
        playerPhotoOverrides: this.photoOverrides(),
      })
      .subscribe({
        next: (updated) => {
          this.ws.set(updated);
          this.toast.show({ title: `${updated.totalIssued} certificate(s) issued.`, tone: 'success' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Issuance failed.', tone: 'error' }),
      });
  }

  protected issueSelected(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const w = this.ws();
    const ids = this.selectedRegIds();
    if (!orgId || !w || ids.length === 0) return;
    const tplId = w.templates.find((t) => t.templateType === this.activeType())?.id ?? w.templates[0]?.id;
    this.api
      .bulkIssue(orgId, w.tournamentId, 'SELECTED', tplId, {
        certificateType: this.activeType(),
        registrationIds: ids,
        playerPhotoOverrides: this.photoOverrides(),
      })
      .subscribe({
        next: (updated) => {
          this.ws.set(updated);
          this.selectedRegIds.set([]);
          this.toast.show({ title: `Issued selected ${this.activeType()} certificates.`, tone: 'success' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Selected issuance failed.', tone: 'error' }),
      });
  }

  protected regenerate(cert: CertificateDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid) return;
    const tplId = this.ws()?.templates.find((t) => t.templateType === (cert.certificateType || 'WINNER'))?.id;
    this.api.regenerateCertificate(orgId, tid, cert.id, { templateId: tplId }).subscribe({
      next: (updated) => {
        this.ws.set(updated);
        this.toast.show({ title: `Certificate ${cert.verificationCode} regenerated.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Regeneration failed.', tone: 'error' }),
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
    const orgId = this.auth.activeOrganization()?.id ?? '';
    const tid = this.ws()?.tournamentId ?? '';
    return `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/${cert.id}/pdf`;
  }

  protected zipUrl(): string {
    const orgId = this.auth.activeOrganization()?.id ?? '';
    const tid = this.ws()?.tournamentId ?? '';
    return `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/download-zip`;
  }

  protected previewFontCss(): string {
    switch (this.tplForm.getRawValue().fontFamily) {
      case 'TIMES':
        return 'Georgia, "Times New Roman", serif';
      case 'COURIER':
        return '"Courier New", monospace';
      default:
        return 'Inter, system-ui, sans-serif';
    }
  }

  protected resolvedPreviewTitle(): string {
    return this.resolveText(this.tplForm.getRawValue().titleText);
  }

  protected resolvedPreviewSubtitle(): string {
    return this.resolveText(this.tplForm.getRawValue().subtitleText);
  }

  private resolveText(raw: string): string {
    const w = this.ws();
    return (raw || '')
      .replaceAll('{{PLAYER_NAME}}', this.previewRecipient())
      .replaceAll('{{TOURNAMENT_NAME}}', w?.tournamentName ?? 'Tournament')
      .replaceAll('{{CATEGORY_NAME}}', 'Men’s Singles')
      .replaceAll('{{ACHIEVEMENT}}', this.previewAward())
      .replaceAll('{{ORGANIZATION_NAME}}', w?.organizationName ?? this.auth.activeOrganization()?.name ?? 'MatchArena Club')
      .replaceAll('{{TOURNAMENT_DATE}}', w?.tournamentDateText ?? '')
      .replaceAll('{{VENUE}}', w?.venueText ?? '')
      .replaceAll('{{CERTIFICATE_ID}}', this.previewCertCode())
      .replaceAll('{{ISSUE_DATE}}', new Date().toLocaleDateString('en-GB'));
  }
}
