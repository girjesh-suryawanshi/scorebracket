import { DatePipe } from '@angular/common';
import { Component, computed, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  CertificateDto,
  CertificateLayoutConfig,
  CertificatePresetDto,
  CertificatesWorkspaceDto,
  CertificateTemplateDto,
  EligibleRecipientDto,
  ResultsCertificatesApiService,
} from '../../core/results/results-certificates.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { MaBreadcrumbsComponent } from '../../shared/ui/ma-breadcrumbs.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

type CertTypeTab = 'WINNER' | 'RUNNER_UP' | 'PARTICIPATION';
type StudioTab = 'CONTENT' | 'MEDIA' | 'TYPOGRAPHY' | 'LAYOUT' | 'LIBRARY';

function defaultLayout(): CertificateLayoutConfig {
  return {
    titleFontSize: 28,
    subtitleFontSize: 12,
    recipientFontSize: 30,
    fontWeight: 'BOLD',
    titleColor: '#172033',
    subtitleColor: '#64748B',
    recipientColor: '#14243A',
    letterSpacing: 0,
    lineHeight: 1.35,
    backgroundColor: '#FCFDFE',
    backgroundFit: 'COVER',
    borderThickness: 4,
    borderColor: '#D97706',
    headerYPct: 12,
    titleYPct: 27,
    subtitleYPct: 34,
    recipientYPct: 47,
    sig1XPct: 21,
    sig1YPct: 82,
    sig1Width: 110,
    sig1Height: 42,
    sig2XPct: 79,
    sig2YPct: 82,
    sig2Width: 110,
    sig2Height: 42,
    qrXPct: 50,
    qrYPct: 82,
    logoSize: 54,
    photoWidth: 80,
  };
}

