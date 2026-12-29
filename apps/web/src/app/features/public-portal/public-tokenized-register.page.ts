import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CustomValueInput, DynamicFormFieldDto } from '../../core/players/player-registration.service';
import {
  MultiCategoryRegistrationResponse,
  PublicCategoryDto,
  PublicPortalApiService,
  PublicRegistrationResponse,
  TokenizedRegistrationPortalDto,
} from '../../core/public/public-portal.service';
import {
  DynamicFileSelection,
  DynamicFormFieldsRendererComponent,
} from '../../shared/ui/dynamic-form-fields-renderer.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-public-tokenized-register-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    TosBrandLogoComponent,
    TosStatusBadgeComponent,
    DynamicFormFieldsRendererComponent,
  ],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] text-[#0F172A]">
      <header class="bg-white border-b border-[#E2E8F0]">
        <div class="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <a routerLink="/"><app-tos-brand-logo theme="light" /></a>
          <div class="flex items-center gap-3 text-xs font-semibold">
            <a routerLink="/player/portal" class="text-[#0755FF] hover:underline">Track Entry</a>
          </div>
        </div>
      </header>

      <main class="max-w-4xl mx-auto px-3 sm:px-4 py-5 sm:py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5">
        @if (loading()) {
          <section class="tos-card p-8 text-center text-sm text-[#64748B]">Loading registration form…</section>
        } @else if (portal(); as p) {
          @if (!p.accessible || !p.tournament) {
            <section class="tos-card p-8 text-center space-y-3 border-amber-200 bg-amber-50/70">
              <div class="inline-block">
                <app-tos-status-badge [label]="p.blockCode || 'UNAVAILABLE'" tone="warning" />
              </div>
              <h1 class="text-xl font-bold text-[#0F172A]">Registration Link Unavailable</h1>
              <p class="text-sm text-[#475569] max-w-lg mx-auto">{{ p.blockMessage || 'This registration link has expired or been closed by the organizer.' }}</p>
              @if (p.tournament) {
                <p class="text-xs text-[#64748B]">Tournament: <strong>{{ p.tournament.name }}</strong> · {{ p.tournament.organizationName }}</p>
              }
            </section>
          } @else {
            <section class="relative overflow-hidden rounded-2xl bg-[#06182F] text-white p-5 sm:p-6 space-y-2 shadow-lg">
              <img
                src="/images/card-registration.webp"
                width="960"
                height="360"
                alt=""
                aria-hidden="true"
                class="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-2/3 object-cover object-center opacity-70"
              />
              <div
                aria-hidden="true"
                class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06182F] via-[#06182F]/90 to-[#06182F]/40"
              ></div>
              <div class="relative z-10 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-semibold text-[#22E3D1]">{{ p.tournament.organizationName }} · {{ p.tournament.level }}</span>
                  <app-tos-status-badge label="REGISTRATION OPEN" tone="success" />
                </div>
                <h1 class="text-xl sm:text-3xl font-black">{{ p.tournament.name }}</h1>
                <p class="text-xs text-slate-200">
                  📍 {{ p.tournament.venueName || 'Venue TBA' }}{{ p.tournament.city ? ', ' + p.tournament.city : '' }}
                  @if (p.tournament.startDate) { · 📅 {{ p.tournament.startDate }}{{ p.tournament.endDate ? ' – ' + p.tournament.endDate : '' }} }
                </p>
                @if (p.tournament.description) {
                  <p class="text-xs text-slate-300 leading-relaxed pt-1">{{ p.tournament.description }}</p>
                }
              </div>
            </section>

            @if (multiRegResult(); as mres) {
              <section class="tos-card p-6 space-y-4 border-emerald-200 bg-emerald-50/70">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 class="text-lg font-bold text-[#0F172A]">Multi-Category Registration Submitted!</h2>
                    <p class="text-xs text-[#475569]">Primary Code: <strong class="font-mono text-[#0755FF]">{{ mres.primaryRegistrationCode }}</strong> · Total Fee: <strong>{{ mres.totalAmountMinor === 0 ? 'FREE' : (mres.totalAmountMinor / 100).toFixed(0) + ' ' + mres.currency }}</strong></p>
                  </div>
                  <app-tos-status-badge [label]="mres.registrations.length + ' CATEGORIES'" tone="success" />
                </div>
                <div class="grid gap-3 sm:grid-cols-2">
                  @for (item of mres.registrations; track item.registrationCode) {
                    <div class="rounded-xl border border-emerald-200 bg-white p-3.5 flex items-center gap-3">
                      <img [src]="passQrUrl(item.registrationCode)" alt="QR Pass" class="w-20 h-20 rounded border border-[#E2E8F0] shrink-0" />
                      <div class="text-xs space-y-1 min-w-0">
                        <p class="font-bold text-[#0F172A] truncate">{{ item.categoryName }}</p>
                        <p class="font-mono text-[#0755FF] font-semibold">{{ item.registrationCode }}</p>
                        <p class="text-[#475569]">Status: <strong>{{ item.status }}</strong> · {{ item.paymentStatus }}</p>
                      </div>
                    </div>
                  }
                </div>
              </section>
            } @else if (regResult(); as res) {
              <section class="tos-card p-6 space-y-3 border-emerald-200 bg-emerald-50/70">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="text-lg font-bold text-[#0F172A]">Registration Submitted!</h2>
                  <app-tos-status-badge [label]="res.status" tone="success" />
                </div>
                <p class="text-sm text-[#334155]">
                  Save your registration code:
                  <strong class="font-mono text-[#0755FF] text-base">{{ res.registrationCode }}</strong>
                </p>
                <p class="text-xs text-[#64748B]">Payment Status: <strong>{{ res.paymentStatus }}</strong></p>

                <div class="rounded-xl border border-emerald-200 bg-white p-4 flex flex-wrap items-center gap-4">
                  <img
                    [src]="passQrUrl(res.registrationCode)"
                    alt="Player Venue Check-In QR Pass"
                    class="w-28 h-28 rounded border border-[#E2E8F0]"
                  />
                  <div class="text-xs space-y-1">
                    <p class="font-bold text-[#0F172A]">Your Venue Check-In QR Pass</p>
                    <p class="text-[#475569]">Show this QR code at the tournament check-in desk on match day for 1-second verification.</p>
                  </div>
                </div>

                @if (res.paymentOrderId && res.paymentStatus !== 'PAID' && res.paymentStatus !== 'NOT_REQUIRED') {
                  <button type="button" class="tos-btn-primary px-4 py-2.5 text-xs cursor-pointer" (click)="paySandbox(res)">
                    Complete Sandbox Entry Fee ({{ (res.amountMinor / 100).toFixed(0) }} {{ res.currency }})
                  </button>
                }
              </section>
            } @else {
              <section class="tos-card p-5 sm:p-6 space-y-5">
                <div>
                  <h2 class="text-lg font-bold text-[#0F172A]">Player Registration Form</h2>
                  <p class="text-xs text-[#64748B]">Select a competition category and complete all required fields.</p>
                  @if (p.tournament.ruleSummaryText; as rs) {
                    <p class="mt-2 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1.5 text-[11px] font-medium text-[#1E40AF]">
                      {{ rs }}
                    </p>
                  }
                </div>

                <form [formGroup]="regForm" (ngSubmit)="submit()" class="space-y-5 text-sm">
                  <!-- CARD 1: COMPETITION CATEGORIES (Slate / Indigo Card) -->
                  <div class="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-[#F8FAFC] via-white to-indigo-50/70 p-4 sm:p-5 space-y-3.5 shadow-sm">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <span class="rounded-full bg-[#14243A] text-white px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase">Step 1</span>
                        <h3 class="text-sm font-bold text-[#0F172A]">Select Competition Categories *</h3>
                      </div>
                      <span class="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                        {{ selectedCategoryIds().length }} selected
                        @if (p.tournament.categoryLimitRule?.enabled && p.tournament.categoryLimitRule?.maxCategoriesPerPlayer; as maxCap) {
                          / Max {{ maxCap }}
                        }
                      </span>
                    </div>

                    @if (availableFormatFilters().length > 1) {
                      <div class="space-y-1.5">
                        <span class="block text-[11px] font-semibold text-[#475569]">Filter by Badminton Game Format</span>
                        <div class="flex flex-wrap gap-1.5">
                          @for (ff of availableFormatFilters(); track ff.key) {
                            <button
                              type="button"
                              class="rounded-full px-3.5 py-2 min-h-[44px] sm:min-h-0 sm:py-1 text-xs font-bold border transition-colors cursor-pointer"
                              [class]="selectedFormatFilter() === ff.key ? 'bg-[#14243A] text-white border-[#14243A]' : 'bg-white text-[#475569] border-slate-300 hover:border-[#2563EB]'"
                              (click)="selectFormatFilter(ff.key)"
                            >
                              {{ ff.label }}
                            </button>
                          }
                        </div>
                      </div>
                    }

                    <div class="grid gap-2.5 sm:grid-cols-2">
                      @for (c of filteredCategories(); track c.id) {
                        <label
                          class="rounded-xl border p-3 flex items-start gap-2.5 cursor-pointer transition-colors text-xs"
                          [class]="isCategorySelected(c.id) ? 'border-[#2563EB] bg-white shadow-sm ring-1 ring-[#2563EB]/25' : (categoryBlockReason(c.id) ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed' : 'border-[#E2E8F0] bg-white/90 hover:border-[#94A3B8]')"
                        >
                          <input
                            type="checkbox"
                            class="mt-0.5"
                            [checked]="isCategorySelected(c.id)"
                            [disabled]="!isCategorySelected(c.id) && !!categoryBlockReason(c.id)"
                            (change)="toggleCategorySelection(c, $any($event.target).checked)"
                          />
                          <div class="min-w-0 flex-1 space-y-0.5">
                            <div class="flex items-center justify-between gap-2">
                              <span class="font-bold text-[#0F172A] truncate">{{ c.name }}{{ c.subcategory ? ' — ' + c.subcategory : '' }}</span>
                              <span class="font-semibold text-[#0755FF] shrink-0">
                                {{ c.entryFeeMinor === 0 ? 'FREE' : (c.entryFeeMinor / 100).toFixed(0) + ' ' + c.currency }}
                              </span>
                            </div>
                            <p class="text-[11px] text-[#64748B]">
                              {{ gameFormatBadge(c) }} · {{ c.registeredCount }}/{{ c.maxEntries }} filled
                            </p>
                            @if (eligibilityNote(c); as note) {
                              <p class="text-[10px] text-[#475569]">{{ note }}</p>
                            }
                            @if (!isCategorySelected(c.id) && categoryBlockReason(c.id); as blk) {
                              <p class="text-[10px] font-semibold text-[#B91C1C]">{{ blk }}</p>
                            }
                          </div>
                        </label>
                      }
                    </div>
                  </div>

                  <!-- CARD 2: PRIMARY PLAYER DETAILS + CUSTOM ORGANIZATION FIELDS IN ONE UNIFIED BLUE CARD -->
                  <div class="rounded-2xl border-2 border-[#93C5FD] bg-gradient-to-br from-[#EFF6FF]/90 via-[#F8FBFF] to-[#E0F2FE]/60 p-4 sm:p-5 space-y-4 shadow-sm">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/80 pb-3">
                      <div class="flex items-center gap-2.5">
                        <span class="rounded-full bg-[#2563EB] text-white px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase">Player 1</span>
                        <div>
                          <h3 class="text-sm font-bold text-[#0F172A]">Primary Player Details (You)</h3>
                          <p class="text-[11px] text-[#475569]">Complete your personal contact info and all organization registration fields in this section.</p>
                        </div>
                      </div>
                    </div>

                    <div class="grid gap-3.5 sm:grid-cols-2">
                      <div>
                        <label for="tok-name" class="block text-xs font-semibold text-[#1E293B] mb-1">Full Name *</label>
                        <input id="tok-name" type="text" formControlName="fullName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="tok-email" class="block text-xs font-semibold text-[#1E293B] mb-1">Email Address *</label>
                        <input id="tok-email" type="email" formControlName="email" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="tok-phone" class="block text-xs font-semibold text-[#1E293B] mb-1">Mobile Number *</label>
                        <input id="tok-phone" type="tel" formControlName="phone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="+91 98XXXXXXXX" />
                      </div>
                      <div>
                        <label for="tok-dob" class="block text-xs font-semibold text-[#1E293B] mb-1">Date of Birth</label>
                        <input id="tok-dob" type="date" formControlName="dateOfBirth" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="tok-gender" class="block text-xs font-semibold text-[#1E293B] mb-1">Gender *</label>
                        <select id="tok-gender" formControlName="gender" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                          <option value="MALE">Male</option>
                          <option value="FEMALE">Female</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </div>
                      <div>
                        <label for="tok-club" class="block text-xs font-semibold text-[#1E293B] mb-1">Club / Organization / Unit</label>
                        <input id="tok-club" type="text" formControlName="clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                    </div>

                    @if (isMinorDob()) {
                      <div class="rounded-xl border border-amber-300 bg-amber-50 p-3.5 grid gap-3 sm:grid-cols-2">
                        <div>
                          <label for="tok-gname" class="block text-xs font-semibold text-[#334155] mb-1">Parent / Guardian Name *</label>
                          <input id="tok-gname" type="text" formControlName="guardianName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label for="tok-gphone" class="block text-xs font-semibold text-[#334155] mb-1">Guardian Phone *</label>
                          <input id="tok-gphone" type="tel" formControlName="guardianPhone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                        </div>
                      </div>
                    }

                    @if (activeDynamicFields().length > 0) {
                      <div class="border-t border-blue-200/80 pt-4 space-y-2.5">
                        <p class="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                          Organization &amp; Custom Registration Fields
                        </p>
                        <app-dynamic-form-fields-renderer
                          [fields]="activeDynamicFields()"
                          [values]="customValues"
                          (valuesChange)="customValues = $event"
                          [uploadingFieldKey]="uploadingFieldKey()"
                          [gridLayout]="true"
                          (fileSelected)="uploadFile($event)"
                          idPrefix="pubdyn_"
                        />
                      </div>
                    }
                  </div>

                  <!-- CARD 3+: DOUBLES & MIXED DOUBLES PARTNER CARDS (Distinct Teal / Amber Cards) -->
                  @for (dCat of selectedDoublesCategories(); track dCat.id) {
                    <div
                      class="rounded-2xl border-2 p-4 sm:p-5 space-y-3.5 shadow-sm"
                      [class]="isCategoryMixed(dCat) ? 'border-amber-300 bg-gradient-to-br from-amber-50/90 via-[#FFFDF7] to-orange-50/65' : 'border-teal-300 bg-gradient-to-br from-teal-50/90 via-[#F6FEFC] to-emerald-50/70'"
                    >
                      <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3" [class]="isCategoryMixed(dCat) ? 'border-amber-200' : 'border-teal-200'">
                        <div class="flex items-start gap-2.5">
                          <span
                            class="rounded-full text-white px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase shrink-0 mt-0.5"
                            [class]="isCategoryMixed(dCat) ? 'bg-[#D97706]' : 'bg-[#0D9488]'"
                          >
                            {{ isCategoryMixed(dCat) ? 'Mixed Partner' : 'Doubles Partner' }}
                          </span>
                          <div>
                            <p class="text-sm font-bold text-[#0F172A]">
                              {{ dCat.name }} — {{ isCategoryMixed(dCat) ? 'Mixed Doubles Partner Details (1 Male + 1 Female Required)' : 'Doubles Partner & Team Details' }}
                            </p>
                            <p class="text-[11px] text-[#475569]">Enter Player 2's identity and workplace details for {{ dCat.name }}.</p>
                          </div>
                        </div>
                        <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer" [class]="isCategoryMixed(dCat) ? 'text-[#B45309]' : 'text-[#0F766E]'">
                          <input
                            type="checkbox"
                            [checked]="getPartnerDraft(dCat.id).partnerWanted"
                            (change)="updatePartnerDraft(dCat.id, { partnerWanted: $any($event.target).checked })"
                          />
                          <span>Need a partner</span>
                        </label>
                      </div>
                      @if (getPartnerDraft(dCat.id).partnerWanted) {
                        <div>
                          <label [for]="'pnotes-' + dCat.id" class="block text-xs font-semibold text-[#334155] mb-1">Partner Preference / Skill Note</label>
                          <input
                            [id]="'pnotes-' + dCat.id"
                            type="text"
                            [ngModel]="getPartnerDraft(dCat.id).partnerNotes"
                            [ngModelOptions]="{ standalone: true }"
                            (ngModelChange)="updatePartnerDraft(dCat.id, { partnerNotes: $event })"
                            class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                            placeholder="e.g. Looking for intermediate partner"
                          />
                        </div>
                      } @else {
                        <div>
                          <label [for]="'tname-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Team Name (Optional)</label>
                          <input
                            [id]="'tname-' + dCat.id"
                            type="text"
                            [ngModel]="getPartnerDraft(dCat.id).teamName"
                            [ngModelOptions]="{ standalone: true }"
                            (ngModelChange)="updatePartnerDraft(dCat.id, { teamName: $event })"
                            class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                            placeholder="e.g. Indore Strikers"
                          />
                        </div>
                        <div class="grid gap-3.5 sm:grid-cols-2">
                          <div>
                            <label [for]="'pname-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Full Name *</label>
                            <input
                              [id]="'pname-' + dCat.id"
                              type="text"
                              [ngModel]="getPartnerDraft(dCat.id).partnerFullName"
                              [ngModelOptions]="{ standalone: true }"
                              (ngModelChange)="updatePartnerDraft(dCat.id, { partnerFullName: $event })"
                              class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label [for]="'pemail-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Email *</label>
                            <input
                              [id]="'pemail-' + dCat.id"
                              type="email"
                              [ngModel]="getPartnerDraft(dCat.id).partnerEmail"
                              [ngModelOptions]="{ standalone: true }"
                              (ngModelChange)="updatePartnerDraft(dCat.id, { partnerEmail: $event })"
                              class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label [for]="'pphone-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Phone</label>
                            <input
                              [id]="'pphone-' + dCat.id"
                              type="tel"
                              [ngModel]="getPartnerDraft(dCat.id).partnerPhone"
                              [ngModelOptions]="{ standalone: true }"
                              (ngModelChange)="updatePartnerDraft(dCat.id, { partnerPhone: $event })"
                              class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label [for]="'pgender-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Gender *</label>
                            <select
                              [id]="'pgender-' + dCat.id"
                              [ngModel]="getPartnerDraft(dCat.id).partnerGender"
                              [ngModelOptions]="{ standalone: true }"
                              (ngModelChange)="updatePartnerDraft(dCat.id, { partnerGender: $event })"
                              class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                            >
                              <option value="MALE">Male</option>
                              <option value="FEMALE">Female</option>
                            </select>
                          </div>
                        </div>

                        <!-- Partner Work / Organization Details -->
                        <div class="border-t pt-3.5 space-y-2.5" [class]="isCategoryMixed(dCat) ? 'border-amber-200/80' : 'border-teal-200/80'">
                          <p class="text-[11px] font-bold uppercase tracking-wider" [class]="isCategoryMixed(dCat) ? 'text-[#B45309]' : 'text-[#0F766E]'">
                            Partner Workplace &amp; Posting Details
                          </p>
                          <div class="grid gap-3.5 sm:grid-cols-2">
                            <div>
                              <label [for]="'pemp-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Employee Number</label>
                              <input
                                [id]="'pemp-' + dCat.id"
                                type="text"
                                [ngModel]="getPartnerDraft(dCat.id).partnerEmployeeNumber"
                                [ngModelOptions]="{ standalone: true }"
                                (ngModelChange)="updatePartnerDraft(dCat.id, { partnerEmployeeNumber: $event })"
                                class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                placeholder="e.g. EMP-2045"
                              />
                            </div>
                            <div>
                              <label [for]="'pdesig-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Designation</label>
                              <input
                                [id]="'pdesig-' + dCat.id"
                                type="text"
                                [ngModel]="getPartnerDraft(dCat.id).partnerDesignation"
                                [ngModelOptions]="{ standalone: true }"
                                (ngModelChange)="updatePartnerDraft(dCat.id, { partnerDesignation: $event })"
                                class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                placeholder="e.g. Senior Engineer"
                              />
                            </div>
                            <div>
                              <label [for]="'ppost-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Place of Posting</label>
                              <input
                                [id]="'ppost-' + dCat.id"
                                type="text"
                                [ngModel]="getPartnerDraft(dCat.id).partnerPlaceOfPosting"
                                [ngModelOptions]="{ standalone: true }"
                                (ngModelChange)="updatePartnerDraft(dCat.id, { partnerPlaceOfPosting: $event })"
                                class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                placeholder="e.g. Mumbai HQ / Indore Plant"
                              />
                            </div>
                            @if (departmentField(); as deptField) {
                              <div>
                                <label [for]="'pdept-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner {{ deptField.label }}</label>
                                @if (parseFieldOptions(deptField.optionsJson).length > 0) {
                                  <select
                                    [id]="'pdept-' + dCat.id"
                                    [ngModel]="getPartnerDraft(dCat.id).partnerDepartmentName"
                                    [ngModelOptions]="{ standalone: true }"
                                    (ngModelChange)="updatePartnerDraft(dCat.id, { partnerDepartmentName: $event })"
                                    class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                  >
                                    <option value="">Select {{ deptField.label }}…</option>
                                    @for (opt of parseFieldOptions(deptField.optionsJson); track opt) {
                                      <option [value]="opt">{{ opt }}</option>
                                    }
                                  </select>
                                } @else {
                                  <input
                                    [id]="'pdept-' + dCat.id"
                                    type="text"
                                    [ngModel]="getPartnerDraft(dCat.id).partnerDepartmentName"
                                    [ngModelOptions]="{ standalone: true }"
                                    (ngModelChange)="updatePartnerDraft(dCat.id, { partnerDepartmentName: $event })"
                                    class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                    [placeholder]="deptField.placeholder || 'Department Name'"
                                  />
                                }
                              </div>
                            }
                          </div>
                        </div>

                        @if (mixedGenderWarningFor(dCat); as mgw) {
                          <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                            {{ mgw }}
                          </div>
                        }
                      }
                    </div>
                  }

                  @if (totalSelectedFeeMinor() > 0) {
                    <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div>
                        <p class="text-xs font-bold text-[#0F172A]">Total Entry Fee: {{ (totalSelectedFeeMinor() / 100).toFixed(0) }} {{ selectedCurrency() }}</p>
                        <p class="text-[11px] text-[#64748B]">Have a promo / waiver coupon? Enter it below.</p>
                      </div>
                      <input id="tok-coupon" type="text" formControlName="couponCode" class="w-full sm:w-52 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-mono uppercase" placeholder="EXPLORE100" />
                    </div>
                  }

                  @if (submitError()) {
                    <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#B91C1C]">
                      {{ submitError() }}
                    </div>
                  }

                  <button type="submit" [disabled]="regForm.invalid || selectedCategoryIds().length === 0 || busy() || !!uploadingFieldKey() || !!anyMixedGenderWarning()" class="tos-btn-primary w-full sm:w-auto px-6 py-3 text-sm justify-center cursor-pointer">
                    {{ busy() ? 'Submitting Registration…' : (selectedCategoryIds().length > 1 ? 'Register for ' + selectedCategoryIds().length + ' Categories' : 'Complete Registration') }}
                  </button>
                </form>
              </section>
            }
          }
        }
      </main>
    </div>
  `,
})
export class PublicTokenizedRegisterPage implements OnInit {
  private readonly api = inject(PublicPortalApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly title = inject(Title);

  protected readonly loading = signal(true);
  protected readonly portal = signal<TokenizedRegistrationPortalDto | null>(null);
  protected readonly busy = signal(false);
  protected readonly submitError = signal('');
  protected readonly regResult = signal<PublicRegistrationResponse | null>(null);
  protected readonly multiRegResult = signal<MultiCategoryRegistrationResponse | null>(null);
  protected readonly selectedCategoryIds = signal<string[]>([]);
  protected readonly uploadingFieldKey = signal<string | null>(null);

  protected customValues: Record<string, CustomValueInput> = {};
  protected partnerByCategory: Record<string, {
    partnerFullName: string;
    partnerEmail: string;
    partnerPhone: string;
    partnerGender: string;
    partnerWanted: boolean;
    partnerNotes: string;
    teamName: string;
    partnerEmployeeNumber: string;
    partnerDesignation: string;
    partnerPlaceOfPosting: string;
    partnerDepartmentName: string;
  }> = {};
  private token = '';

  protected readonly regForm = this.fb.nonNullable.group({
    categoryId: ['', Validators.required],
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.required],
    dateOfBirth: [''],
    gender: ['MALE', Validators.required],
    clubName: [''],
    guardianName: [''],
    guardianPhone: [''],
    partnerFullName: [''],
    partnerEmail: [''],
    partnerPhone: [''],
    partnerGender: ['FEMALE'],
    partnerWanted: [false],
    partnerNotes: [''],
    teamName: [''],
    couponCode: [''],
  });

  protected readonly selectedFormatFilter = signal<string>('ALL');

  protected readonly selectedCategory = computed<PublicCategoryDto | undefined>(() => {
    const cid = this.regForm.controls.categoryId.value;
    return this.portal()?.tournament?.categories.find((c) => c.id === cid);
  });

  protected readonly availableFormatFilters = computed(() => {
    const cats = this.portal()?.tournament?.categories ?? [];
    const options: { key: string; label: string }[] = [{ key: 'ALL', label: 'All Formats' }];
    const has = (fn: (c: PublicCategoryDto) => boolean) => cats.some(fn);
    if (has((c) => c.matchFormat === 'SINGLES' && c.discipline === 'MS')) options.push({ key: 'MS', label: "Men's Singles" });
    if (has((c) => c.matchFormat === 'SINGLES' && c.discipline === 'WS')) options.push({ key: 'WS', label: "Women's Singles" });
    if (has((c) => c.matchFormat === 'DOUBLES' && c.discipline === 'MD')) options.push({ key: 'MD', label: "Men's Doubles" });
    if (has((c) => c.matchFormat === 'DOUBLES' && c.discipline === 'WD')) options.push({ key: 'WD', label: "Women's Doubles" });
    if (has((c) => c.matchFormat === 'DOUBLES' && (c.discipline === 'XD' || c.name.toLowerCase().includes('mixed')) && c.discipline !== 'WRXD')) {
      options.push({ key: 'XD', label: 'Mixed Doubles' });
    }
    if (has((c) => c.discipline === 'WR' || c.discipline === 'WRD' || c.discipline === 'WRXD' || c.ageGroup === 'WEIGHT_RUNNER')) {
      options.push({ key: 'WR_GROUP', label: 'Veterans (45+)' });
    }
    return options;
  });

  protected readonly filteredCategories = computed(() => {
    const cats = this.portal()?.tournament?.categories ?? [];
    const ff = this.selectedFormatFilter();
    if (ff === 'ALL') return cats;
    return cats.filter((c) => {
      if (ff === 'WR_GROUP') return c.discipline === 'WR' || c.discipline === 'WRD' || c.discipline === 'WRXD' || c.ageGroup === 'WEIGHT_RUNNER';
      if (ff === 'XD') return (c.discipline === 'XD' || c.name.toLowerCase().includes('mixed')) && c.discipline !== 'WRXD';
      return c.discipline === ff;
    });
  });

  protected selectFormatFilter(key: string): void {
    this.selectedFormatFilter.set(key);
    const list = this.filteredCategories();
    if (list.length > 0 && !list.some((c) => c.id === this.regForm.controls.categoryId.value)) {
      this.regForm.patchValue({ categoryId: list[0].id });
      this.onCategoryChanged();
    }
  }

  protected onCategoryChanged(): void {
    const cat = this.selectedCategory();
    if (!cat) return;
    if (this.isMixedDoublesCategory()) {
      const g1 = this.regForm.controls.gender.value;
      this.regForm.patchValue({ partnerGender: g1 === 'MALE' ? 'FEMALE' : 'MALE' });
    } else if (cat.discipline === 'WD') {
      this.regForm.patchValue({ gender: 'FEMALE', partnerGender: 'FEMALE' });
    } else if (cat.discipline === 'WS') {
      this.regForm.patchValue({ gender: 'FEMALE' });
    } else if (cat.discipline === 'MD') {
      this.regForm.patchValue({ gender: 'MALE', partnerGender: 'MALE' });
    }
  }

  protected gameFormatBadge(cat: PublicCategoryDto): string {
    if (cat.discipline === 'WRXD') return 'Veterans Mixed Doubles (45+ Pair)';
    if (cat.discipline === 'WRD') return 'Veterans Doubles (45+ Pair)';
    if (cat.discipline === 'WR') return 'Veterans Singles (45+)';
    if (cat.discipline === 'XD' || (cat.matchFormat === 'DOUBLES' && cat.name.toLowerCase().includes('mixed'))) {
      return 'Mixed Doubles (Pair)';
    }
    if (cat.matchFormat === 'DOUBLES') {
      return cat.discipline === 'WD' ? "Women's Doubles (Pair)" : "Men's / Open Doubles (Pair)";
    }
    return cat.discipline === 'WS' ? "Women's Singles" : "Men's / Open Singles";
  }

  protected readonly selectedDoublesCategories = computed<PublicCategoryDto[]>(() => {
    const ids = new Set(this.selectedCategoryIds());
    return (this.portal()?.tournament?.categories ?? []).filter((c) => ids.has(c.id) && c.matchFormat === 'DOUBLES');
  });

  protected isCategorySelected(cid: string): boolean {
    return this.selectedCategoryIds().includes(cid);
  }

  protected toggleCategorySelection(cat: PublicCategoryDto, checked: boolean): void {
    if (checked) {
      const reason = this.categoryBlockReason(cat.id);
      if (reason) {
        this.submitError.set(reason);
        return;
      }
      this.selectedCategoryIds.update((curr) => (curr.includes(cat.id) ? curr : [...curr, cat.id]));
      this.regForm.patchValue({ categoryId: cat.id });
      this.onCategoryChanged();
    } else {
      this.selectedCategoryIds.update((curr) => curr.filter((x) => x !== cat.id));
      const rem = this.selectedCategoryIds();
      this.regForm.patchValue({ categoryId: rem[0] ?? '' });
    }
  }

  protected categoryBlockReason(candidateId: string): string | null {
    const rule = this.portal()?.tournament?.categoryLimitRule;
    if (!rule?.enabled) return null;
    const chosen = this.selectedCategoryIds();
    if (rule.eligibleCategoryIds && rule.eligibleCategoryIds.length > 0 && !rule.eligibleCategoryIds.includes(candidateId)) {
      return 'Not eligible under tournament participation rules.';
    }
    if (rule.maxCategoriesPerPlayer && chosen.length >= rule.maxCategoriesPerPlayer) {
      return `Maximum ${rule.maxCategoriesPerPlayer} category(s) allowed per player.`;
    }
    for (const rc of rule.restrictedCombinations ?? []) {
      if ((rc.categoryIdA === candidateId && chosen.includes(rc.categoryIdB))
          || (rc.categoryIdB === candidateId && chosen.includes(rc.categoryIdA))) {
        return rc.reason || 'Mutually exclusive with a selected category.';
      }
    }
    for (const pr of rule.perCategoryRules ?? []) {
      if (chosen.includes(pr.sourceCategoryId) && !pr.allowUnlimited) {
        if (pr.restrictedCategoryIds?.includes(candidateId)) {
          return 'Restricted alongside an already selected category.';
        }
        if (pr.allowedAdditionalCategoryIds && pr.allowedAdditionalCategoryIds.length > 0
            && !pr.allowedAdditionalCategoryIds.includes(candidateId)) {
          return 'Not allowed alongside your selected category.';
        }
        if (pr.maxAdditionalCategories != null && chosen.length >= pr.maxAdditionalCategories) {
          return `Max ${pr.maxAdditionalCategories} categories allowed with current selection.`;
        }
      }
      if (pr.sourceCategoryId === candidateId && !pr.allowUnlimited) {
        for (const existing of chosen) {
          if (pr.restrictedCategoryIds?.includes(existing)) {
            return 'Restricted alongside an already selected category.';
          }
          if (pr.allowedAdditionalCategoryIds && pr.allowedAdditionalCategoryIds.length > 0
              && !pr.allowedAdditionalCategoryIds.includes(existing)) {
            return 'Cannot be combined with an already selected category.';
          }
        }
      }
    }
    return null;
  }

  protected getPartnerDraft(cid: string) {
    if (!this.partnerByCategory[cid]) {
      const cat = this.portal()?.tournament?.categories.find((c) => c.id === cid);
      const g1 = this.regForm.controls.gender.value;
      const defGender = cat?.discipline === 'WD' ? 'FEMALE' : cat?.discipline === 'MD' ? 'MALE' : (g1 === 'MALE' ? 'FEMALE' : 'MALE');
      this.partnerByCategory[cid] = {
        partnerFullName: '',
        partnerEmail: '',
        partnerPhone: '',
        partnerGender: defGender,
        partnerWanted: false,
        partnerNotes: '',
        teamName: '',
        partnerEmployeeNumber: '',
        partnerDesignation: '',
        partnerPlaceOfPosting: '',
        partnerDepartmentName: '',
      };
    }
    return this.partnerByCategory[cid];
  }

  protected updatePartnerDraft(
    cid: string,
    patch: Partial<{
      partnerFullName: string;
      partnerEmail: string;
      partnerPhone: string;
      partnerGender: string;
      partnerWanted: boolean;
      partnerNotes: string;
      teamName: string;
      partnerEmployeeNumber: string;
      partnerDesignation: string;
      partnerPlaceOfPosting: string;
      partnerDepartmentName: string;
    }>,
  ): void {
    const cur = this.getPartnerDraft(cid);
    this.partnerByCategory = { ...this.partnerByCategory, [cid]: { ...cur, ...patch } };
  }

  protected readonly departmentField = computed<DynamicFormFieldDto | undefined>(() => {
    return this.activeDynamicFields().find((f) => f.fieldKey.toLowerCase() === 'department_name');
  });

  protected parseFieldOptions(optionsJson: string | null): string[] {
    if (!optionsJson) return [];
    try {
      const arr = JSON.parse(optionsJson) as unknown[];
      if (!Array.isArray(arr)) return [];
      return arr
        .map((x) => (typeof x === 'string' ? x : typeof x === 'object' && x !== null && 'value' in x ? String((x as Record<string, unknown>)['value']) : ''))
        .filter((s) => s.length > 0);
    } catch {
      return [];
    }
  }

  private buildPartnerCustomValues(cid: string): CustomValueInput[] {
    const pd = this.getPartnerDraft(cid);
    if (pd.partnerWanted) return [];
    const list: CustomValueInput[] = [];
    if (pd.partnerEmployeeNumber.trim()) {
      list.push({ fieldKey: 'employee_number', valueText: pd.partnerEmployeeNumber.trim() });
    }
    if (pd.partnerDesignation.trim()) {
      list.push({ fieldKey: 'designation', valueText: pd.partnerDesignation.trim() });
    }
    if (pd.partnerPlaceOfPosting.trim()) {
      list.push({ fieldKey: 'place_of_posting', valueText: pd.partnerPlaceOfPosting.trim() });
    }
    if (pd.partnerDepartmentName.trim()) {
      list.push({ fieldKey: 'department_name', valueText: pd.partnerDepartmentName.trim() });
    }
    return list;
  }

  protected isCategoryMixed(cat: PublicCategoryDto): boolean {
    if (cat.matchFormat !== 'DOUBLES') return false;
    return cat.discipline === 'XD' || cat.discipline === 'WRXD' || cat.name.toLowerCase().includes('mixed');
  }

  protected mixedGenderWarningFor(cat: PublicCategoryDto): string | null {
    const draft = this.getPartnerDraft(cat.id);
    if (!this.isCategoryMixed(cat) || draft.partnerWanted) return null;
    const g1 = this.regForm.controls.gender.value;
    const g2 = draft.partnerGender;
    if ((g1 === 'MALE' && g2 === 'FEMALE') || (g1 === 'FEMALE' && g2 === 'MALE')) return null;
    return `Mixed Doubles (${cat.name}) requires 1 Male and 1 Female player.`;
  }

  protected anyMixedGenderWarning(): string | null {
    for (const c of this.selectedDoublesCategories()) {
      const msg = this.mixedGenderWarningFor(c);
      if (msg) return msg;
    }
    return null;
  }

  protected totalSelectedFeeMinor(): number {
    const ids = new Set(this.selectedCategoryIds());
    return (this.portal()?.tournament?.categories ?? [])
      .filter((c) => ids.has(c.id))
      .reduce((acc, c) => acc + c.entryFeeMinor, 0);
  }

  protected selectedCurrency(): string {
    const ids = new Set(this.selectedCategoryIds());
    return (this.portal()?.tournament?.categories ?? []).find((c) => ids.has(c.id))?.currency ?? 'INR';
  }

  protected isMixedDoublesCategory(): boolean {
    const cat = this.selectedCategory();
    if (!cat || cat.matchFormat !== 'DOUBLES') return false;
    return cat.discipline === 'XD' || cat.discipline === 'WRXD' || cat.name.toLowerCase().includes('mixed');
  }

  protected mixedGenderWarning(): string | null {
    if (!this.isMixedDoublesCategory() || this.regForm.controls.partnerWanted.value) return null;
    const g1 = this.regForm.controls.gender.value;
    const g2 = this.regForm.controls.partnerGender.value;
    if ((g1 === 'MALE' && g2 === 'FEMALE') || (g1 === 'FEMALE' && g2 === 'MALE')) {
      return null;
    }
    return 'Mixed Doubles requires 1 Male and 1 Female player. Update Player 1 or Partner gender to proceed.';
  }

  protected readonly activeDynamicFields = computed<DynamicFormFieldDto[]>(() => {
    const fields = this.portal()?.tournament?.formFields ?? [];
    const selectedSet = new Set(this.selectedCategoryIds());
    const byKey = new Map<string, DynamicFormFieldDto>();
    for (const f of fields) {
      if (!f.categoryId) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    for (const f of fields) {
      if (f.categoryId && selectedSet.has(f.categoryId)) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    return [...byKey.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  });

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    this.api.getTokenizedRegistration(this.token).subscribe({
      next: (data) => {
        this.portal.set(data);
        this.loading.set(false);
        if (data.tournament) {
          this.title.setTitle(`${data.tournament.name} — Register`);
          if (data.tournament.categories.length > 0) {
            const firstId = data.tournament.categories[0].id;
            this.selectedCategoryIds.set([firstId]);
            this.regForm.patchValue({ categoryId: firstId });
            this.onCategoryChanged();
          }
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.portal.set({
          accessible: false,
          blockCode: 'UNAVAILABLE',
          blockMessage: err?.error?.detail ?? 'Registration link is unavailable.',
          startsAt: null,
          expiresAt: null,
          closesAt: null,
          tournament: null,
        });
      },
    });
  }

  protected isMinorDob(): boolean {
    const dob = this.regForm.controls.dateOfBirth.value;
    if (!dob) return false;
    const birth = new Date(dob);
    if (Number.isNaN(birth.getTime())) return false;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age < 18;
  }

  protected eligibilityNote(cat: PublicCategoryDto): string | null {
    if (!cat.eligibilityRulesJson) return null;
    try {
      const parsed = JSON.parse(cat.eligibilityRulesJson) as Record<string, unknown>;
      const parts: string[] = [];
      if (typeof parsed['minAge'] === 'number') parts.push(`Min age ${parsed['minAge']}`);
      if (typeof parsed['maxAge'] === 'number') parts.push(`Max age ${parsed['maxAge']}`);
      if (typeof parsed['customNote'] === 'string' && parsed['customNote']) parts.push(parsed['customNote']);
      return parts.length > 0 ? parts.join(' · ') : null;
    } catch {
      return null;
    }
  }

  protected uploadFile(sel: DynamicFileSelection): void {
    this.uploadingFieldKey.set(sel.fieldKey);
    this.submitError.set('');
    this.api.uploadTokenizedFile(this.token, sel.file, sel.maxFileMb).subscribe({
      next: (uploaded) => {
        this.customValues = {
          ...this.customValues,
          [sel.fieldKey]: {
            fieldKey: sel.fieldKey,
            valueText: uploaded.filename,
            fileAssetId: uploaded.assetId,
          },
        };
        this.uploadingFieldKey.set(null);
      },
      error: (err) => {
        this.uploadingFieldKey.set(null);
        this.submitError.set(err?.error?.detail ?? 'File upload failed.');
      },
    });
  }

  protected submit(): void {
    const ids = this.selectedCategoryIds();
    if (this.regForm.invalid || ids.length === 0) return;
    const v = this.regForm.getRawValue();
    this.busy.set(true);
    this.submitError.set('');

    if (ids.length === 1) {
      const singleId = ids[0];
      const cat = this.portal()?.tournament?.categories.find((c) => c.id === singleId);
      const pd = cat?.matchFormat === 'DOUBLES' ? this.getPartnerDraft(singleId) : null;
      const partnerCustom = pd && !pd.partnerWanted ? this.buildPartnerCustomValues(singleId) : [];
      this.api
        .submitTokenizedRegistration(this.token, {
          categoryId: singleId,
          fullName: v.fullName.trim(),
          email: v.email.trim(),
          phone: v.phone.trim(),
          dateOfBirth: v.dateOfBirth || null,
          gender: v.gender,
          clubName: v.clubName.trim() || undefined,
          guardianName: v.guardianName.trim() || undefined,
          guardianPhone: v.guardianPhone.trim() || undefined,
          partnerFullName: pd && !pd.partnerWanted ? (pd.partnerFullName.trim() || undefined) : undefined,
          partnerEmail: pd && !pd.partnerWanted ? (pd.partnerEmail.trim() || undefined) : undefined,
          partnerPhone: pd && !pd.partnerWanted ? (pd.partnerPhone.trim() || undefined) : undefined,
          partnerGender: pd ? pd.partnerGender : v.partnerGender,
          partnerWanted: pd ? pd.partnerWanted : v.partnerWanted,
          partnerNotes: pd ? (pd.partnerNotes.trim() || undefined) : undefined,
          teamName: pd ? (pd.teamName.trim() || undefined) : undefined,
          couponCode: v.couponCode.trim() || undefined,
          customValues: Object.values(this.customValues),
          partnerCustomValues: partnerCustom.length > 0 ? partnerCustom : undefined,
        })
        .subscribe({
          next: (res) => {
            this.busy.set(false);
            this.regResult.set(res);
          },
          error: (err) => {
            this.busy.set(false);
            this.submitError.set(err?.error?.detail ?? 'Registration failed.');
          },
        });
      return;
    }

    const cats = this.portal()?.tournament?.categories ?? [];
    const categoryEntries = ids.map((cid) => {
      const cat = cats.find((c) => c.id === cid);
      const pd = cat?.matchFormat === 'DOUBLES' ? this.getPartnerDraft(cid) : null;
      const partnerCustom = pd && !pd.partnerWanted ? this.buildPartnerCustomValues(cid) : [];
      return {
        categoryId: cid,
        partnerFullName: pd && !pd.partnerWanted ? (pd.partnerFullName.trim() || undefined) : undefined,
        partnerEmail: pd && !pd.partnerWanted ? (pd.partnerEmail.trim() || undefined) : undefined,
        partnerPhone: pd && !pd.partnerWanted ? (pd.partnerPhone.trim() || undefined) : undefined,
        partnerGender: pd ? pd.partnerGender : undefined,
        partnerWanted: pd ? pd.partnerWanted : undefined,
        partnerNotes: pd ? (pd.partnerNotes.trim() || undefined) : undefined,
        teamName: pd ? (pd.teamName.trim() || undefined) : undefined,
        partnerCustomValues: partnerCustom.length > 0 ? partnerCustom : undefined,
      };
    });

    this.api
      .submitTokenizedMultiCategory(this.token, {
        fullName: v.fullName.trim(),
        email: v.email.trim(),
        phone: v.phone.trim(),
        dateOfBirth: v.dateOfBirth || null,
        gender: v.gender,
        clubName: v.clubName.trim() || undefined,
        guardianName: v.guardianName.trim() || undefined,
        guardianPhone: v.guardianPhone.trim() || undefined,
        couponCode: v.couponCode.trim() || undefined,
        customValues: Object.values(this.customValues),
        categoryEntries,
      })
      .subscribe({
        next: (mres) => {
          this.busy.set(false);
          this.multiRegResult.set(mres);
        },
        error: (err) => {
          this.busy.set(false);
          this.submitError.set(err?.error?.detail ?? 'Multi-category registration failed.');
        },
      });
  }

  protected passQrUrl(code: string): string {
    return this.api.getTokenizedPassQrUrl(this.token, code);
  }

  protected paySandbox(res: PublicRegistrationResponse): void {
    const slug = this.portal()?.tournament?.slug;
    if (!slug || !res.paymentOrderId) return;
    const gwPay = `pay_tok_${Date.now()}`;
    this.api.getSandboxSignature(slug, res.paymentOrderId, gwPay).subscribe((sig) => {
      this.api.confirmTokenizedCheckout(this.token, res.paymentOrderId!, gwPay, sig.signature).subscribe(() => {
        this.regResult.set({ ...res, status: 'APPROVED', paymentStatus: 'PAID' });
      });
    });
  }
}
