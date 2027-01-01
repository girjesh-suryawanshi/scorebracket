import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CustomValueInput,
  DynamicFormFieldDto,
  EligibilityPreCheckResponse,
} from '../../core/players/player-registration.service';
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
import { MaRegistrationCountdownBarComponent } from '../../shared/ui/ma-registration-countdown-bar.component';
import {
  checkCategoryBlockReason,
  describeCategoryRole,
  detectSamePersonPartnerConflict,
  effectiveCategoryMaxDisplay,
  gameFormatDisplayBadge,
  isCategoryAgeBypassed,
  isCategoryExemptFromMaxLimit,
  isCategoryMixedFormat,
  isValidEmailAddress,
  isValidMobileNumber,
  MaRegistrationRoleBannerComponent,
  PartnerDraftEntry,
} from '../../shared/ui/ma-registration-role-banner.component';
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
    MaRegistrationCountdownBarComponent,
    MaRegistrationRoleBannerComponent,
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

            <app-ma-registration-countdown-bar
              [closesAt]="p.closesAt"
              [expiresAt]="p.expiresAt"
              [tournamentClosesAt]="p.tournament.registrationClosesAt"
              [tournamentStartDate]="p.tournament.startDate"
              [tournamentName]="p.tournament.name"
            />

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
                  <!-- Multi-Step Progress Header -->
                  <nav aria-label="Registration Steps" class="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:p-4 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span class="font-bold text-[#14243A]">
                        Step {{ wizardStepIndex() + 1 }} of {{ wizardSteps().length }} · {{ wizardSteps()[wizardStepIndex()]?.label }}
                      </span>
                      <span class="font-semibold text-[#2563EB]">
                        {{ Math.round(((wizardStepIndex() + 1) / wizardSteps().length) * 100) }}% Complete
                      </span>
                    </div>
                    <ol class="grid gap-2" [style.grid-template-columns]="'repeat(' + wizardSteps().length + ', minmax(0, 1fr))'">
                      @for (st of wizardSteps(); track st.id; let sIdx = $index) {
                        <li>
                          <button
                            type="button"
                            class="w-full rounded-xl border px-2 py-2 text-left transition-colors flex items-center gap-2 text-xs cursor-pointer disabled:cursor-default"
                            [class]="sIdx === wizardStepIndex()
                              ? 'border-[#2563EB] bg-white shadow-xs text-[#1D4ED8] font-bold'
                              : (sIdx < wizardStepIndex() ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 font-semibold' : 'border-[#E2E8F0] bg-white/60 text-[#64748B]')"
                            [disabled]="sIdx > wizardStepIndex()"
                            (click)="goToWizardStep(sIdx)"
                          >
                            <span
                              class="w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] font-bold shrink-0"
                              [class]="sIdx === wizardStepIndex()
                                ? 'bg-[#2563EB] text-white'
                                : (sIdx < wizardStepIndex() ? 'bg-[#16A34A] text-white' : 'bg-slate-200 text-[#475569]')"
                            >
                              {{ sIdx < wizardStepIndex() ? '✓' : (sIdx + 1) }}
                            </span>
                            <span class="truncate hidden sm:inline">{{ st.label }}</span>
                          </button>
                        </li>
                      }
                    </ol>
                  </nav>

                  <!-- STEP 1: COMPETITION CATEGORIES (Slate / Indigo Card) -->
                  @if (currentStepId() === 'categories') {
                    <div class="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-[#F8FAFC] via-white to-indigo-50/70 p-4 sm:p-5 space-y-3.5 shadow-sm">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2">
                          <span class="rounded-full bg-[#14243A] text-white px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase">Step 1</span>
                          <h3 class="text-sm font-bold text-[#0F172A]">Select Competition Categories *</h3>
                        </div>
                        <span class="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                          {{ selectedCategoryIds().length }} selected
                          @if (effectiveStep1MaxDisplay(); as maxCap) {
                            / {{ maxCap }}
                          }
                        </span>
                      </div>

                      @if ((p.tournament.categoryLimitRule?.segmentOverrides?.length ?? 0) > 0) {
                        <div class="rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-[11px] text-[#0F172A] flex flex-wrap items-center gap-1.5">
                          <span class="font-bold text-[#0F766E]">Category Allowance Rules:</span>
                          @if (p.tournament.categoryLimitRule?.maxCategoriesPerPlayer; as defCap) {
                            <span class="rounded-full bg-white border border-slate-200 px-2 py-0.5 font-semibold">Default: Max {{ defCap }}</span>
                          }
                          @for (so of p.tournament.categoryLimitRule?.segmentOverrides ?? []; track so.id) {
                            <span class="rounded-full bg-white border border-teal-300 px-2 py-0.5 font-semibold text-[#0F766E]">
                              {{ so.label }}: {{ so.allowUnlimited ? 'Unlimited' : 'Max ' + so.maxCategoriesPerPlayer }}
                            </span>
                          }
                        </div>
                      }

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
                            <div class="min-w-0 flex-1 space-y-1">
                              <div class="flex items-center justify-between gap-2">
                                <span class="font-bold text-[#0F172A] truncate">{{ c.name }}{{ c.subcategory ? ' — ' + c.subcategory : '' }}</span>
                                <span class="font-semibold text-[#0755FF] shrink-0">
                                  {{ c.entryFeeMinor === 0 ? 'FREE' : (c.entryFeeMinor / 100).toFixed(0) + ' ' + c.currency }}
                                </span>
                              </div>
                              <div class="flex flex-wrap items-center gap-1.5">
                                <span class="rounded-full border px-2 py-0.5 text-[10px] font-bold" [class]="roleInfo(c).pillClass">
                                  {{ roleInfo(c).pillLabel }}
                                </span>
                                @if (isCategoryOpenException(c.id)) {
                                  <span class="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#0F766E]">
                                    Open Exception · Any Age
                                  </span>
                                }
                                @if (isCategoryExemptException(c.id)) {
                                  <span class="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                                    Bonus Slot
                                  </span>
                                }
                                <span class="text-[11px] text-[#64748B]">{{ c.registeredCount }}/{{ c.maxEntries }} filled</span>
                              </div>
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

                      <app-ma-registration-role-banner
                        context="step1"
                        [selectedCategories]="selectedCategoriesList()"
                        [allCategories]="p.tournament.categories"
                        [playerName]="regForm.controls.fullName.value"
                        [playerGender]="regForm.controls.gender.value"
                      />
                    </div>
                  }

                  <!-- STEP 2: PRIMARY PLAYER DETAILS + CUSTOM ORGANIZATION FIELDS IN ONE UNIFIED BLUE CARD -->
                  @if (currentStepId() === 'player') {
                    <div class="rounded-2xl border-2 border-[#93C5FD] bg-gradient-to-br from-[#EFF6FF]/90 via-[#F8FBFF] to-[#E0F2FE]/60 p-4 sm:p-5 space-y-4 shadow-sm">
                      <app-ma-registration-role-banner
                        context="player"
                        [selectedCategories]="selectedCategoriesList()"
                        [allCategories]="p.tournament.categories"
                        [playerName]="regForm.controls.fullName.value"
                        [playerGender]="regForm.controls.gender.value"
                        (editCategories)="goToStepById('categories')"
                      />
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
                          @if (regForm.controls.email.touched && !isValidEmail(regForm.controls.email.value)) {
                            <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid email address (e.g. name&#64;domain.com).</p>
                          }
                        </div>
                        <div>
                          <label for="tok-phone" class="block text-xs font-semibold text-[#1E293B] mb-1">Mobile Number *</label>
                          <input id="tok-phone" type="tel" inputmode="tel" formControlName="phone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="+91 98XXXXXXXX" />
                          @if (regForm.controls.phone.touched && !isValidPhone(regForm.controls.phone.value, true)) {
                            <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid 10-15 digit mobile number.</p>
                          }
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
                          <label for="tok-club" class="block text-xs font-semibold text-[#1E293B] mb-1">
                            Club / Organization / Unit
                            @if ((p.tournament.clubOptions?.length ?? 0) > 0) {
                              <span class="text-[#DC2626]">*</span>
                            }
                          </label>
                          @if ((p.tournament.clubOptions?.length ?? 0) > 0) {
                            <select id="tok-club" formControlName="clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                              <option value="">Select Club / Organization / Unit / Region…</option>
                              @for (co of p.tournament.clubOptions ?? []; track co) {
                                <option [value]="co">{{ co }}</option>
                              }
                            </select>
                            <p class="text-[10px] text-[#475569] mt-1">Used for fair Draw &amp; Fixture separation across clubs, cities, states &amp; regions.</p>
                          } @else {
                            <input id="tok-club" type="text" formControlName="clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                          }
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
                            (valuesChange)="onPlayerCustomValuesChanged($event)"
                            [uploadingFieldKey]="uploadingFieldKey()"
                            [gridLayout]="true"
                            (fileSelected)="uploadFile($event)"
                            idPrefix="pubdyn_"
                          />
                        </div>
                      }

                      @if (eligibilityCheck(); as ec) {
                        @if (ec.identityProvided || ec.issues.length > 0 || (p.tournament.categoryLimitRule?.enabled ?? false)) {
                          <div
                            class="rounded-xl border p-3.5 text-xs space-y-2"
                            [class]="playerEligibilityIssues().length > 0 ? 'border-red-300 bg-red-50' : (ec.identityProvided ? 'border-emerald-300 bg-emerald-50/80' : 'border-blue-200 bg-white')"
                          >
                            <div class="flex flex-wrap items-center justify-between gap-2">
                              <p class="font-bold" [class]="playerEligibilityIssues().length > 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'">
                                {{ ec.summaryBanner }}
                              </p>
                              @if (ec.identityRuleActive) {
                                <span class="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-[#334155]">
                                  Unique ID: {{ ec.identityAttributeLabels.join(' + ') }}
                                </span>
                              }
                            </div>
                            @if (ec.existingCategoryNames.length > 0) {
                              <p class="text-[11px] text-[#334155]">
                                Already registered under this ID: <strong>{{ ec.existingCategoryNames.join(', ') }}</strong>
                              </p>
                            }
                            @for (iss of playerEligibilityIssues(); track iss.title + iss.message) {
                              <div class="rounded-lg bg-white border border-red-200 px-3 py-2 text-[11px] text-[#991B1B]">
                                <p class="font-bold">{{ iss.title }}</p>
                                <p>{{ iss.message }}</p>
                              </div>
                            }
                            @if (playerEligibilityIssues().length > 0) {
                              <button
                                type="button"
                                class="rounded-lg border border-red-300 bg-white px-3 py-1 text-[11px] font-bold text-[#B91C1C] hover:bg-red-100 cursor-pointer"
                                (click)="goToStepById('categories')"
                              >
                                ← Adjust Selected Categories
                              </button>
                            }
                          </div>
                        }
                      }
                    </div>
                  }

                  <!-- STEP 3: DOUBLES & MIXED DOUBLES PARTNER CARDS (Distinct Teal / Amber Cards) -->
                  @if (currentStepId() === 'partner') {
                    <div class="space-y-4">
                      <app-ma-registration-role-banner
                        context="partner"
                        [selectedCategories]="selectedCategoriesList()"
                        [allCategories]="p.tournament.categories"
                        [playerName]="regForm.controls.fullName.value"
                        [playerGender]="regForm.controls.gender.value"
                        (editCategories)="goToStepById('categories')"
                      />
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
                                <p class="text-[11px] text-[#475569]">
                                  @if (isCategoryMixed(dCat)) {
                                    You are <strong>{{ regForm.controls.gender.value }}</strong> — Partner must be <strong>{{ regForm.controls.gender.value === 'MALE' ? 'FEMALE' : 'MALE' }}</strong>.
                                  } @else {
                                    Enter Player 2's identity and custom registration details for {{ dCat.name }}.
                                  }
                                </p>
                              </div>
                            </div>
                            <div class="flex flex-wrap items-center gap-3">
                              @if (copyablePartnerSourceFor(dCat.id); as copySrc) {
                                <button
                                  type="button"
                                  class="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:border-[#0D9488] cursor-pointer"
                                  (click)="copyPartnerFrom(copySrc.id, dCat.id)"
                                >
                                  Copy partner from {{ copySrc.name }}
                                </button>
                              }
                              <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer" [class]="isCategoryMixed(dCat) ? 'text-[#B45309]' : 'text-[#0F766E]'">
                                <input
                                  type="checkbox"
                                  [checked]="getPartnerDraft(dCat.id).partnerWanted"
                                  (change)="updatePartnerDraft(dCat.id, { partnerWanted: $any($event.target).checked })"
                                />
                                <span>Need a partner</span>
                              </label>
                            </div>
                          </div>

                          <div class="rounded-xl border bg-white/85 px-3 py-2 flex flex-wrap items-center gap-2 text-[11px]" [class]="isCategoryMixed(dCat) ? 'border-amber-200' : 'border-teal-200'">
                            <span class="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 font-semibold text-[#1D4ED8]">
                              Player 1 (You): {{ regForm.controls.fullName.value.trim() || 'You' }} ({{ regForm.controls.gender.value }})
                            </span>
                            <span class="font-bold text-[#64748B]">+</span>
                            <span class="rounded-md border px-2 py-0.5 font-semibold" [class]="isCategoryMixed(dCat) ? 'bg-amber-50 border-amber-200 text-[#B45309]' : 'bg-teal-50 border-teal-200 text-[#0F766E]'">
                              Player 2 (Partner): {{ getPartnerDraft(dCat.id).partnerWanted ? 'Open Partner Pool' : (getPartnerDraft(dCat.id).partnerFullName.trim() || 'Enter teammate below') }}
                            </span>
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
                                @if (getPartnerDraft(dCat.id).partnerEmail.trim() && !isValidEmail(getPartnerDraft(dCat.id).partnerEmail)) {
                                  <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid partner email address.</p>
                                }
                              </div>
                              <div>
                                <label [for]="'pphone-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Mobile Number</label>
                                <input
                                  [id]="'pphone-' + dCat.id"
                                  type="tel"
                                  inputmode="tel"
                                  [ngModel]="getPartnerDraft(dCat.id).partnerPhone"
                                  [ngModelOptions]="{ standalone: true }"
                                  (ngModelChange)="updatePartnerDraft(dCat.id, { partnerPhone: $event })"
                                  placeholder="+91 98XXXXXXXX"
                                  class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                />
                                @if (getPartnerDraft(dCat.id).partnerPhone.trim() && !isValidPhone(getPartnerDraft(dCat.id).partnerPhone, false)) {
                                  <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid 10-15 digit partner mobile number.</p>
                                }
                              </div>
                              <div>
                                <label [for]="'pdob-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Date of Birth</label>
                                <input
                                  [id]="'pdob-' + dCat.id"
                                  type="date"
                                  [ngModel]="getPartnerDraft(dCat.id).partnerDateOfBirth"
                                  [ngModelOptions]="{ standalone: true }"
                                  (ngModelChange)="updatePartnerDraft(dCat.id, { partnerDateOfBirth: $event })"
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
                              <div>
                                <label [for]="'pclub-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">
                                  Partner Club / Organization / Unit
                                </label>
                                @if ((p.tournament.clubOptions?.length ?? 0) > 0) {
                                  <select
                                    [id]="'pclub-' + dCat.id"
                                    [ngModel]="getPartnerDraft(dCat.id).partnerClubName"
                                    [ngModelOptions]="{ standalone: true }"
                                    (ngModelChange)="updatePartnerDraft(dCat.id, { partnerClubName: $event })"
                                    class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                  >
                                    <option value="">Same as Player 1 or select Club / Unit / Region…</option>
                                    @for (co of p.tournament.clubOptions ?? []; track co) {
                                      <option [value]="co">{{ co }}</option>
                                    }
                                  </select>
                                  <p class="text-[11px] text-[#475569] mt-1">Used for fair Draw &amp; Fixture separation across clubs, cities, states &amp; regions.</p>
                                } @else {
                                  <input
                                    [id]="'pclub-' + dCat.id"
                                    type="text"
                                    [ngModel]="getPartnerDraft(dCat.id).partnerClubName"
                                    [ngModelOptions]="{ standalone: true }"
                                    (ngModelChange)="updatePartnerDraft(dCat.id, { partnerClubName: $event })"
                                    placeholder="Club, Academy, Company or Department"
                                    class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                  />
                                }
                              </div>
                            </div>

                            <!-- Partner Custom Registration Fields (synchronized with Player 1) -->
                            @if (partnerDynamicFieldsFor(dCat).length > 0) {
                              <div class="border-t pt-3.5 space-y-2.5" [class]="isCategoryMixed(dCat) ? 'border-amber-200/80' : 'border-teal-200/80'">
                                <p class="text-[11px] font-bold uppercase tracking-wider" [class]="isCategoryMixed(dCat) ? 'text-[#B45309]' : 'text-[#0F766E]'">
                                  Partner Organization &amp; Custom Fields
                                </p>
                                <app-dynamic-form-fields-renderer
                                  [fields]="partnerDynamicFieldsFor(dCat)"
                                  [values]="getPartnerDraft(dCat.id).customValues"
                                  (valuesChange)="updatePartnerCustomValues(dCat.id, $event)"
                                  [uploadingFieldKey]="uploadingPartnerCategoryId() === dCat.id ? uploadingFieldKey() : null"
                                  [gridLayout]="true"
                                  [idPrefix]="'pdyn_' + dCat.id + '_'"
                                  (fileSelected)="uploadPartnerFile(dCat.id, $event)"
                                />
                              </div>
                            }

                            @if (samePersonPartnerWarningFor(dCat); as spw) {
                              <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                                {{ spw }}
                              </div>
                            }
                            @if (mixedGenderWarningFor(dCat); as mgw) {
                              <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                                {{ mgw }}
                              </div>
                            }
                            @if (partnerEligibilityIssuesFor(dCat.id).length > 0) {
                              <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs space-y-1">
                                @for (piss of partnerEligibilityIssuesFor(dCat.id); track piss.title + piss.message) {
                                  <p class="font-bold text-[#B91C1C]">{{ piss.title }}: <span class="font-normal">{{ piss.message }}</span></p>
                                }
                              </div>
                            }
                          }
                        </div>
                      }
                    </div>
                  }

                  <!-- FINAL STEP: REVIEW & SUBMIT SUMMARY -->
                  @if (currentStepId() === 'review') {
                    <div class="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 p-4 sm:p-5 space-y-4 shadow-sm">
                      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-3">
                        <div class="flex items-center gap-2">
                          <span class="rounded-full bg-[#16A34A] text-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">Final Review</span>
                          <h3 class="text-sm font-bold text-[#0F172A]">Confirm Your Registration Details</h3>
                        </div>
                        <span class="text-xs font-bold text-[#0755FF]">
                          {{ totalSelectedFeeMinor() === 0 ? 'FREE ENTRY' : 'Total: ' + (totalSelectedFeeMinor() / 100).toFixed(0) + ' ' + selectedCurrency() }}
                        </span>
                      </div>

                      <div class="rounded-xl border border-[#CBD5E1] bg-white p-3.5 space-y-2 text-xs">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <span class="font-bold text-[#14243A]">Entry-by-Event Confirmation ({{ selectedCategoryIds().length }})</span>
                          <button type="button" class="text-[#2563EB] font-semibold hover:underline cursor-pointer" (click)="goToStepById('categories')">Change Categories</button>
                        </div>
                        <div class="divide-y divide-[#F1F5F9]">
                          @for (sc of selectedCategoriesList(); track sc.id) {
                            <div class="py-2 flex flex-wrap items-center justify-between gap-2">
                              <div class="flex flex-wrap items-center gap-2 min-w-0">
                                <span class="rounded-full border px-2 py-0.5 text-[10px] font-bold" [class]="roleInfo(sc).pillClass">
                                  {{ sc.matchFormat === 'DOUBLES' ? 'Pair' : 'Solo' }}
                                </span>
                                <span class="font-bold text-[#0F172A]">{{ sc.name }}</span>
                              </div>
                              <div class="text-right sm:text-left">
                                @if (sc.matchFormat === 'DOUBLES') {
                                  <span class="text-[#0F766E] font-semibold">
                                    {{ regForm.controls.fullName.value.trim() || 'You' }}
                                    &amp;
                                    {{ getPartnerDraft(sc.id).partnerWanted ? 'Open Partner Pool' : (getPartnerDraft(sc.id).partnerFullName.trim() || 'Partner') }}
                                  </span>
                                } @else {
                                  <span class="text-[#1D4ED8] font-semibold">Solo: {{ regForm.controls.fullName.value.trim() || 'You' }}</span>
                                }
                              </div>
                            </div>
                          }
                        </div>
                      </div>

                      <div class="grid gap-3 sm:grid-cols-2 text-xs">
                        <div class="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-1.5">
                          <div class="flex items-center justify-between">
                            <span class="font-bold text-[#14243A]">Selected Categories ({{ selectedCategoryIds().length }})</span>
                            <button type="button" class="text-[#2563EB] font-semibold hover:underline cursor-pointer" (click)="goToStepById('categories')">Edit</button>
                          </div>
                          <ul class="space-y-1 text-[#334155]">
                            @for (sc of selectedCategoriesList(); track sc.id) {
                              <li class="flex justify-between gap-2">
                                <span class="font-medium">{{ sc.name }}</span>
                                <span class="font-semibold">{{ sc.entryFeeMinor === 0 ? 'FREE' : (sc.entryFeeMinor / 100).toFixed(0) + ' ' + sc.currency }}</span>
                              </li>
                            }
                          </ul>
                        </div>

                        <div class="rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-1">
                          <div class="flex items-center justify-between">
                            <span class="font-bold text-[#1D4ED8]">Player 1 Details</span>
                            <button type="button" class="text-[#2563EB] font-semibold hover:underline cursor-pointer" (click)="goToStepById('player')">Edit</button>
                          </div>
                          <p class="font-semibold text-[#0F172A]">{{ regForm.controls.fullName.value }}</p>
                          <p class="text-[#475569]">{{ regForm.controls.email.value }} · {{ regForm.controls.phone.value }}</p>
                          <p class="text-[#475569]">Gender: {{ regForm.controls.gender.value }}</p>
                          @for (f of activeDynamicFields(); track f.id) {
                            @if (customValues[f.fieldKey]?.valueText || customValues[f.fieldKey]?.fileAssetId) {
                              <p class="text-[#334155]">{{ f.label }}: <strong>{{ customValues[f.fieldKey].valueText || 'File attached' }}</strong></p>
                            }
                          }
                        </div>
                      </div>

                      @if (selectedDoublesCategories().length > 0) {
                        <div class="rounded-xl border border-teal-200 bg-teal-50/50 p-3 space-y-2 text-xs">
                          <div class="flex items-center justify-between">
                            <span class="font-bold text-[#0F766E]">Doubles / Mixed Doubles Partners</span>
                            <button type="button" class="text-[#0D9488] font-semibold hover:underline cursor-pointer" (click)="goToStepById('partner')">Edit</button>
                          </div>
                          @for (dCat of selectedDoublesCategories(); track dCat.id) {
                            <div class="rounded-lg bg-white border border-teal-100 p-2.5 flex flex-wrap justify-between gap-2">
                              <div>
                                <p class="font-bold text-[#0F172A]">{{ dCat.name }}</p>
                                @if (getPartnerDraft(dCat.id).partnerWanted) {
                                  <p class="text-[#0F766E]">Open Partner Pool (Organizer will pair)</p>
                                } @else {
                                  <p class="text-[#334155]">
                                    {{ getPartnerDraft(dCat.id).partnerFullName }} ({{ getPartnerDraft(dCat.id).partnerGender }}) · {{ getPartnerDraft(dCat.id).partnerEmail }}
                                    {{ getPartnerDraft(dCat.id).partnerPhone ? ' · ' + getPartnerDraft(dCat.id).partnerPhone : '' }}
                                  </p>
                                  @if (getPartnerDraft(dCat.id).partnerClubName) {
                                    <p class="text-[11px] text-[#475569]">Club / Unit: <strong>{{ getPartnerDraft(dCat.id).partnerClubName }}</strong></p>
                                  }
                                  @for (pf of partnerDynamicFieldsFor(dCat); track pf.id) {
                                    @if (getPartnerDraft(dCat.id).customValues[pf.fieldKey]?.valueText || getPartnerDraft(dCat.id).customValues[pf.fieldKey]?.fileAssetId) {
                                      <p class="text-[11px] text-[#334155]">{{ pf.label }}: <strong>{{ getPartnerDraft(dCat.id).customValues[pf.fieldKey].valueText || 'File attached' }}</strong></p>
                                    }
                                  }
                                }
                              </div>
                            </div>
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
                    </div>
                  }

                  @if (stepError() || submitError()) {
                    <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#B91C1C]">
                      {{ stepError() || submitError() }}
                    </div>
                  }

                  <!-- Wizard Footer Navigation -->
                  <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
                    <button
                      type="button"
                      class="tos-btn-secondary px-4 py-2.5 text-xs cursor-pointer"
                      [disabled]="wizardStepIndex() === 0 || busy()"
                      (click)="prevWizardStep()"
                    >
                      ← Back
                    </button>

                    @if (currentStepId() !== 'review') {
                      <button
                        type="button"
                        class="tos-btn-primary px-5 py-2.5 text-xs cursor-pointer"
                        [disabled]="!!uploadingFieldKey()"
                        (click)="nextWizardStep()"
                      >
                        Next: {{ nextStepLabel() }} →
                      </button>
                    } @else {
                      <button
                        type="submit"
                        [disabled]="regForm.invalid || selectedCategoryIds().length === 0 || busy() || !!uploadingFieldKey() || !!anyMixedGenderWarning() || !!anySamePersonPartnerWarning()"
                        class="tos-btn-primary px-6 py-3 text-sm justify-center cursor-pointer"
                      >
                        {{ busy() ? 'Submitting Registration…' : (selectedCategoryIds().length > 1 ? 'Register for ' + selectedCategoryIds().length + ' Categories' : 'Complete Registration') }}
                      </button>
                    }
                  </div>
                </form>
              </section>
            }
          }
        }
      </main>
    </div>
  `,
})
export class PublicTokenizedRegisterPage implements OnInit, OnDestroy {
  private readonly api = inject(PublicPortalApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly title = inject(Title);

  protected readonly loading = signal(true);
  protected readonly portal = signal<TokenizedRegistrationPortalDto | null>(null);
  protected readonly Math = Math;
  protected readonly busy = signal(false);
  protected readonly stepError = signal('');
  protected readonly submitError = signal('');
  protected readonly rawWizardStepIndex = signal(0);
  protected readonly regResult = signal<PublicRegistrationResponse | null>(null);
  protected readonly multiRegResult = signal<MultiCategoryRegistrationResponse | null>(null);
  protected readonly selectedCategoryIds = signal<string[]>([]);
  protected readonly uploadingFieldKey = signal<string | null>(null);
  protected readonly eligibilityCheck = signal<EligibilityPreCheckResponse | null>(null);
  private eligibilityTimer?: ReturnType<typeof setTimeout>;

  protected readonly wizardSteps = computed(() => {
    const steps: { id: 'categories' | 'player' | 'partner' | 'review'; label: string }[] = [
      { id: 'categories', label: 'Categories' },
      { id: 'player', label: 'Player 1 Details' },
    ];
    if (this.selectedDoublesCategories().length > 0) {
      steps.push({ id: 'partner', label: 'Partner Details' });
    }
    steps.push({ id: 'review', label: 'Review & Submit' });
    return steps;
  });

  protected readonly wizardStepIndex = computed(() => {
    const maxIdx = Math.max(0, this.wizardSteps().length - 1);
    return Math.min(this.rawWizardStepIndex(), maxIdx);
  });

  protected readonly currentStepId = computed(() => {
    return this.wizardSteps()[this.wizardStepIndex()]?.id ?? 'categories';
  });

  protected readonly selectedCategoriesList = computed(() => {
    const ids = new Set(this.selectedCategoryIds());
    return (this.portal()?.tournament?.categories ?? []).filter((c) => ids.has(c.id));
  });

  protected nextStepLabel(): string {
    return this.wizardSteps()[this.wizardStepIndex() + 1]?.label ?? 'Review & Submit';
  }

  protected goToWizardStep(idx: number): void {
    if (idx <= this.wizardStepIndex() && idx >= 0) {
      this.stepError.set('');
      this.rawWizardStepIndex.set(idx);
    }
  }

  protected goToStepById(id: 'categories' | 'player' | 'partner' | 'review'): void {
    const idx = this.wizardSteps().findIndex((s) => s.id === id);
    if (idx >= 0) {
      this.stepError.set('');
      this.rawWizardStepIndex.set(idx);
    }
  }

  protected prevWizardStep(): void {
    this.stepError.set('');
    if (this.wizardStepIndex() > 0) {
      this.rawWizardStepIndex.set(this.wizardStepIndex() - 1);
    }
  }

  protected nextWizardStep(): void {
    this.stepError.set('');
    const cur = this.currentStepId();
    if (cur === 'categories') {
      if (this.selectedCategoryIds().length === 0) {
        this.stepError.set('Please select at least one competition category to continue.');
        return;
      }
    } else if (cur === 'player') {
      const c = this.regForm.controls;
      c.fullName.markAsTouched();
      c.email.markAsTouched();
      c.phone.markAsTouched();
      if (c.fullName.invalid || !c.fullName.value.trim()) {
        this.stepError.set('Please enter your Full Name.');
        return;
      }
      if (!isValidEmailAddress(c.email.value)) {
        this.stepError.set('Please enter a valid Email Address.');
        return;
      }
      if (!isValidMobileNumber(c.phone.value, true)) {
        this.stepError.set('Please enter a valid 10-15 digit Mobile Number.');
        return;
      }
      if ((this.portal()?.tournament?.clubOptions?.length ?? 0) > 0 && !c.clubName.value.trim()) {
        this.stepError.set('Please select your Club / Organization / Unit from the dropdown.');
        return;
      }
      if (this.isMinorDob() && (!c.guardianName.value.trim() || !c.guardianPhone.value.trim())) {
        this.stepError.set('Parent / Guardian Name and Phone are required for players under 18.');
        return;
      }
      for (const f of this.activeDynamicFields()) {
        const val = this.customValues[f.fieldKey];
        const rawText = val?.valueText?.trim() ?? '';
        if (f.required) {
          const hasVal = f.fieldType === 'FILE' || f.fieldType === 'IMAGE' ? !!val?.fileAssetId : !!rawText;
          if (!hasVal) {
            this.stepError.set(`Please complete required field: ${f.label}`);
            return;
          }
        }
        if (rawText && f.fieldType === 'EMAIL' && !isValidEmailAddress(rawText)) {
          this.stepError.set(`Please enter a valid email address for ${f.label}.`);
          return;
        }
        if (rawText && f.fieldType === 'PHONE' && !isValidMobileNumber(rawText, false)) {
          this.stepError.set(`Please enter a valid 10-15 digit phone number for ${f.label}.`);
          return;
        }
      }
      const pErrs = this.playerEligibilityIssues();
      if (pErrs.length > 0) {
        this.stepError.set(`${pErrs[0].title}: ${pErrs[0].message}`);
        return;
      }
    } else if (cur === 'partner') {
      for (const dCat of this.selectedDoublesCategories()) {
        const pd = this.getPartnerDraft(dCat.id);
        if (!pd.partnerWanted) {
          if (!pd.partnerFullName.trim() || !pd.partnerEmail.trim()) {
            this.stepError.set(`Enter Partner Full Name and Partner Email for ${dCat.name} (or check "Need a partner").`);
            return;
          }
          if (!isValidEmailAddress(pd.partnerEmail)) {
            this.stepError.set(`Enter a valid Partner Email Address for ${dCat.name}.`);
            return;
          }
          if (pd.partnerPhone.trim() && !isValidMobileNumber(pd.partnerPhone, false)) {
            this.stepError.set(`Enter a valid 10-15 digit Partner Mobile Number for ${dCat.name}.`);
            return;
          }
          const spw = this.samePersonPartnerWarningFor(dCat);
          if (spw) {
            this.stepError.set(spw);
            return;
          }
          const mw = this.mixedGenderWarningFor(dCat);
          if (mw) {
            this.stepError.set(mw);
            return;
          }
          const pdCustom = pd.customValues;
          for (const pf of this.partnerDynamicFieldsFor(dCat)) {
            if (!pf.required) continue;
            const pVal = pdCustom[pf.fieldKey];
            const pHasVal =
              pf.fieldType === 'FILE' || pf.fieldType === 'IMAGE'
                ? !!pVal?.fileAssetId
                : !!(pVal?.valueText && pVal.valueText.trim());
            if (!pHasVal) {
              this.stepError.set(`Please complete required partner field (${dCat.name}): ${pf.label}`);
              return;
            }
          }
          const partErrs = this.partnerEligibilityIssuesFor(dCat.id);
          if (partErrs.length > 0) {
            this.stepError.set(`${partErrs[0].title}: ${partErrs[0].message}`);
            return;
          }
        }
      }
    }
    const maxIdx = this.wizardSteps().length - 1;
    const nextIdx = Math.min(maxIdx, this.wizardStepIndex() + 1);
    this.rawWizardStepIndex.set(nextIdx);
    this.runEligibilityPreCheck();
  }

  protected customValues: Record<string, CustomValueInput> = {};
  protected readonly uploadingPartnerCategoryId = signal<string | null>(null);
  protected partnerByCategory: Record<string, PartnerDraftEntry> = {};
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
    return gameFormatDisplayBadge(cat);
  }

  protected roleInfo(cat: PublicCategoryDto) {
    return describeCategoryRole(cat);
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
    this.scheduleEligibilityPreCheck();
  }

  protected effectiveStep1MaxDisplay(): string | null {
    return effectiveCategoryMaxDisplay(this.portal()?.tournament?.categoryLimitRule);
  }

  protected categoryBlockReason(candidateId: string): string | null {
    return checkCategoryBlockReason(
      this.portal()?.tournament?.categoryLimitRule,
      this.selectedCategoryIds(),
      candidateId,
    );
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
        partnerDateOfBirth: '',
        partnerGender: defGender,
        partnerClubName: '',
        partnerWanted: false,
        partnerNotes: '',
        teamName: '',
        customValues: {},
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
      partnerDateOfBirth: string;
      partnerGender: string;
      partnerClubName: string;
      partnerWanted: boolean;
      partnerNotes: string;
      teamName: string;
      customValues: Record<string, CustomValueInput>;
    }>,
  ): void {
    const cur = this.getPartnerDraft(cid);
    this.partnerByCategory = { ...this.partnerByCategory, [cid]: { ...cur, ...patch } };
    this.scheduleEligibilityPreCheck();
  }

  protected onPlayerCustomValuesChanged(values: Record<string, CustomValueInput>): void {
    this.customValues = values;
    this.scheduleEligibilityPreCheck();
  }

  protected playerEligibilityIssues() {
    return (this.eligibilityCheck()?.issues ?? []).filter(
      (i) => i.scope === 'PLAYER' && i.severity === 'ERROR',
    );
  }

  protected partnerEligibilityIssuesFor(cid: string) {
    return (this.eligibilityCheck()?.issues ?? []).filter(
      (i) => i.scope === 'PARTNER' && i.severity === 'ERROR' && (!i.categoryId || i.categoryId === cid),
    );
  }

  private scheduleEligibilityPreCheck(): void {
    if (this.eligibilityTimer) clearTimeout(this.eligibilityTimer);
    this.eligibilityTimer = setTimeout(() => this.runEligibilityPreCheck(), 300);
  }

  protected runEligibilityPreCheck(): void {
    if (!this.token || !this.portal()?.accessible) return;
    const v = this.regForm.getRawValue();
    const firstDouble = this.selectedDoublesCategories()[0];
    const pd = firstDouble ? this.getPartnerDraft(firstDouble.id) : null;
    this.api
      .checkTokenizedEligibility(this.token, {
        selectedCategoryIds: this.selectedCategoryIds(),
        fullName: v.fullName,
        email: v.email,
        phone: v.phone,
        gender: v.gender,
        dateOfBirth: v.dateOfBirth || null,
        clubName: v.clubName,
        customValues: Object.values(this.customValues),
        partner: pd
          ? {
              fullName: pd.partnerFullName,
              email: pd.partnerEmail,
              phone: pd.partnerPhone,
              gender: pd.partnerGender,
              dateOfBirth: pd.partnerDateOfBirth || null,
              partnerWanted: pd.partnerWanted,
              customValues: Object.values(pd.customValues),
            }
          : undefined,
      })
      .subscribe({
        next: (res) => this.eligibilityCheck.set(res),
        error: () => {},
      });
  }

  protected partnerDynamicFieldsFor(cat: PublicCategoryDto): DynamicFormFieldDto[] {
    const fields = this.portal()?.tournament?.formFields ?? [];
    const byKey = new Map<string, DynamicFormFieldDto>();
    for (const f of fields) {
      if (!f.categoryId) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    for (const f of fields) {
      if (f.categoryId === cat.id) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    return [...byKey.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  protected updatePartnerCustomValues(cid: string, values: Record<string, CustomValueInput>): void {
    this.updatePartnerDraft(cid, { customValues: values });
  }

  protected uploadPartnerFile(cid: string, sel: DynamicFileSelection): void {
    this.uploadingPartnerCategoryId.set(cid);
    this.uploadingFieldKey.set(sel.fieldKey);
    this.submitError.set('');
    this.api.uploadTokenizedFile(this.token, sel.file, sel.maxFileMb).subscribe({
      next: (uploaded) => {
        const cur = this.getPartnerDraft(cid);
        this.updatePartnerDraft(cid, {
          customValues: {
            ...cur.customValues,
            [sel.fieldKey]: {
              fieldKey: sel.fieldKey,
              valueText: uploaded.filename,
              fileAssetId: uploaded.assetId,
            },
          },
        });
        this.uploadingFieldKey.set(null);
        this.uploadingPartnerCategoryId.set(null);
      },
      error: (err) => {
        this.uploadingFieldKey.set(null);
        this.uploadingPartnerCategoryId.set(null);
        this.submitError.set(err?.error?.detail ?? 'Partner file upload failed.');
      },
    });
  }

  private buildPartnerCustomValues(cid: string): CustomValueInput[] {
    const pd = this.getPartnerDraft(cid);
    if (pd.partnerWanted) return [];
    return Object.values(pd.customValues).filter(
      (item) => (item.valueText != null && item.valueText.trim().length > 0) || !!item.fileAssetId,
    );
  }

  protected isCategoryOpenException(cid: string): boolean {
    return isCategoryAgeBypassed(this.portal()?.tournament?.categoryLimitRule, cid);
  }

  protected isCategoryExemptException(cid: string): boolean {
    return isCategoryExemptFromMaxLimit(this.portal()?.tournament?.categoryLimitRule, cid);
  }

  protected isValidEmail(val: string | null | undefined): boolean {
    return isValidEmailAddress(val);
  }

  protected isValidPhone(val: string | null | undefined, required: boolean): boolean {
    return isValidMobileNumber(val, required);
  }

  protected isCategoryMixed(cat: PublicCategoryDto): boolean {
    return isCategoryMixedFormat(cat);
  }

  protected samePersonPartnerWarningFor(cat: PublicCategoryDto): string | null {
    const draft = this.getPartnerDraft(cat.id);
    const v = this.regForm.getRawValue();
    return detectSamePersonPartnerConflict(
      { fullName: v.fullName, email: v.email, phone: v.phone },
      { email: draft.partnerEmail, phone: draft.partnerPhone, partnerWanted: draft.partnerWanted },
      cat.name,
    );
  }

  protected anySamePersonPartnerWarning(): string | null {
    for (const c of this.selectedDoublesCategories()) {
      const msg = this.samePersonPartnerWarningFor(c);
      if (msg) return msg;
    }
    return null;
  }

  protected copyablePartnerSourceFor(targetCid: string): PublicCategoryDto | null {
    for (const c of this.selectedDoublesCategories()) {
      if (c.id === targetCid) continue;
      const d = this.partnerByCategory[c.id];
      if (d && !d.partnerWanted && d.partnerFullName.trim() && d.partnerEmail.trim()) {
        return c;
      }
    }
    return null;
  }

  protected copyPartnerFrom(sourceCid: string, targetCid: string): void {
    const src = this.getPartnerDraft(sourceCid);
    const targetCat = this.portal()?.tournament?.categories.find((c) => c.id === targetCid);
    const g1 = this.regForm.controls.gender.value;
    const expectedMixedGender =
      targetCat && this.isCategoryMixed(targetCat) ? (g1 === 'MALE' ? 'FEMALE' : 'MALE') : src.partnerGender;
    this.updatePartnerDraft(targetCid, {
      partnerWanted: false,
      teamName: src.teamName,
      partnerFullName: src.partnerFullName,
      partnerEmail: src.partnerEmail,
      partnerPhone: src.partnerPhone,
      partnerDateOfBirth: src.partnerDateOfBirth,
      partnerGender: expectedMixedGender,
      partnerClubName: src.partnerClubName,
      customValues: { ...src.customValues },
    });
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
    this.regForm.valueChanges.subscribe(() => this.scheduleEligibilityPreCheck());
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
          this.runEligibilityPreCheck();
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

  ngOnDestroy(): void {
    if (this.eligibilityTimer) clearTimeout(this.eligibilityTimer);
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
          partnerDateOfBirth: pd && !pd.partnerWanted ? (pd.partnerDateOfBirth || null) : null,
          partnerGender: pd ? pd.partnerGender : v.partnerGender,
          partnerClubName: pd && !pd.partnerWanted ? (pd.partnerClubName.trim() || undefined) : undefined,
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
        partnerDateOfBirth: pd && !pd.partnerWanted ? (pd.partnerDateOfBirth || null) : null,
        partnerGender: pd ? pd.partnerGender : undefined,
        partnerClubName: pd && !pd.partnerWanted ? (pd.partnerClubName.trim() || undefined) : undefined,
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