@Component({
  selector: 'app-certificates-page',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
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

          <!-- Step 3 & 4: Full Certificate Studio Editor (5 cols) + Proportional Match-PDF WYSIWYG Preview (7 cols) -->
          <div class="grid gap-5 lg:grid-cols-12 items-start">
            <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="text-base font-bold text-[#14243A]">2. Customize Template &amp; Assets</h2>
                <button type="button" class="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer" (click)="resetLayoutDefaults()">
                  Reset Layout
                </button>
              </div>

              <!-- Studio Tabs -->
              <div class="flex flex-wrap gap-1.5 border-b border-[#E2E8F0] pb-2.5 text-[11px] font-bold">
                @for (st of studioTabs; track st.id) {
                  <button
                    type="button"
                    class="rounded-lg px-2.5 py-1.5 cursor-pointer transition-colors"
                    [class]="studioTab() === st.id ? 'bg-[#14243A] text-white' : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'"
                    (click)="studioTab.set(st.id)"
                  >
                    {{ st.label }}
                  </button>
                }
              </div>

              <form [formGroup]="tplForm" (ngSubmit)="saveTemplate()" class="space-y-3 text-xs">
                @if (studioTab() === 'CONTENT') {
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

                  <div class="grid grid-cols-2 gap-3">
                    <div>
                      <label for="cert-dir" class="block font-semibold text-[#334155] mb-1">Signatory 1 Name</label>
                      <input id="cert-dir" type="text" formControlName="directorLabel" class="tos-input !h-9 text-xs" />
                    </div>
                    <div>
                      <label for="cert-dir-desig" class="block font-semibold text-[#334155] mb-1">Signatory 1 Title</label>
                      <input id="cert-dir-desig" type="text" formControlName="directorDesignation" class="tos-input !h-9 text-xs" />
                    </div>
                    <div>
                      <label for="cert-ref" class="block font-semibold text-[#334155] mb-1">Signatory 2 Name</label>
                      <input id="cert-ref" type="text" formControlName="refereeLabel" class="tos-input !h-9 text-xs" />
                    </div>
                    <div>
                      <label for="cert-ref-desig" class="block font-semibold text-[#334155] mb-1">Signatory 2 Title</label>
                      <input id="cert-ref-desig" type="text" formControlName="refereeDesignation" class="tos-input !h-9 text-xs" />
                    </div>
                  </div>

                  <div class="flex flex-wrap gap-4 pt-1">
                    <label class="flex items-center gap-2 font-semibold text-[#334155] cursor-pointer">
                      <input type="checkbox" formControlName="showQr" class="h-4 w-4 accent-[#2563EB]" /> Embed QR Verification
                    </label>
                    <label class="flex items-center gap-2 font-semibold text-[#334155] cursor-pointer">
                      <input type="checkbox" formControlName="includePlayerPhoto" class="h-4 w-4 accent-[#2563EB]" /> Include Player Photo
                    </label>
                    <label class="flex items-center gap-2 font-semibold text-[#0F766E] cursor-pointer">
                      <input type="checkbox" formControlName="orgReusable" class="h-4 w-4 accent-[#14B8A6]" /> Save to Org Template Library
                    </label>
                  </div>
                }

                @if (studioTab() === 'MEDIA') {
                  <!-- Logos -->
                  <div class="grid grid-cols-2 gap-3">
                    <div class="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2.5 space-y-1.5 text-center">
                      <label class="block cursor-pointer hover:text-[#2563EB]">
                        <span class="block font-semibold text-[#14243A]">Upload Org Logo</span>
                        <span class="block text-[10px] text-[#64748B] truncate">{{ orgLogoName() || (orgLogoPreviewUrl() ? '✓ Logo Active' : 'PNG / JPG') }}</span>
                        <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onUploadBrandAsset('ORG_LOGO', $event)" />
                      </label>
                      @if (tplForm.getRawValue().orgLogoAssetId) {
                        <button type="button" class="text-[10px] font-semibold text-red-600 hover:underline cursor-pointer" (click)="clearAsset('ORG_LOGO')">Remove</button>
                      }
                    </div>
                    <div class="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2.5 space-y-1.5 text-center">
                      <label class="block cursor-pointer hover:text-[#2563EB]">
                        <span class="block font-semibold text-[#14243A]">Upload Event Logo</span>
                        <span class="block text-[10px] text-[#64748B] truncate">{{ tourneyLogoName() || (tourneyLogoPreviewUrl() ? '✓ Logo Active' : 'PNG / JPG') }}</span>
                        <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onUploadBrandAsset('TOURNAMENT_LOGO', $event)" />
                      </label>
                      @if (tplForm.getRawValue().tournamentLogoAssetId) {
                        <button type="button" class="text-[10px] font-semibold text-red-600 hover:underline cursor-pointer" (click)="clearAsset('TOURNAMENT_LOGO')">Remove</button>
                      }
                    </div>
                  </div>

                  <!-- Signatory 1 & 2 Digital Signatures -->
                  <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-3">
                    <p class="font-bold text-[#14243A]">Digital Signatory Signatures (Transparent PNG / JPG)</p>
                    <div class="grid grid-cols-2 gap-3">
                      <div class="rounded-lg border border-[#CBD5E1] bg-white p-2.5 space-y-2 text-center">
                        <p class="font-semibold text-[#334155]">Signatory 1 Signature</p>
                        @if (sig1PreviewUrl()) {
                          <img [src]="sig1PreviewUrl()" alt="Signatory 1 signature preview" class="mx-auto h-10 object-contain border border-slate-100 rounded bg-slate-50/70 px-1" />
                        }
                        <div class="flex items-center justify-center gap-2">
                          <label class="rounded bg-[#EFF6FF] text-[#2563EB] px-2 py-1 text-[11px] font-semibold cursor-pointer hover:bg-blue-100">
                            <span>{{ sig1PreviewUrl() ? 'Replace' : 'Upload PNG/JPG' }}</span>
                            <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onUploadBrandAsset('SIGNATURE_1', $event)" />
                          </label>
                          @if (sig1PreviewUrl()) {
                            <button type="button" class="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer" (click)="clearAsset('SIGNATURE_1')">Remove</button>
                          }
                        </div>
                      </div>

                      <div class="rounded-lg border border-[#CBD5E1] bg-white p-2.5 space-y-2 text-center">
                        <p class="font-semibold text-[#334155]">Signatory 2 Signature</p>
                        @if (sig2PreviewUrl()) {
                          <img [src]="sig2PreviewUrl()" alt="Signatory 2 signature preview" class="mx-auto h-10 object-contain border border-slate-100 rounded bg-slate-50/70 px-1" />
                        }
                        <div class="flex items-center justify-center gap-2">
                          <label class="rounded bg-[#EFF6FF] text-[#2563EB] px-2 py-1 text-[11px] font-semibold cursor-pointer hover:bg-blue-100">
                            <span>{{ sig2PreviewUrl() ? 'Replace' : 'Upload PNG/JPG' }}</span>
                            <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onUploadBrandAsset('SIGNATURE_2', $event)" />
                          </label>
                          @if (sig2PreviewUrl()) {
                            <button type="button" class="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer" (click)="clearAsset('SIGNATURE_2')">Remove</button>
                          }
                        </div>
                      </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <label for="cert-sig1-w" class="block text-[10px] font-semibold text-[#475569]">Sig 1 Width ({{ layout.sig1Width }}px)</label>
                        <input id="cert-sig1-w" type="range" min="60" max="180" [(ngModel)]="layout.sig1Width" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                      <div>
                        <label for="cert-sig2-w" class="block text-[10px] font-semibold text-[#475569]">Sig 2 Width ({{ layout.sig2Width }}px)</label>
                        <input id="cert-sig2-w" type="range" min="60" max="180" [(ngModel)]="layout.sig2Width" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                    </div>
                  </div>

                  <!-- Background Image & Opacity -->
                  <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                      <p class="font-bold text-[#14243A]">Custom Background Artwork</p>
                      @if (bgImagePreviewUrl()) {
                        <button type="button" class="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer" (click)="clearAsset('BACKGROUND_IMAGE')">Remove Background</button>
                      }
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                      <label class="rounded-lg border border-dashed border-[#CBD5E1] bg-white px-3 py-2 text-[11px] font-semibold text-[#2563EB] cursor-pointer hover:border-[#2563EB]">
                        <span>{{ bgImagePreviewUrl() ? 'Replace Background Image' : 'Upload Background Image' }}</span>
                        <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onUploadBrandAsset('BACKGROUND_IMAGE', $event)" />
                      </label>
                      <select [(ngModel)]="layout.backgroundFit" [ngModelOptions]="{ standalone: true }" class="tos-input !h-8 !w-auto text-[11px]" aria-label="Background fit mode">
                        <option value="COVER">Fill (Cover)</option>
                        <option value="CONTAIN">Fit (Contain)</option>
                        <option value="CENTER">Watermark Center</option>
                      </select>
                    </div>
                    <div>
                      <label for="cert-bg-opacity" class="block text-[10px] font-semibold text-[#475569]">
                        Background Opacity ({{ Math.round(tplForm.getRawValue().backgroundOpacity * 100) }}%)
                      </label>
                      <input id="cert-bg-opacity" type="range" min="0.05" max="0.95" step="0.03" formControlName="backgroundOpacity" class="w-full accent-[#2563EB]" />
                    </div>
                  </div>
                }

                @if (studioTab() === 'TYPOGRAPHY') {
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
                      <label for="cert-scale" class="block font-semibold text-[#334155] mb-1">Scale</label>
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

                  <div class="grid grid-cols-3 gap-2">
                    <div>
                      <label for="cert-title-sz" class="block font-semibold text-[#334155] mb-1">Title Size ({{ layout.titleFontSize }}pt)</label>
                      <input id="cert-title-sz" type="number" min="16" max="44" [(ngModel)]="layout.titleFontSize" [ngModelOptions]="{ standalone: true }" class="tos-input !h-9 text-xs" />
                    </div>
                    <div>
                      <label for="cert-rec-sz" class="block font-semibold text-[#334155] mb-1">Recipient ({{ layout.recipientFontSize }}pt)</label>
                      <input id="cert-rec-sz" type="number" min="18" max="44" [(ngModel)]="layout.recipientFontSize" [ngModelOptions]="{ standalone: true }" class="tos-input !h-9 text-xs" />
                    </div>
                    <div>
                      <label for="cert-font-wt" class="block font-semibold text-[#334155] mb-1">Weight</label>
                      <select id="cert-font-wt" [(ngModel)]="layout.fontWeight" [ngModelOptions]="{ standalone: true }" class="tos-input !h-9 text-xs">
                        <option value="BOLD">Bold</option>
                        <option value="NORMAL">Regular</option>
                      </select>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-3">
                    <div>
                      <label for="cert-ls" class="block font-semibold text-[#334155] mb-1">Letter Spacing ({{ layout.letterSpacing }}pt)</label>
                      <input id="cert-ls" type="range" min="0" max="4" step="0.5" [(ngModel)]="layout.letterSpacing" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                    </div>
                    <div>
                      <label for="cert-lh" class="block font-semibold text-[#334155] mb-1">Line Height ({{ layout.lineHeight }})</label>
                      <input id="cert-lh" type="range" min="1.1" max="1.9" step="0.05" [(ngModel)]="layout.lineHeight" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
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
                    <div>
                      <label for="cert-title-col" class="block font-semibold text-[#334155] mb-1">Title Text Color</label>
                      <div class="flex gap-1.5">
                        <input type="color" [(ngModel)]="layout.titleColor" [ngModelOptions]="{ standalone: true }" class="h-9 w-10 rounded border border-[#E2E8F0] cursor-pointer" aria-label="Title text color picker" />
                        <input id="cert-title-col" type="text" [(ngModel)]="layout.titleColor" [ngModelOptions]="{ standalone: true }" class="tos-input !h-9 text-xs font-mono" />
                      </div>
                    </div>
                    <div>
                      <label for="cert-paper-col" class="block font-semibold text-[#334155] mb-1">Paper Background Color</label>
                      <div class="flex gap-1.5">
                        <input type="color" [(ngModel)]="layout.backgroundColor" [ngModelOptions]="{ standalone: true }" class="h-9 w-10 rounded border border-[#E2E8F0] cursor-pointer" aria-label="Paper background color picker" />
                        <input id="cert-paper-col" type="text" [(ngModel)]="layout.backgroundColor" [ngModelOptions]="{ standalone: true }" class="tos-input !h-9 text-xs font-mono" />
                      </div>
                    </div>
                  </div>
                }

                @if (studioTab() === 'LAYOUT') {
                  <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
                    <p class="font-bold text-[#14243A]">Element Positioning &amp; Frame Controls</p>
                    <div class="grid grid-cols-2 gap-3">
                      <div>
                        <label for="cert-pos-ty" class="block text-[10px] font-semibold text-[#475569]">Title Vertical Y ({{ layout.titleYPct }}%)</label>
                        <input id="cert-pos-ty" type="range" min="18" max="46" [(ngModel)]="layout.titleYPct" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                      <div>
                        <label for="cert-pos-ry" class="block text-[10px] font-semibold text-[#475569]">Recipient Vertical Y ({{ layout.recipientYPct }}%)</label>
                        <input id="cert-pos-ry" type="range" min="36" max="66" [(ngModel)]="layout.recipientYPct" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                      <div>
                        <label for="cert-pos-s1x" class="block text-[10px] font-semibold text-[#475569]">Signatory 1 X ({{ layout.sig1XPct }}%)</label>
                        <input id="cert-pos-s1x" type="range" min="12" max="42" [(ngModel)]="layout.sig1XPct" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                      <div>
                        <label for="cert-pos-s2x" class="block text-[10px] font-semibold text-[#475569]">Signatory 2 X ({{ layout.sig2XPct }}%)</label>
                        <input id="cert-pos-s2x" type="range" min="58" max="88" [(ngModel)]="layout.sig2XPct" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                      <div>
                        <label for="cert-pos-sy" class="block text-[10px] font-semibold text-[#475569]">Signatures Row Y ({{ layout.sig1YPct }}%)</label>
                        <input id="cert-pos-sy" type="range" min="68" max="90" [(ngModel)]="layout.sig1YPct" (ngModelChange)="layout.sig2YPct = $event" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                      <div>
                        <label for="cert-pos-qrx" class="block text-[10px] font-semibold text-[#475569]">QR Code X ({{ layout.qrXPct }}%)</label>
                        <input id="cert-pos-qrx" type="range" min="15" max="85" [(ngModel)]="layout.qrXPct" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                      <div>
                        <label for="cert-border-t" class="block text-[10px] font-semibold text-[#475569]">Border Thickness ({{ layout.borderThickness }}px)</label>
                        <input id="cert-border-t" type="range" min="0" max="10" [(ngModel)]="layout.borderThickness" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                      <div>
                        <label for="cert-logo-sz" class="block text-[10px] font-semibold text-[#475569]">Logo Size ({{ layout.logoSize }}px)</label>
                        <input id="cert-logo-sz" type="range" min="32" max="88" [(ngModel)]="layout.logoSize" [ngModelOptions]="{ standalone: true }" class="w-full accent-[#2563EB]" />
                      </div>
                    </div>
                  </div>
                }

                @if (studioTab() === 'LIBRARY') {
                  <div class="space-y-3">
                    <div class="space-y-1.5">
                      <p class="font-bold text-[#14243A]">Saved Tournament Templates ({{ w.templates.length }})</p>
                      @if (w.templates.length === 0) {
                        <p class="text-[11px] text-[#64748B]">No custom templates saved for this tournament yet.</p>
                      } @else {
                        @for (t of w.templates; track t.id) {
                          <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 flex items-center justify-between gap-2">
                            <div class="min-w-0">
                              <p class="font-bold text-[#14243A] truncate">{{ t.name }}</p>
                              <p class="text-[10px] text-[#64748B]">{{ t.templateType }} · {{ t.orientation }}</p>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                              <button type="button" class="rounded bg-[#2563EB] text-white px-2 py-1 text-[10px] font-semibold cursor-pointer" (click)="loadSavedTemplate(t)">Load</button>
                              <button type="button" class="rounded border border-red-200 bg-white text-red-600 px-2 py-1 text-[10px] font-semibold cursor-pointer" (click)="deleteSavedTemplate(t)">Delete</button>
                            </div>
                          </div>
                        }
                      }
                    </div>

                    <div class="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                      <p class="font-bold text-[#0F766E]">Organization Reusable Templates ({{ (w.reusableTemplates?.length ?? 0) }})</p>
                      @if ((w.reusableTemplates?.length ?? 0) === 0) {
                        <p class="text-[11px] text-[#64748B]">Tick "Save to Org Template Library" in Content tab to reuse designs across tournaments.</p>
                      } @else {
                        @for (rt of w.reusableTemplates ?? []; track rt.id) {
                          <div class="rounded-lg border border-teal-200 bg-teal-50/50 px-3 py-2 flex items-center justify-between gap-2">
                            <div class="min-w-0">
                              <p class="font-bold text-[#0F172A] truncate">{{ rt.name }}</p>
                              <p class="text-[10px] text-[#0F766E]">{{ rt.templateType }} · {{ rt.orientation }}</p>
                            </div>
                            <button type="button" class="rounded bg-[#14B8A6] text-[#06182F] px-2.5 py-1 text-[10px] font-bold cursor-pointer shrink-0" (click)="applyOrgReusableTemplate(rt.id)">
                              Use in Tournament
                            </button>
                          </div>
                        }
                      }
                    </div>
                  </div>
                }

                <button type="submit" [disabled]="tplForm.invalid" class="tos-btn-primary w-full justify-center">
                  Save Branded Template
                </button>
              </form>
            </section>

            <!-- Real-Time Proportional WYSIWYG Preview matching PDF layout -->
            <section class="min-w-0 lg:col-span-7 tos-card p-5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-base font-bold text-[#14243A]">3. Live Certificate Preview ({{ tplForm.getRawValue().orientation }})</h2>
                <span class="text-[11px] font-semibold text-[#64748B]">Matches PDFBox Print Output</span>
              </div>

              <div class="flex justify-center bg-slate-100 rounded-xl p-2.5 sm:p-4 overflow-x-auto">
                <div
                  class="relative shadow-xl overflow-hidden transition-all"
                  [class]="tplForm.getRawValue().orientation === 'PORTRAIT' ? 'w-full max-w-[440px] aspect-[210/297]' : 'w-full aspect-[297/210] min-h-[340px]'"
                  [style.backgroundColor]="layout.backgroundColor || '#FCFDFE'"
                  [style.fontFamily]="previewFontCss()"
                  [style.border]="
                    layout.borderThickness > 0
                      ? layout.borderThickness + 'px solid ' + (activeType() === 'WINNER' ? tplForm.getRawValue().accentColor : activeType() === 'RUNNER_UP' ? tplForm.getRawValue().primaryColor : '#CBD5E1')
                      : '1px solid #E2E8F0'
                  "
                >
                  @if (bgImagePreviewUrl()) {
                    <img
                      [src]="bgImagePreviewUrl()"
                      alt="Certificate background"
                      class="pointer-events-none absolute inset-0 h-full w-full"
                      [style.opacity]="tplForm.getRawValue().backgroundOpacity"
                      [style.objectFit]="layout.backgroundFit === 'CONTAIN' ? 'contain' : layout.backgroundFit === 'CENTER' ? 'scale-down' : 'cover'"
                    />
                  }

                  <!-- Distinct Top / Side Decoration per Type -->
                  @if (activeType() === 'WINNER') {
                    <div class="absolute top-0 left-0 right-0 h-3 z-10" [style.backgroundColor]="tplForm.getRawValue().primaryColor"></div>
                  } @else if (activeType() === 'RUNNER_UP') {
                    <div class="absolute top-0 left-0 right-0 h-2.5 bg-slate-200 z-10"></div>
                  } @else {
                    <div class="absolute top-0 bottom-0 left-0 w-3 z-10" [style.backgroundColor]="tplForm.getRawValue().primaryColor"></div>
                    <div class="absolute top-0 bottom-0 left-3 w-1 z-10" [style.backgroundColor]="tplForm.getRawValue().accentColor"></div>
                  }

                  <!-- Header Logos & Org Name -->
                  <div
                    class="relative z-10 px-6 flex items-start justify-between gap-3"
                    [style.paddingTop.%]="Math.max(4, layout.headerYPct * 0.45)"
                  >
                    <div
                      class="rounded-lg border border-slate-200 bg-white/90 flex items-center justify-center overflow-hidden shrink-0"
                      [style.width.px]="layout.logoSize"
                      [style.height.px]="layout.logoSize"
                    >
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
                    <div
                      class="rounded-lg border border-slate-200 bg-white/90 flex items-center justify-center overflow-hidden shrink-0"
                      [style.width.px]="layout.logoSize"
                      [style.height.px]="layout.logoSize"
                    >
                      @if (tourneyLogoPreviewUrl()) {
                        <img [src]="tourneyLogoPreviewUrl()" alt="Tournament logo" class="h-full w-full object-contain" />
                      } @else {
                        <span class="text-base" aria-hidden="true">🏸</span>
                      }
                    </div>
                  </div>

                  <!-- Center Title, Subtitle & Recipient Positioned Dynamically -->
                  <div
                    class="relative z-10 px-6 flex flex-wrap items-center gap-4"
                    [style.marginTop.px]="Math.max(4, (layout.titleYPct - 18) * 3)"
                    [class]="
                      tplForm.getRawValue().textAlignment === 'LEFT'
                        ? 'text-left justify-start'
                        : tplForm.getRawValue().textAlignment === 'RIGHT'
                          ? 'text-right justify-end'
                          : 'text-center justify-center'
                    "
                  >
                    <div class="flex-1 min-w-[200px] space-y-1.5">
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
                      <h3
                        [style.fontSize.px]="layout.titleFontSize"
                        [style.fontWeight]="layout.fontWeight === 'NORMAL' ? '400' : '800'"
                        [style.color]="layout.titleColor || '#172033'"
                        [style.letterSpacing.px]="layout.letterSpacing"
                      >
                        {{ resolvedPreviewTitle() }}
                      </h3>
                      <p
                        [style.fontSize.px]="layout.subtitleFontSize"
                        [style.color]="layout.subtitleColor || '#64748B'"
                        [style.lineHeight]="layout.lineHeight"
                      >
                        {{ resolvedPreviewSubtitle() }}
                      </p>
                      <p
                        class="pt-1.5"
                        [style.fontSize.px]="layout.recipientFontSize"
                        [style.fontWeight]="layout.fontWeight === 'NORMAL' ? '500' : '800'"
                        [style.color]="layout.recipientColor || tplForm.getRawValue().primaryColor"
                        [style.letterSpacing.px]="layout.letterSpacing"
                      >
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
                      <div
                        class="rounded-xl border-2 overflow-hidden bg-slate-100 flex items-center justify-center shrink-0 mx-auto"
                        [style.width.px]="layout.photoWidth"
                        [style.height.px]="layout.photoWidth"
                        [style.borderColor]="tplForm.getRawValue().accentColor"
                      >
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

                  <!-- Positioned Signatures & QR Strip matching exact X%/Y% -->
                  <div
                    class="absolute inset-x-0 bottom-3 z-10 h-24 pointer-events-none"
                  >
                    <!-- Signatory 1 -->
                    <div
                      class="absolute bottom-2 -translate-x-1/2 text-center w-36"
                      [style.left.%]="layout.sig1XPct"
                    >
                      @if (sig1PreviewUrl()) {
                        <img
                          [src]="sig1PreviewUrl()"
                          alt="Signatory 1 signature"
                          class="mx-auto mb-1 object-contain"
                          [style.width.px]="layout.sig1Width"
                          [style.height.px]="layout.sig1Height"
                        />
                      }
                      <div class="border-t border-slate-400 pt-1 text-xs font-bold text-[#172033]">
                        {{ tplForm.getRawValue().directorLabel }}
                      </div>
                      <p class="text-[10px] text-[#64748B]">{{ tplForm.getRawValue().directorDesignation }}</p>
                    </div>

                    <!-- QR Code -->
                    <div
                      class="absolute bottom-1 -translate-x-1/2 flex flex-col items-center justify-center"
                      [style.left.%]="layout.qrXPct"
                    >
                      @if (tplForm.getRawValue().showQr) {
                        <div class="h-11 w-11 rounded border border-slate-300 bg-white flex items-center justify-center text-[9px] font-mono font-bold text-[#14243A]">
                          QR
                        </div>
                      }
                      <span class="text-[9px] font-mono text-[#64748B] pt-0.5">{{ previewCertCode() }}</span>
                    </div>

                    <!-- Signatory 2 -->
                    <div
                      class="absolute bottom-2 -translate-x-1/2 text-center w-36"
                      [style.left.%]="layout.sig2XPct"
                    >
                      @if (sig2PreviewUrl()) {
                        <img
                          [src]="sig2PreviewUrl()"
                          alt="Signatory 2 signature"
                          class="mx-auto mb-1 object-contain"
                          [style.width.px]="layout.sig2Width"
                          [style.height.px]="layout.sig2Height"
                        />
                      }
                      <div class="border-t border-slate-400 pt-1 text-xs font-bold text-[#172033]">
                        {{ tplForm.getRawValue().refereeLabel }}
                      </div>
                      <p class="text-[10px] text-[#64748B]">{{ tplForm.getRawValue().refereeDesignation }}</p>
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
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2.5">
                <h2 class="text-base font-bold text-[#14243A]">Issued Certificates ({{ w.certificates.length }})</h2>
                @if (w.certificates.length > 0) {
                  <span class="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    WhatsApp Shared: {{ sharedCertCount() }} / {{ w.certificates.length }}
                  </span>
                }
              </div>
              @if (w.certificates.length > 0) {
                <div class="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    class="rounded-md px-2.5 py-1 cursor-pointer transition-colors"
                    [class]="shareFilter() === 'ALL' ? 'bg-white text-[#14243A] shadow-xs' : 'text-[#64748B] hover:text-[#14243A]'"
                    (click)="shareFilter.set('ALL')"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    class="rounded-md px-2.5 py-1 cursor-pointer transition-colors"
                    [class]="shareFilter() === 'NOT_SHARED' ? 'bg-white text-[#14243A] shadow-xs' : 'text-[#64748B] hover:text-[#14243A]'"
                    (click)="shareFilter.set('NOT_SHARED')"
                  >
                    Not Shared
                  </button>
                  <button
                    type="button"
                    class="rounded-md px-2.5 py-1 cursor-pointer transition-colors"
                    [class]="shareFilter() === 'SHARED' ? 'bg-white text-[#14243A] shadow-xs' : 'text-[#64748B] hover:text-[#14243A]'"
                    (click)="shareFilter.set('SHARED')"
                  >
                    Shared
                  </button>
                </div>
              }
            </div>

            @if (pendingShareCert(); as ps) {
              <div class="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div class="space-y-0.5">
                  <p class="font-bold text-emerald-950">
                    WhatsApp opened for {{ ps.recipientName }}
                    @if (ps.recipientPhone) {
                      <span class="font-mono font-semibold text-emerald-800">({{ ps.recipientPhone }})</span>
                    }
                  </p>
                  <p class="text-[11px] text-emerald-800">
                    Once you hit Send in WhatsApp, click Confirm below so the row is marked as Shared Successfully.
                  </p>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    class="rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-3 py-1.5 font-bold cursor-pointer shadow-xs"
                    (click)="confirmWhatsappShared(ps, ps.lastSharedPhone || ps.recipientPhone || null)"
                  >
                    ✓ Mark Shared Successfully
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100 px-2.5 py-1.5 font-semibold cursor-pointer"
                    (click)="pendingShareCertId.set(null)"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            }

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
                    <th class="py-2 pr-3">WhatsApp &amp; Delivery</th>
                    <th class="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#F1F5F9]">
                  @for (c of filteredCertificates(); track c.id) {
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
                      <td class="py-2.5 pr-3">
                        <div class="space-y-1">
                          @if (c.recipientPhone) {
                            <p class="font-mono text-[11px] font-semibold text-[#334155]">{{ c.recipientPhone }}</p>
                          } @else {
                            <p class="text-[11px] italic text-[#94A3B8]">No phone on file</p>
                          }
                          @if (c.shareStatus === 'SHARED') {
                            <span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              ✓ Shared
                              @if (c.sharedAt) {
                                <span>· {{ c.sharedAt | date:'dd MMM, HH:mm' }}</span>
                              }
                              @if ((c.shareCount ?? 0) > 1) {
                                <span>({{ c.shareCount }}×)</span>
                              }
                            </span>
                          } @else if (c.shareStatus === 'WHATSAPP_OPENED') {
                            <div class="flex flex-wrap items-center gap-1.5">
                              <span class="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                ⏳ Opened
                              </span>
                              @if (c.status === 'ISSUED') {
                                <button
                                  type="button"
                                  class="rounded bg-[#16A34A] hover:bg-[#15803D] text-white px-2 py-0.5 text-[10px] font-bold cursor-pointer"
                                  (click)="confirmWhatsappShared(c, c.lastSharedPhone || c.recipientPhone || null)"
                                >
                                  Confirm Sent ✓
                                </button>
                              }
                            </div>
                          } @else {
                            <span class="text-[10px] font-medium text-[#64748B]">Not shared yet</span>
                          }
                        </div>
                      </td>
                      <td class="py-2.5 text-right whitespace-nowrap">
                        <div class="inline-flex flex-wrap items-center justify-end gap-2">
                          @if (c.status === 'ISSUED') {
                            <button
                              type="button"
                              class="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EB956] text-white px-2.5 py-1 text-[11px] font-bold shadow-xs cursor-pointer transition-colors"
                              [attr.aria-label]="'Share certificate via WhatsApp to ' + c.recipientName"
                              [attr.data-whatsapp-url]="whatsappShareUrl(c)"
                              [title]="c.recipientPhone ? 'Send directly to ' + c.recipientPhone + ' via WhatsApp' : 'Open WhatsApp to choose recipient'"
                              (click)="shareViaWhatsapp(c)"
                            >
                              <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true">
                                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2m5.82 14.01c-.24.68-1.41 1.3-1.95 1.38-.52.08-1.18.11-1.91-.12-.44-.14-1.01-.33-1.74-.64-3.06-1.32-5.06-4.41-5.21-4.62-.15-.21-1.24-1.65-1.24-3.15s.78-2.24 1.06-2.55c.28-.31.61-.39.81-.39.2 0 .41 0 .59.01.19.01.44-.07.69.53.26.62.88 2.15.96 2.31.08.16.13.35.02.56-.1.21-.15.34-.3.52-.15.18-.32.4-.46.54-.15.15-.31.32-.13.63.18.31.8 1.32 1.72 2.14 1.18 1.05 2.18 1.38 2.49 1.54.31.15.49.13.67-.08.18-.21.77-.9.98-1.21.21-.31.42-.26.7-.15.28.1 1.79.84 2.1.99.31.15.51.23.59.36.08.13.08.76-.16 1.44Z"/>
                              </svg>
                              <span>{{ c.shareStatus === 'SHARED' ? 'Resend' : 'WhatsApp' }}</span>
                            </button>
                            @if ((c.recipientContacts?.length ?? 0) > 1 && c.recipientContacts?.[1]?.whatsappDigits) {
                              <button
                                type="button"
                                class="rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-2 py-1 text-[10px] font-bold cursor-pointer"
                                [title]="'Share to partner: ' + c.recipientContacts![1].fullName + ' (' + c.recipientContacts![1].phone + ')'"
                                (click)="shareViaWhatsapp(c, c.recipientContacts![1])"
                              >
                                Partner WA
                              </button>
                            }
                            @if (supportsNativeFileShare()) {
                              <button
                                type="button"
                                class="rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#14243A] px-2 py-1 text-[11px] font-semibold cursor-pointer"
                                title="Share PDF file directly using mobile/device share sheet"
                                (click)="sharePdfFileNative(c)"
                              >
                                📤 Share PDF
                              </button>
                            }
                          }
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
                        </div>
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
  protected readonly pendingShareCertId = signal<string | null>(null);
  protected readonly shareFilter = signal<'ALL' | 'NOT_SHARED' | 'SHARED'>('ALL');
  protected readonly sharedCertCount = computed(() =>
    (this.ws()?.certificates ?? []).filter((c) => c.status === 'ISSUED' && c.shareStatus === 'SHARED').length,
  );
  protected readonly pendingShareCert = computed(() => {
    const pid = this.pendingShareCertId();
    if (!pid) return null;
    return (this.ws()?.certificates ?? []).find((c) => c.id === pid && c.shareStatus !== 'SHARED') ?? null;
  });
  protected readonly filteredCertificates = computed(() => {
    const list = this.ws()?.certificates ?? [];
    const f = this.shareFilter();
    if (f === 'SHARED') return list.filter((c) => c.shareStatus === 'SHARED');
    if (f === 'NOT_SHARED') return list.filter((c) => c.shareStatus !== 'SHARED');
    return list;
  });

  protected readonly studioTab = signal<StudioTab>('CONTENT');
  protected readonly studioTabs: { id: StudioTab; label: string }[] = [
    { id: 'CONTENT', label: 'Text & Signatories' },
    { id: 'MEDIA', label: 'Signatures & BG' },
    { id: 'TYPOGRAPHY', label: 'Typography & Colors' },
    { id: 'LAYOUT', label: 'Positions' },
    { id: 'LIBRARY', label: 'Saved Library' },
  ];
  protected readonly Math = Math;
  protected layout: CertificateLayoutConfig = defaultLayout();
  protected clearFlags = {
    orgLogo: false,
    tournamentLogo: false,
    sig1: false,
    sig2: false,
    bgImage: false,
  };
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
    signature1AssetId: [''],
    signature2AssetId: [''],
    backgroundImageAssetId: [''],
    backgroundOpacity: [0.18],
    orgReusable: [false],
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

  protected readonly orgLogoAssetIdSig = signal('');
  protected readonly tourneyLogoAssetIdSig = signal('');
  protected readonly sig1AssetIdSig = signal('');
  protected readonly sig2AssetIdSig = signal('');
  protected readonly bgImageAssetIdSig = signal('');

  protected readonly orgLogoPreviewUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    const aid = this.orgLogoAssetIdSig() || (!this.clearFlags.orgLogo ? this.ws()?.defaultOrgLogoAssetId : '');
    return orgId && tid && aid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/assets/${aid}` : null;
  });

  protected readonly tourneyLogoPreviewUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    const aid = this.tourneyLogoAssetIdSig();
    return orgId && tid && aid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/assets/${aid}` : null;
  });

  protected readonly sig1PreviewUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    const aid = this.sig1AssetIdSig();
    return orgId && tid && aid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/assets/${aid}` : null;
  });

  protected readonly sig2PreviewUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    const aid = this.sig2AssetIdSig();
    return orgId && tid && aid ? `/api/v1/organizations/${orgId}/tournaments/${tid}/certificates/assets/${aid}` : null;
  });

  protected readonly bgImagePreviewUrl = computed(() => {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    const aid = this.bgImageAssetIdSig();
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
        this.loadSavedTemplate(data.templates[0]);
      } else if (data.defaultOrgLogoAssetId) {
        this.tplForm.patchValue({ orgLogoAssetId: data.defaultOrgLogoAssetId });
        this.orgLogoAssetIdSig.set(data.defaultOrgLogoAssetId);
      }
    });
  }

  protected loadSavedTemplate(t: CertificateTemplateDto): void {
    this.activeType.set((t.templateType as CertTypeTab) || 'WINNER');
    this.clearFlags = { orgLogo: false, tournamentLogo: false, sig1: false, sig2: false, bgImage: false };
    this.orgLogoAssetIdSig.set(t.orgLogoAssetId ?? '');
    this.tourneyLogoAssetIdSig.set(t.tournamentLogoAssetId ?? '');
    this.sig1AssetIdSig.set(t.signature1AssetId ?? '');
    this.sig2AssetIdSig.set(t.signature2AssetId ?? '');
    this.bgImageAssetIdSig.set(t.backgroundImageAssetId ?? '');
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
      orgLogoAssetId: t.orgLogoAssetId ?? '',
      tournamentLogoAssetId: t.tournamentLogoAssetId ?? '',
      signature1AssetId: t.signature1AssetId ?? '',
      signature2AssetId: t.signature2AssetId ?? '',
      backgroundImageAssetId: t.backgroundImageAssetId ?? '',
      backgroundOpacity: t.backgroundOpacity ?? 0.18,
      orgReusable: t.orgReusable ?? false,
      showQr: t.showQr,
      includePlayerPhoto: t.includePlayerPhoto ?? true,
    });
    this.layout = this.parseLayout(t.layoutConfigJson, t.primaryColor, t.accentColor);
  }

  protected selectType(type: CertTypeTab): void {
    this.activeType.set(type);
    const saved = this.ws()?.templates.find((t) => t.templateType === type);
    if (saved) {
      this.loadSavedTemplate(saved);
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
    this.layout.recipientColor = p.primaryColor;
    this.layout.borderColor = p.accentColor;
  }

  protected resetLayoutDefaults(): void {
    this.layout = defaultLayout();
    this.toast.show({ title: 'Certificate layout coordinates reset to default.', tone: 'info' });
  }

  protected insertPlaceholder(ph: string): void {
    const cur = this.tplForm.getRawValue().subtitleText;
    this.tplForm.patchValue({ subtitleText: `${cur} ${ph}`.trim() });
  }

  protected setColor(control: 'primaryColor' | 'accentColor', ev: Event): void {
    const val = (ev.target as HTMLInputElement).value;
    this.tplForm.patchValue({ [control]: val });
    if (control === 'primaryColor') this.layout.recipientColor = val;
    if (control === 'accentColor') this.layout.borderColor = val;
  }

  protected onUploadBrandAsset(
    kind: 'ORG_LOGO' | 'TOURNAMENT_LOGO' | 'SIGNATURE_1' | 'SIGNATURE_2' | 'BACKGROUND_IMAGE',
    ev: Event,
  ): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!file || !orgId || !tid) return;
    this.api.uploadCertificateAsset(orgId, tid, kind, file).subscribe({
      next: (res) => {
        if (kind === 'ORG_LOGO') {
          this.tplForm.patchValue({ orgLogoAssetId: res.assetId });
          this.orgLogoAssetIdSig.set(res.assetId);
          this.clearFlags.orgLogo = false;
          this.orgLogoName.set(res.filename);
        } else if (kind === 'TOURNAMENT_LOGO') {
          this.tplForm.patchValue({ tournamentLogoAssetId: res.assetId });
          this.tourneyLogoAssetIdSig.set(res.assetId);
          this.clearFlags.tournamentLogo = false;
          this.tourneyLogoName.set(res.filename);
        } else if (kind === 'SIGNATURE_1') {
          this.tplForm.patchValue({ signature1AssetId: res.assetId });
          this.sig1AssetIdSig.set(res.assetId);
          this.clearFlags.sig1 = false;
        } else if (kind === 'SIGNATURE_2') {
          this.tplForm.patchValue({ signature2AssetId: res.assetId });
          this.sig2AssetIdSig.set(res.assetId);
          this.clearFlags.sig2 = false;
        } else {
          this.tplForm.patchValue({ backgroundImageAssetId: res.assetId });
          this.bgImageAssetIdSig.set(res.assetId);
          this.clearFlags.bgImage = false;
        }
        this.toast.show({ title: `${res.filename} uploaded.`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Upload failed.', tone: 'error' }),
    });
  }

  protected clearAsset(kind: 'ORG_LOGO' | 'TOURNAMENT_LOGO' | 'SIGNATURE_1' | 'SIGNATURE_2' | 'BACKGROUND_IMAGE'): void {
    if (kind === 'ORG_LOGO') {
      this.tplForm.patchValue({ orgLogoAssetId: '' });
      this.orgLogoAssetIdSig.set('');
      this.clearFlags.orgLogo = true;
      this.orgLogoName.set('');
    } else if (kind === 'TOURNAMENT_LOGO') {
      this.tplForm.patchValue({ tournamentLogoAssetId: '' });
      this.tourneyLogoAssetIdSig.set('');
      this.clearFlags.tournamentLogo = true;
      this.tourneyLogoName.set('');
    } else if (kind === 'SIGNATURE_1') {
      this.tplForm.patchValue({ signature1AssetId: '' });
      this.sig1AssetIdSig.set('');
      this.clearFlags.sig1 = true;
    } else if (kind === 'SIGNATURE_2') {
      this.tplForm.patchValue({ signature2AssetId: '' });
      this.sig2AssetIdSig.set('');
      this.clearFlags.sig2 = true;
    } else {
      this.tplForm.patchValue({ backgroundImageAssetId: '' });
      this.bgImageAssetIdSig.set('');
      this.clearFlags.bgImage = true;
    }
  }

  protected applyOrgReusableTemplate(sourceId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid) return;
    this.api.applyReusableTemplate(orgId, tid, sourceId).subscribe({
      next: (applied) => {
        this.toast.show({ title: `Template "${applied.name}" applied to tournament.`, tone: 'success' });
        this.api.getCertificates(orgId, tid).subscribe((d) => {
          this.ws.set(d);
          this.loadSavedTemplate(applied);
        });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Could not apply template.', tone: 'error' }),
    });
  }

  protected deleteSavedTemplate(t: CertificateTemplateDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid) return;
    this.api.deleteTemplate(orgId, tid, t.id).subscribe({
      next: () => {
        this.toast.show({ title: `Template "${t.name}" deleted.`, tone: 'info' });
        this.api.getCertificates(orgId, tid).subscribe((d) => this.ws.set(d));
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to delete template.', tone: 'error' }),
    });
  }

  private parseLayout(json: string | null | undefined, pri: string, acc: string): CertificateLayoutConfig {
    const base = { ...defaultLayout(), recipientColor: pri || '#14243A', borderColor: acc || '#D97706' };
    if (!json) return base;
    try {
      return { ...base, ...(JSON.parse(json) as Partial<CertificateLayoutConfig>) };
    } catch {
      return base;
    }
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
        signature1AssetId: raw.signature1AssetId || null,
        signature2AssetId: raw.signature2AssetId || null,
        backgroundImageAssetId: raw.backgroundImageAssetId || null,
        clearOrgLogo: this.clearFlags.orgLogo,
        clearTournamentLogo: this.clearFlags.tournamentLogo,
        clearSignature1: this.clearFlags.sig1,
        clearSignature2: this.clearFlags.sig2,
        clearBackgroundImage: this.clearFlags.bgImage,
        layoutConfigJson: JSON.stringify(this.layout),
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

  protected supportsNativeFileShare(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function';
  }

  protected whatsappShareUrl(cert: CertificateDto, contact?: { fullName: string; phone: string | null; whatsappDigits: string | null }): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4201';
    const w = this.ws();
    const verifyUrl = `${origin}/verify/${cert.verificationCode}`;
    const pdfDownloadUrl = `${origin}${this.api.publicPdfUrl(cert.verificationCode, true)}`;
    const playerName = contact?.fullName ?? cert.recipientName;
    const tourneyName = w?.tournamentName ?? 'the tournament';
    const categoryText = cert.categoryName ? ` (${cert.categoryName})` : '';
    const msg =
      `Congratulations ${playerName}! 🏆\n\n` +
      `Your official ScoreBracket certificate for ${cert.awardTitle}${categoryText} at ${tourneyName} has been issued.\n\n` +
      `Certificate ID: ${cert.verificationCode}\n` +
      `Verify & View: ${verifyUrl}\n` +
      `Download Official PDF: ${pdfDownloadUrl}`;

    const digits = contact?.whatsappDigits ?? cert.whatsappDigits;
    return digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  @HostListener('window:focus')
  protected onWindowFocusCheckShare(): void {
    const ps = this.pendingShareCert();
    if (ps) {
      this.toast.show({
        title: `Did you send ${ps.recipientName}'s certificate on WhatsApp? Click "Mark Shared Successfully" to log delivery.`,
        tone: 'info',
      });
    }
  }

  protected shareViaWhatsapp(
    cert: CertificateDto,
    contact?: { fullName: string; phone: string | null; whatsappDigits: string | null },
  ): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid) return;

    const targetPhone = contact?.phone ?? cert.recipientPhone ?? null;
    const url = this.whatsappShareUrl(cert, contact);
    this.pendingShareCertId.set(cert.id);

    if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    this.api
      .recordShare(orgId, tid, cert.id, {
        action: 'OPENED',
        channel: 'WHATSAPP_LINK',
        phone: targetPhone,
      })
      .subscribe({
        next: (updated) => this.ws.set(updated),
        error: () => {
          // Keep non-blocking; WhatsApp window was already triggered
        },
      });
  }

  protected confirmWhatsappShared(cert: CertificateDto, phone: string | null): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid) return;
    this.api
      .recordShare(orgId, tid, cert.id, {
        action: 'CONFIRMED',
        channel: 'WHATSAPP_LINK',
        phone,
      })
      .subscribe({
        next: (updated) => {
          this.ws.set(updated);
          if (this.pendingShareCertId() === cert.id) {
            this.pendingShareCertId.set(null);
          }
          this.toast.show({
            title: `Certificate ${cert.verificationCode} marked as shared via WhatsApp.`,
            tone: 'success',
          });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Could not record share status.', tone: 'error' }),
      });
  }

  protected async sharePdfFileNative(cert: CertificateDto): Promise<void> {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.ws()?.tournamentId;
    if (!orgId || !tid || !this.supportsNativeFileShare()) return;
    try {
      const response = await fetch(this.api.publicPdfUrl(cert.verificationCode, true));
      if (!response.ok) throw new Error('PDF fetch failed');
      const blob = await response.blob();
      const file = new File([blob], `certificate-${cert.verificationCode}.pdf`, { type: 'application/pdf' });
      if (!navigator.canShare({ files: [file] })) {
        this.shareViaWhatsapp(cert);
        return;
      }
      await navigator.share({
        title: `${cert.recipientName} — Official Certificate`,
        text: `Congratulations ${cert.recipientName}! Official certificate (${cert.verificationCode}) for ${cert.awardTitle}.`,
        files: [file],
      });
      this.api
        .recordShare(orgId, tid, cert.id, {
          action: 'CONFIRMED',
          channel: 'NATIVE_PDF_SHARE',
          phone: cert.recipientPhone ?? null,
        })
        .subscribe((updated) => {
          this.ws.set(updated);
          this.toast.show({ title: `PDF shared for ${cert.recipientName}.`, tone: 'success' });
        });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      this.shareViaWhatsapp(cert);
    }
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
      .replaceAll('{{ORGANIZATION_NAME}}', w?.organizationName ?? this.auth.activeOrganization()?.name ?? 'ScoreBracket Club')
      .replaceAll('{{TOURNAMENT_DATE}}', w?.tournamentDateText ?? '')
      .replaceAll('{{VENUE}}', w?.venueText ?? '')
      .replaceAll('{{CERTIFICATE_ID}}', this.previewCertCode())
      .replaceAll('{{ISSUE_DATE}}', new Date().toLocaleDateString('en-GB'));
  }
}
