import { isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CustomValueInput,
  DynamicFormFieldDto,
  EligibilityPreCheckResponse,
} from '../../core/players/player-registration.service';
import {
  MultiCategoryRegistrationResponse,
  PublicCategoryDto,
  PublicLiveMatchDto,
  PublicMatchDto,
  PublicPortalApiService,
  PublicRegistrationResponse,
  PublicStandingDto,
  PublicTournamentDetailDto,
} from '../../core/public/public-portal.service';
import {
  DynamicFileSelection,
  DynamicFormFieldsRendererComponent,
} from '../../shared/ui/dynamic-form-fields-renderer.component';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
import { MaRegistrationCountdownBarComponent } from '../../shared/ui/ma-registration-countdown-bar.component';
import {
  checkCategoryBlockReason,
  describeCategoryRole,
  detectSamePersonPartnerConflict,
  effectiveCategoryMaxDisplay,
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
  selector: 'app-public-tournament-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    TosBrandLogoComponent,
    TosStatusBadgeComponent,
    DynamicFormFieldsRendererComponent,
    MaPlayerAvatarGroupComponent,
    MaRegistrationCountdownBarComponent,
    MaRegistrationRoleBannerComponent,
  ],
  template: `
    <div class="min-h-dvh bg-[#F5F7FC] text-[#0F172A]">
      <!-- Top Bar -->
      <header class="bg-white border-b border-[#E2E8F0] pt-[env(safe-area-inset-top)]">
        <div class="max-w-6xl mx-auto px-3 sm:px-4 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <a routerLink="/" class="shrink-0"><app-tos-brand-logo theme="light" /></a>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold">
            <a routerLink="/tournaments" class="inline-flex items-center min-h-[36px] sm:min-h-0 text-[#475569] hover:text-[#0755FF]">Directory</a>
            <a routerLink="/rankings" class="inline-flex items-center min-h-[36px] sm:min-h-0 text-[#475569] hover:text-[#0755FF]">Rankings</a>
            <a routerLink="/player/portal" class="inline-flex items-center min-h-[36px] sm:min-h-0 text-[#0755FF] hover:underline">Player Self-Service</a>
            <a routerLink="/auth/login" class="tos-btn-secondary !min-h-[36px] sm:!min-h-[34px] px-3 py-1.5 text-xs whitespace-nowrap">Organizer Sign In</a>
          </div>
        </div>
      </header>

      <main class="max-w-6xl mx-auto px-4 py-6 space-y-5">
        @if (notFound()) {
          <section class="tos-card p-8 text-center space-y-2">
            <h1 class="text-xl font-bold text-[#0F172A]">Tournament Not Published</h1>
            <p class="text-xs text-[#64748B]">This tournament is either in Draft mode or does not exist publicly.</p>
          </section>
        } @else if (detail(); as t) {
          <!-- Public Hero Banner -->
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-6 space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p class="text-xs text-[#00DCE5] font-semibold">{{ t.organizationName }} · {{ t.level }}</p>
                <h1 class="text-2xl sm:text-3xl font-black">{{ t.name }}</h1>
                <p class="text-xs text-slate-200 mt-1">
                  {{ t.venueName || 'Venue TBD' }} · {{ t.city || 'India' }}
                  @if (t.startDate) { · {{ t.startDate }} → {{ t.endDate || t.startDate }} }
                </p>
              </div>
              <app-tos-status-badge [label]="t.status" tone="success" />
            </div>

            <nav class="flex flex-wrap gap-2 pt-2 border-t border-white/15 text-xs font-semibold">
              <a [routerLink]="['/t', t.slug]" class="rounded-lg px-3 py-1.5" [class]="section() === 'home' ? 'bg-white text-[#06182F]' : 'bg-white/10 text-white hover:bg-white/20'">Overview</a>
              <a [routerLink]="['/t', t.slug, 'register']" class="rounded-lg px-3 py-1.5" [class]="section() === 'register' ? 'bg-white text-[#06182F]' : 'bg-white/10 text-white hover:bg-white/20'">Register</a>
              <a [routerLink]="['/t', t.slug, 'draws']" class="rounded-lg px-3 py-1.5" [class]="section() === 'draws' ? 'bg-white text-[#06182F]' : 'bg-white/10 text-white hover:bg-white/20'">Draws</a>
              <a [routerLink]="['/t', t.slug, 'schedule']" class="rounded-lg px-3 py-1.5" [class]="section() === 'schedule' ? 'bg-white text-[#06182F]' : 'bg-white/10 text-white hover:bg-white/20'">Schedule</a>
              <a [routerLink]="['/t', t.slug, 'live']" class="rounded-lg px-3 py-1.5" [class]="section() === 'live' ? 'bg-white text-[#06182F]' : 'bg-white/10 text-white hover:bg-white/20'">Live Scores</a>
              <a [routerLink]="['/t', t.slug, 'results']" class="rounded-lg px-3 py-1.5" [class]="section() === 'results' ? 'bg-white text-[#06182F]' : 'bg-white/10 text-white hover:bg-white/20'">Results</a>
            </nav>
          </section>

          <!-- HOME SECTION -->
          @if (section() === 'home') {
            <section class="grid gap-4 md:grid-cols-2">
              @for (c of t.categories; track c.id) {
                <div class="tos-card p-5 flex items-center justify-between gap-3">
                  <div>
                    <span class="text-xs font-bold text-[#0755FF]">{{ c.code }} · {{ c.matchFormat }}</span>
                    <h2 class="text-base font-bold text-[#0F172A]">{{ c.name }}</h2>
                    <p class="text-xs text-[#64748B]">{{ c.drawFormat }} · {{ c.registeredCount }} / {{ c.maxEntries }} filled</p>
                  </div>
                  <div class="text-right space-y-1.5">
                    <p class="text-sm font-black">{{ c.entryFeeMinor === 0 ? 'FREE' : (c.entryFeeMinor / 100) + ' ' + c.currency }}</p>
                    <a [routerLink]="['/t', t.slug, 'register']" class="inline-block tos-btn-primary text-xs px-3 py-1.5">Register →</a>
                  </div>
                </div>
              }
            </section>
          }

          <!-- SELF-REGISTRATION SECTION -->
          @if (section() === 'register') {
            <section class="tos-card p-6 max-w-3xl space-y-4">
              <app-ma-registration-countdown-bar
                [tournamentClosesAt]="t.registrationClosesAt"
                [tournamentStartDate]="t.startDate"
                [tournamentName]="t.name"
              />
              <div>
                <h2 class="text-lg font-bold text-[#0F172A]">Player Self-Registration</h2>
                @if (t.ruleSummaryText; as rs) {
                  <p class="mt-2 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1.5 text-[11px] font-medium text-[#1E40AF]">
                    {{ rs }}
                  </p>
                }
              </div>
              <form [formGroup]="regForm" (ngSubmit)="submitRegistration()" class="space-y-4 text-sm">
                <!-- Multi-Step Progress Header -->
                <nav aria-label="Registration Steps" class="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                  <div class="flex items-center justify-between text-xs">
                    <span class="font-bold text-[#14243A]">
                      Step {{ slugStepIndex() + 1 }} of {{ slugWizardSteps().length }} · {{ slugWizardSteps()[slugStepIndex()]?.label }}
                    </span>
                    <span class="font-semibold text-[#2563EB]">
                      {{ Math.round(((slugStepIndex() + 1) / slugWizardSteps().length) * 100) }}%
                    </span>
                  </div>
                  <ol class="grid gap-1.5" [style.grid-template-columns]="'repeat(' + slugWizardSteps().length + ', minmax(0, 1fr))'">
                    @for (st of slugWizardSteps(); track st.id; let sIdx = $index) {
                      <li>
                        <button
                          type="button"
                          class="w-full rounded-lg border px-2 py-1.5 text-left flex items-center gap-1.5 text-[11px] cursor-pointer disabled:cursor-default"
                          [class]="sIdx === slugStepIndex()
                            ? 'border-[#2563EB] bg-white text-[#1D4ED8] font-bold'
                            : (sIdx < slugStepIndex() ? 'border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold' : 'border-[#E2E8F0] bg-white/70 text-[#64748B]')"
                          [disabled]="sIdx > slugStepIndex()"
                          (click)="goToSlugStep(sIdx)"
                        >
                          <span
                            class="w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-bold shrink-0"
                            [class]="sIdx === slugStepIndex() ? 'bg-[#2563EB] text-white' : (sIdx < slugStepIndex() ? 'bg-[#16A34A] text-white' : 'bg-slate-200 text-[#475569]')"
                          >
                            {{ sIdx < slugStepIndex() ? '✓' : (sIdx + 1) }}
                          </span>
                          <span class="truncate hidden sm:inline">{{ st.label }}</span>
                        </button>
                      </li>
                    }
                  </ol>
                </nav>

                <!-- Step 1: Category Selection Card -->
                @if (slugCurrentStepId() === 'categories') {
                  <div class="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-[#F8FAFC] via-white to-indigo-50/70 p-4 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs font-bold uppercase tracking-wider text-[#14243A]">Step 1 · Competition Categories *</span>
                      <span class="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                        {{ selectedSlugCategoryIds().length }} selected
                        @if (effectiveSlugMaxDisplay(); as maxCap) {
                          / {{ maxCap }}
                        }
                      </span>
                    </div>
                    <div class="grid gap-2.5 sm:grid-cols-2">
                      @for (c of t.categories; track c.id) {
                        <label
                          class="rounded-xl border p-3 flex items-start gap-2.5 cursor-pointer transition-colors text-xs"
                          [class]="isSlugCategorySelected(c.id) ? 'border-[#2563EB] bg-white shadow-sm ring-1 ring-[#2563EB]/25' : (slugCategoryBlockReason(c.id) ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed' : 'border-[#E2E8F0] bg-white/90 hover:border-[#94A3B8]')"
                        >
                          <input
                            type="checkbox"
                            class="mt-0.5"
                            [checked]="isSlugCategorySelected(c.id)"
                            [disabled]="!isSlugCategorySelected(c.id) && !!slugCategoryBlockReason(c.id)"
                            (change)="toggleSlugCategorySelection(c, $any($event.target).checked)"
                          />
                          <div class="min-w-0 flex-1 space-y-1">
                            <div class="flex items-center justify-between gap-2">
                              <span class="font-bold text-[#0F172A] truncate">{{ c.name }}</span>
                              <span class="font-semibold text-[#0755FF] shrink-0">
                                {{ c.entryFeeMinor === 0 ? 'FREE' : (c.entryFeeMinor / 100).toFixed(0) + ' ' + c.currency }}
                              </span>
                            </div>
                            <div class="flex flex-wrap items-center gap-1.5">
                              <span class="rounded-full border px-2 py-0.5 text-[10px] font-bold" [class]="slugRoleInfo(c).pillClass">
                                {{ slugRoleInfo(c).pillLabel }}
                              </span>
                              @if (isSlugCategoryOpenException(c.id)) {
                                <span class="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#0F766E]">
                                  Open Exception · Any Age
                                </span>
                              }
                              @if (isSlugCategoryExemptException(c.id)) {
                                <span class="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                                  Bonus Slot
                                </span>
                              }
                              <span class="text-[11px] text-[#64748B]">{{ c.registeredCount }}/{{ c.maxEntries }} filled</span>
                            </div>
                            @if (!isSlugCategorySelected(c.id) && slugCategoryBlockReason(c.id); as blk) {
                              <p class="text-[10px] font-semibold text-[#B91C1C]">{{ blk }}</p>
                            }
                          </div>
                        </label>
                      }
                    </div>
                    <app-ma-registration-role-banner
                      context="step1"
                      [selectedCategories]="selectedSlugCategoriesList()"
                      [allCategories]="t.categories"
                      [playerName]="regForm.controls.fullName.value"
                      [playerGender]="regForm.controls.gender.value"
                    />
                  </div>
                }

                <!-- Step 2: Primary Player Details + Custom Fields Unified Blue Card -->
                @if (slugCurrentStepId() === 'player') {
                  <div class="rounded-2xl border-2 border-[#93C5FD] bg-gradient-to-br from-[#EFF6FF]/90 via-[#F8FBFF] to-[#E0F2FE]/60 p-4 space-y-3.5">
                    <app-ma-registration-role-banner
                      context="player"
                      [selectedCategories]="selectedSlugCategoriesList()"
                      [allCategories]="t.categories"
                      [playerName]="regForm.controls.fullName.value"
                      [playerGender]="regForm.controls.gender.value"
                      (editCategories)="goToSlugStepById('categories')"
                    />
                    <div class="flex items-center gap-2 border-b border-blue-200/80 pb-2.5">
                      <span class="rounded-full bg-[#2563EB] text-white px-2.5 py-0.5 text-[10px] font-bold uppercase">Player 1</span>
                      <p class="text-xs font-bold text-[#0F172A]">Primary Player &amp; Organization Details</p>
                    </div>
                    <div class="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label for="pub-reg-name" class="block text-xs font-semibold text-[#1E293B] mb-1">Player Full Name *</label>
                        <input id="pub-reg-name" type="text" formControlName="fullName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="pub-reg-email" class="block text-xs font-semibold text-[#1E293B] mb-1">Email *</label>
                        <input id="pub-reg-email" type="email" formControlName="email" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                        @if (regForm.controls.email.touched && !isValidSlugEmail(regForm.controls.email.value)) {
                          <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid email address.</p>
                        }
                      </div>
                      <div>
                        <label for="pub-reg-phone" class="block text-xs font-semibold text-[#1E293B] mb-1">Mobile Number</label>
                        <input id="pub-reg-phone" type="tel" inputmode="tel" formControlName="phone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="+91 98XXXXXXXX" />
                        @if (regForm.controls.phone.value.trim() && !isValidSlugPhone(regForm.controls.phone.value, false)) {
                          <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid 10-15 digit mobile number.</p>
                        }
                      </div>
                      <div>
                        <label for="pub-reg-dob" class="block text-xs font-semibold text-[#1E293B] mb-1">Date of Birth</label>
                        <input id="pub-reg-dob" type="date" formControlName="dateOfBirth" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="pub-reg-gender" class="block text-xs font-semibold text-[#1E293B] mb-1">Gender *</label>
                        <select id="pub-reg-gender" formControlName="gender" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                          <option value="MALE">Male</option>
                          <option value="FEMALE">Female</option>
                        </select>
                      </div>
                      <div>
                        <label for="pub-reg-club" class="block text-xs font-semibold text-[#1E293B] mb-1">
                          Club / Organization / Unit
                          @if ((t.clubOptions?.length ?? 0) > 0) {
                            <span class="text-[#DC2626]">*</span>
                          }
                        </label>
                        @if ((t.clubOptions?.length ?? 0) > 0) {
                          <select id="pub-reg-club" formControlName="clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                            <option value="">Select Club / Organization / Unit / Region…</option>
                            @for (co of t.clubOptions ?? []; track co) {
                              <option [value]="co">{{ co }}</option>
                            }
                          </select>
                          <p class="text-[10px] text-[#475569] mt-1">Used for fair Draw &amp; Fixture separation across clubs, cities, states &amp; regions.</p>
                        } @else {
                          <input id="pub-reg-club" type="text" formControlName="clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                        }
                      </div>
                    </div>
                    @if (visibleDynamicFields().length > 0) {
                      <div class="border-t border-blue-200/80 pt-3 space-y-2">
                        <p class="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">Organization &amp; Custom Fields</p>
                        <app-dynamic-form-fields-renderer
                          [fields]="visibleDynamicFields()"
                          [values]="customValues"
                          (valuesChange)="customValues = $event; scheduleSlugPreCheck()"
                          [uploadingFieldKey]="uploadingSlugScope() === 'player' ? uploadingSlugFieldKey() : null"
                          [gridLayout]="true"
                          (fileSelected)="uploadSlugFile('player', $event)"
                          idPrefix="slugdyn_"
                        />
                      </div>
                    }
                    @if (slugEligibilityCheck(); as sec) {
                      @if (sec.identityProvided || sec.issues.length > 0 || (t.categoryLimitRule?.enabled ?? false)) {
                        <div
                          class="rounded-xl border p-3 text-xs space-y-1.5"
                          [class]="slugPlayerIssues().length > 0 ? 'border-red-300 bg-red-50' : (sec.identityProvided ? 'border-emerald-300 bg-emerald-50/80' : 'border-blue-200 bg-white')"
                        >
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <p class="font-bold" [class]="slugPlayerIssues().length > 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'">{{ sec.summaryBanner }}</p>
                            @if (sec.identityRuleActive) {
                              <span class="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold">Unique ID: {{ sec.identityAttributeLabels.join(' + ') }}</span>
                            }
                          </div>
                          @for (iss of slugPlayerIssues(); track iss.title + iss.message) {
                            <p class="rounded bg-white border border-red-200 px-2.5 py-1.5 text-[11px] text-[#991B1B]">
                              <strong>{{ iss.title }}:</strong> {{ iss.message }}
                            </p>
                          }
                        </div>
                      }
                    }
                  </div>
                }

                <!-- Step 3: Doubles / Mixed Doubles Partner Cards (Distinct Teal / Amber Styling) -->
                @if (slugCurrentStepId() === 'partner' && selectedSlugDoublesCategories().length > 0) {
                  <div class="space-y-4">
                    <app-ma-registration-role-banner
                      context="partner"
                      [selectedCategories]="selectedSlugCategoriesList()"
                      [allCategories]="t.categories"
                      [playerName]="regForm.controls.fullName.value"
                      [playerGender]="regForm.controls.gender.value"
                      (editCategories)="goToSlugStepById('categories')"
                    />
                    @for (dCat of selectedSlugDoublesCategories(); track dCat.id) {
                      <div
                        class="rounded-2xl border-2 p-4 space-y-3"
                        [class]="isSlugCatMixed(dCat) ? 'border-amber-300 bg-gradient-to-br from-amber-50/90 via-[#FFFDF7] to-orange-50/65' : 'border-teal-300 bg-gradient-to-br from-teal-50/90 via-[#F6FEFC] to-emerald-50/70'"
                      >
                        <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5" [class]="isSlugCatMixed(dCat) ? 'border-amber-200' : 'border-teal-200'">
                          <div class="flex items-start gap-2">
                            <span
                              class="rounded-full text-white px-2.5 py-0.5 text-[10px] font-bold uppercase shrink-0 mt-0.5"
                              [class]="isSlugCatMixed(dCat) ? 'bg-[#D97706]' : 'bg-[#0D9488]'"
                            >
                              {{ isSlugCatMixed(dCat) ? 'Mixed Partner' : 'Doubles Partner' }}
                            </span>
                            <div>
                              <p class="text-xs font-bold text-[#0F172A]">
                                {{ dCat.name }} — {{ isSlugCatMixed(dCat) ? 'Mixed Doubles Pair (1 Male + 1 Female Required)' : 'Doubles Pair & Partner Details' }}
                              </p>
                              <p class="text-[11px] text-[#475569]">
                                @if (isSlugCatMixed(dCat)) {
                                  You are <strong>{{ regForm.controls.gender.value }}</strong> — Partner must be <strong>{{ regForm.controls.gender.value === 'MALE' ? 'FEMALE' : 'MALE' }}</strong>.
                                } @else {
                                  Enter Player 2's identity and custom details for {{ dCat.name }}.
                                }
                              </p>
                            </div>
                          </div>
                          <div class="flex flex-wrap items-center gap-3">
                            @if (copyableSlugPartnerSourceFor(dCat.id); as copySrc) {
                              <button
                                type="button"
                                class="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:border-[#0D9488] cursor-pointer"
                                (click)="copySlugPartnerFrom(copySrc.id, dCat.id)"
                              >
                                Copy partner from {{ copySrc.name }}
                              </button>
                            }
                            <label class="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer" [class]="isSlugCatMixed(dCat) ? 'text-[#B45309]' : 'text-[#0F766E]'">
                              <input
                                type="checkbox"
                                [checked]="getSlugPartnerDraft(dCat.id).partnerWanted"
                                (change)="updateSlugPartnerDraft(dCat.id, { partnerWanted: $any($event.target).checked })"
                              />
                              <span>Need a partner</span>
                            </label>
                          </div>
                        </div>

                        <div class="rounded-xl border bg-white/85 px-3 py-2 flex flex-wrap items-center gap-2 text-[11px]" [class]="isSlugCatMixed(dCat) ? 'border-amber-200' : 'border-teal-200'">
                          <span class="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 font-semibold text-[#1D4ED8]">
                            Player 1 (You): {{ regForm.controls.fullName.value.trim() || 'You' }} ({{ regForm.controls.gender.value }})
                          </span>
                          <span class="font-bold text-[#64748B]">+</span>
                          <span class="rounded-md border px-2 py-0.5 font-semibold" [class]="isSlugCatMixed(dCat) ? 'bg-amber-50 border-amber-200 text-[#B45309]' : 'bg-teal-50 border-teal-200 text-[#0F766E]'">
                            Player 2 (Partner): {{ getSlugPartnerDraft(dCat.id).partnerWanted ? 'Open Partner Pool' : (getSlugPartnerDraft(dCat.id).partnerFullName.trim() || 'Enter teammate below') }}
                          </span>
                        </div>

                        @if (getSlugPartnerDraft(dCat.id).partnerWanted) {
                          <div>
                            <label [for]="'pub-pnotes-' + dCat.id" class="block text-xs font-semibold text-[#334155] mb-1">Partner Preference / Skill Note</label>
                            <input
                              [id]="'pub-pnotes-' + dCat.id"
                              type="text"
                              [ngModel]="getSlugPartnerDraft(dCat.id).partnerNotes"
                              [ngModelOptions]="{ standalone: true }"
                              (ngModelChange)="updateSlugPartnerDraft(dCat.id, { partnerNotes: $event })"
                              class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                              placeholder="e.g. Looking for intermediate partner"
                            />
                          </div>
                        } @else {
                          <div class="grid sm:grid-cols-2 gap-3">
                            <div>
                              <label [for]="'pub-pname-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Full Name *</label>
                              <input
                                [id]="'pub-pname-' + dCat.id"
                                type="text"
                                [ngModel]="getSlugPartnerDraft(dCat.id).partnerFullName"
                                [ngModelOptions]="{ standalone: true }"
                                (ngModelChange)="updateSlugPartnerDraft(dCat.id, { partnerFullName: $event })"
                                class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                              />
                            </div>
                            <div>
                              <label [for]="'pub-pemail-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Email *</label>
                              <input
                                [id]="'pub-pemail-' + dCat.id"
                                type="email"
                                [ngModel]="getSlugPartnerDraft(dCat.id).partnerEmail"
                                [ngModelOptions]="{ standalone: true }"
                                (ngModelChange)="updateSlugPartnerDraft(dCat.id, { partnerEmail: $event })"
                                class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                              />
                              @if (getSlugPartnerDraft(dCat.id).partnerEmail.trim() && !isValidSlugEmail(getSlugPartnerDraft(dCat.id).partnerEmail)) {
                                <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid partner email address.</p>
                              }
                            </div>
                            <div>
                              <label [for]="'pub-pphone-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Mobile Number</label>
                              <input
                                [id]="'pub-pphone-' + dCat.id"
                                type="tel"
                                inputmode="tel"
                                [ngModel]="getSlugPartnerDraft(dCat.id).partnerPhone"
                                [ngModelOptions]="{ standalone: true }"
                                (ngModelChange)="updateSlugPartnerDraft(dCat.id, { partnerPhone: $event })"
                                class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                placeholder="+91 98XXXXXXXX"
                              />
                              @if (getSlugPartnerDraft(dCat.id).partnerPhone.trim() && !isValidSlugPhone(getSlugPartnerDraft(dCat.id).partnerPhone, false)) {
                                <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid 10-15 digit partner mobile number.</p>
                              }
                            </div>
                            <div>
                              <label [for]="'pub-pdob-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Date of Birth</label>
                              <input
                                [id]="'pub-pdob-' + dCat.id"
                                type="date"
                                [ngModel]="getSlugPartnerDraft(dCat.id).partnerDateOfBirth"
                                [ngModelOptions]="{ standalone: true }"
                                (ngModelChange)="updateSlugPartnerDraft(dCat.id, { partnerDateOfBirth: $event })"
                                class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                              />
                            </div>
                            <div>
                              <label [for]="'pub-pgender-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Gender *</label>
                              <select
                                [id]="'pub-pgender-' + dCat.id"
                                [ngModel]="getSlugPartnerDraft(dCat.id).partnerGender"
                                [ngModelOptions]="{ standalone: true }"
                                (ngModelChange)="updateSlugPartnerDraft(dCat.id, { partnerGender: $event })"
                                class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                              >
                                <option value="MALE">Male</option>
                                <option value="FEMALE">Female</option>
                              </select>
                            </div>
                            <div>
                              <label [for]="'pub-pclub-' + dCat.id" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Club / Organization / Unit</label>
                              @if ((t.clubOptions?.length ?? 0) > 0) {
                                <select
                                  [id]="'pub-pclub-' + dCat.id"
                                  [ngModel]="getSlugPartnerDraft(dCat.id).partnerClubName"
                                  [ngModelOptions]="{ standalone: true }"
                                  (ngModelChange)="updateSlugPartnerDraft(dCat.id, { partnerClubName: $event })"
                                  class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                >
                                  <option value="">Same as Player 1 or select Club / Unit / Region…</option>
                                  @for (co of t.clubOptions ?? []; track co) {
                                    <option [value]="co">{{ co }}</option>
                                  }
                                </select>
                                <p class="text-[10px] text-[#475569] mt-1">Used for fair Draw &amp; Fixture separation across clubs, cities, states &amp; regions.</p>
                              } @else {
                                <input
                                  [id]="'pub-pclub-' + dCat.id"
                                  type="text"
                                  [ngModel]="getSlugPartnerDraft(dCat.id).partnerClubName"
                                  [ngModelOptions]="{ standalone: true }"
                                  (ngModelChange)="updateSlugPartnerDraft(dCat.id, { partnerClubName: $event })"
                                  class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                                />
                              }
                            </div>
                          </div>
                          @if (slugPartnerDynamicFieldsFor(dCat).length > 0) {
                            <div class="border-t pt-3 space-y-2" [class]="isSlugCatMixed(dCat) ? 'border-amber-200/80' : 'border-teal-200/80'">
                              <p class="text-[11px] font-bold uppercase tracking-wider" [class]="isSlugCatMixed(dCat) ? 'text-[#B45309]' : 'text-[#0F766E]'">
                                Partner Organization &amp; Custom Fields
                              </p>
                              <app-dynamic-form-fields-renderer
                                [fields]="slugPartnerDynamicFieldsFor(dCat)"
                                [values]="getSlugPartnerDraft(dCat.id).customValues"
                                (valuesChange)="updateSlugPartnerCustomValues(dCat.id, $event)"
                                [uploadingFieldKey]="uploadingSlugScope() === 'partner' && uploadingSlugPartnerCatId() === dCat.id ? uploadingSlugFieldKey() : null"
                                [gridLayout]="true"
                                (fileSelected)="uploadSlugPartnerFile(dCat.id, $event)"
                                [idPrefix]="'slugpdyn_' + dCat.id + '_'"
                              />
                            </div>
                          }
                          @if (samePersonSlugPartnerWarningFor(dCat); as spw) {
                            <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626]">
                              {{ spw }}
                            </p>
                          }
                          @if (mixedSlugGenderWarningFor(dCat); as mw) {
                            <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626]">
                              {{ mw }}
                            </p>
                          }
                          @for (piss of slugPartnerIssuesFor(dCat.id); track piss.title + piss.message) {
                            <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626]">
                              {{ piss.title }}: {{ piss.message }}
                            </p>
                          }
                        }
                      </div>
                    }
                  </div>
                }

                <!-- Final Step: Review & Submit -->
                @if (slugCurrentStepId() === 'review') {
                  <div class="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 p-4 space-y-3 text-xs">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
                      <p class="font-bold text-sm text-[#0F172A]">Confirm Your Registration</p>
                      <button type="button" class="text-[#2563EB] font-semibold hover:underline cursor-pointer" (click)="goToSlugStepById('categories')">Change Categories</button>
                    </div>
                    <div class="rounded-xl border border-[#CBD5E1] bg-white divide-y divide-[#F1F5F9]">
                      @for (sc of selectedSlugCategoriesList(); track sc.id) {
                        <div class="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                          <div class="flex items-center gap-2 min-w-0">
                            <span class="rounded-full border px-2 py-0.5 text-[10px] font-bold" [class]="slugRoleInfo(sc).pillClass">
                              {{ sc.matchFormat === 'DOUBLES' ? 'Pair' : 'Solo' }}
                            </span>
                            <span class="font-bold text-[#0F172A]">{{ sc.name }}</span>
                          </div>
                          @if (sc.matchFormat === 'DOUBLES') {
                            <span class="font-semibold text-[#0F766E]">
                              {{ regForm.controls.fullName.value.trim() || 'You' }}
                              &amp;
                              {{ getSlugPartnerDraft(sc.id).partnerWanted ? 'Open Partner Pool' : (getSlugPartnerDraft(sc.id).partnerFullName.trim() || 'Partner') }}
                            </span>
                          } @else {
                            <span class="font-semibold text-[#1D4ED8]">Solo: {{ regForm.controls.fullName.value.trim() || 'You' }}</span>
                          }
                        </div>
                      }
                    </div>
                    <p>Player 1: <strong>{{ regForm.controls.fullName.value }}</strong> ({{ regForm.controls.email.value }} · {{ regForm.controls.gender.value }})</p>
                  </div>
                }

                @if (slugStepError() || regError()) {
                  <p class="text-xs font-semibold text-red-600">{{ slugStepError() || regError() }}</p>
                }

                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    class="tos-btn-secondary px-4 py-2 text-xs cursor-pointer"
                    [disabled]="slugStepIndex() === 0 || regBusy()"
                    (click)="prevSlugStep()"
                  >
                    ← Back
                  </button>
                  @if (slugCurrentStepId() !== 'review') {
                    <button
                      type="button"
                      class="tos-btn-primary px-4 py-2 text-xs cursor-pointer"
                      (click)="nextSlugStep()"
                    >
                      Next →
                    </button>
                  } @else {
                    <button
                      type="submit"
                      [disabled]="regForm.invalid || selectedSlugCategoryIds().length === 0 || regBusy() || !!anySlugMixedWarning() || !!anySlugSamePersonWarning()"
                      class="tos-btn-primary px-4 py-2 text-xs cursor-pointer"
                    >
                      {{ regBusy() ? 'Submitting...' : (selectedSlugCategoryIds().length > 1 ? 'Register for ' + selectedSlugCategoryIds().length + ' Categories' : 'Submit Entry') }}
                    </button>
                  }
                </div>
              </form>

              @if (multiRegResult(); as mres) {
                <div class="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 space-y-2.5 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="font-bold text-[#0F172A]">Multi-Category Registration Submitted! Primary Code: <span class="font-mono text-[#0755FF]">{{ mres.primaryRegistrationCode }}</span></p>
                    <app-tos-status-badge [label]="mres.registrations.length + ' CATEGORIES'" tone="success" />
                  </div>
                  <div class="grid gap-2 sm:grid-cols-2">
                    @for (item of mres.registrations; track item.registrationCode) {
                      <div class="rounded-lg border border-emerald-200 bg-white p-2.5 space-y-0.5">
                        <p class="font-bold text-[#0F172A]">{{ item.categoryName }}</p>
                        <p class="font-mono text-[#0755FF] font-semibold">{{ item.registrationCode }}</p>
                        <p class="text-[#475569]">Status: <strong>{{ item.status }}</strong> · Payment: <strong>{{ item.paymentStatus }}</strong></p>
                      </div>
                    }
                  </div>
                </div>
              }
              @if (regResult(); as res) {
                <div class="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2 text-xs">
                  <p class="font-bold text-[#0F172A]">Registration Code: <span class="font-mono text-[#0755FF]">{{ res.registrationCode }}</span></p>
                  <p>Status: <span class="font-bold">{{ res.status }}</span> · Payment: <span class="font-bold">{{ res.paymentStatus }}</span></p>
                  @if (res.paymentOrderId && res.paymentStatus !== 'PAID') {
                    <button type="button" class="tos-btn-primary text-xs px-3.5 py-2 cursor-pointer" (click)="paySandbox(res)">
                      Complete Sandbox Payment ({{ res.amountMinor / 100 }} {{ res.currency }})
                    </button>
                  }
                </div>
              }
            </section>
          }

          <!-- DRAWS SECTION -->
          @if (section() === 'draws') {
            <section class="tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Published Draws ({{ draws().length }} matches)</h2>
              @if (draws().length === 0) {
                <p class="text-xs text-[#64748B]">Draws have not been published yet.</p>
              } @else {
                <div class="divide-y divide-[#F1F5F9] text-xs">
                  @for (m of draws(); track m.matchId) {
                    <div class="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="font-bold text-[#0755FF]">{{ m.matchCode }} · {{ m.categoryCode }} ({{ m.roundName }})</span>
                        <p class="font-semibold text-[#0F172A]">{{ m.player1Name }} vs {{ m.player2Name }}</p>
                      </div>
                      <span class="font-mono font-bold">{{ m.scoreSummary || m.status }}</span>
                    </div>
                  }
                </div>
              }
            </section>
          }

          <!-- SCHEDULE SECTION -->
          @if (section() === 'schedule') {
            <section class="tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Published Court Schedule ({{ schedule().length }} matches)</h2>
              @if (schedule().length === 0) {
                <p class="text-xs text-[#64748B]">Schedule not published yet.</p>
              } @else {
                <div class="divide-y divide-[#F1F5F9] text-xs">
                  @for (m of schedule(); track m.matchId) {
                    <div class="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="font-bold text-[#0755FF]">{{ m.courtName }} · {{ m.matchCode }}</span>
                        <p class="font-semibold text-[#0F172A]">{{ m.player1Name }} vs {{ m.player2Name }}</p>
                      </div>
                      <span class="font-mono text-[#334155]">{{ m.scheduledStart || 'TBD' }}</span>
                    </div>
                  }
                </div>
              }
            </section>
          }

          <!-- LIVE SCORES SECTION (SSE live stream) -->
          @if (section() === 'live') {
            <section class="tos-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-base font-bold text-[#0F172A]">Live Court Scoreboards ({{ liveMatches().length }})</h2>
                <app-tos-status-badge [label]="sseConnected() ? 'SSE LIVE' : 'CONNECTING'" [tone]="sseConnected() ? 'live' : 'neutral'" />
              </div>
              @if (liveMatches().length === 0) {
                <p class="text-xs text-[#64748B]">No live courts active right now.</p>
              } @else {
                <div class="grid gap-3 md:grid-cols-2">
                  @for (lm of liveMatches(); track lm.matchId) {
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#06182F] text-white p-4 space-y-2">
                      <div class="flex items-center justify-between text-xs">
                        <span class="text-[#00DCE5] font-bold">{{ lm.courtName || 'Court' }} · {{ lm.matchCode }}</span>
                        <app-tos-status-badge [label]="lm.status" tone="live" />
                      </div>
                      <div class="flex items-center justify-between gap-2 text-sm font-bold">
                        <div class="flex items-center gap-2 min-w-0">
                          <app-ma-player-avatar-group [players]="lm.side1Players ?? []" [fallbackName]="lm.player1Name" size="sm" [serving]="(lm.servingSide ?? 1) === 1" />
                          <span class="truncate">{{ lm.player1Name }}</span>
                        </div>
                        <span class="font-mono text-xl text-[#00DCE5] shrink-0">{{ lm.side1Points }} – {{ lm.side2Points }}</span>
                        <div class="flex items-center justify-end gap-2 min-w-0">
                          <span class="truncate text-right">{{ lm.player2Name }}</span>
                          <app-ma-player-avatar-group [players]="lm.side2Players ?? []" [fallbackName]="lm.player2Name" size="sm" [serving]="lm.servingSide === 2" />
                        </div>
                      </div>
                      <p class="text-[11px] text-slate-300">Game {{ lm.currentGame }} · {{ lm.scoreSummary || '' }}</p>
                    </div>
                  }
                </div>
              }
            </section>
          }

          <!-- RESULTS SECTION -->
          @if (section() === 'results') {
            <section class="tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Official Results &amp; Podiums</h2>
              @if (results().length === 0) {
                <p class="text-xs text-[#64748B]">Final standings not finalized yet.</p>
              } @else {
                <div class="divide-y divide-[#F1F5F9] text-xs">
                  @for (r of results(); track r.categoryCode + r.rankPosition + r.participantName) {
                    <div class="py-2.5 flex items-center justify-between">
                      <div>
                        <span class="font-bold text-[#0755FF]">#{{ r.rankPosition }} {{ r.awardLabel }}</span>
                        <span class="ml-2 font-bold text-[#0F172A]">{{ r.participantName }}</span>
                      </div>
                      <span class="text-[#64748B]">{{ r.categoryName }} (W {{ r.matchesWon }} / L {{ r.matchesLost }})</span>
                    </div>
                  }
                </div>
              }
            </section>
          }
        }
      </main>
    </div>
  `,
})
export class PublicTournamentPage implements OnInit, OnDestroy {
  private readonly api = inject(PublicPortalApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly section = signal<'home' | 'register' | 'draws' | 'schedule' | 'live' | 'results'>('home');
  protected readonly detail = signal<PublicTournamentDetailDto | null>(null);
  protected readonly notFound = signal(false);
  protected readonly draws = signal<PublicMatchDto[]>([]);
  protected readonly schedule = signal<PublicMatchDto[]>([]);
  protected readonly liveMatches = signal<PublicLiveMatchDto[]>([]);
  protected readonly results = signal<PublicStandingDto[]>([]);
  protected readonly sseConnected = signal(false);
  protected readonly Math = Math;
  protected readonly regBusy = signal(false);
  protected readonly regError = signal('');
  protected readonly slugStepError = signal('');
  protected readonly rawSlugStepIndex = signal(0);
  protected readonly selectedSlugCategoryIds = signal<string[]>([]);
  protected readonly uploadingSlugScope = signal<'player' | 'partner' | null>(null);
  protected readonly uploadingSlugPartnerCatId = signal<string | null>(null);
  protected readonly uploadingSlugFieldKey = signal<string | null>(null);
  protected readonly slugEligibilityCheck = signal<EligibilityPreCheckResponse | null>(null);
  protected readonly regResult = signal<PublicRegistrationResponse | null>(null);
  protected readonly multiRegResult = signal<MultiCategoryRegistrationResponse | null>(null);
  private es?: EventSource;
  private slugEligibilityTimer?: ReturnType<typeof setTimeout>;
  protected customValues: Record<string, CustomValueInput> = {};
  protected slugPartnerByCategory: Record<string, PartnerDraftEntry> = {};

  protected readonly slugWizardSteps = computed(() => {
    const steps: { id: 'categories' | 'player' | 'partner' | 'review'; label: string }[] = [
      { id: 'categories', label: 'Category' },
      { id: 'player', label: 'Player 1' },
    ];
    if (this.selectedSlugDoublesCategories().length > 0) {
      steps.push({ id: 'partner', label: 'Partner' });
    }
    steps.push({ id: 'review', label: 'Confirm' });
    return steps;
  });

  protected readonly slugStepIndex = computed(() => {
    return Math.min(this.rawSlugStepIndex(), Math.max(0, this.slugWizardSteps().length - 1));
  });

  protected readonly slugCurrentStepId = computed(() => {
    return this.slugWizardSteps()[this.slugStepIndex()]?.id ?? 'categories';
  });

  protected readonly selectedSlugCategoriesList = computed<PublicCategoryDto[]>(() => {
    const ids = new Set(this.selectedSlugCategoryIds());
    return (this.detail()?.categories ?? []).filter((c) => ids.has(c.id));
  });

  protected readonly selectedSlugDoublesCategories = computed<PublicCategoryDto[]>(() => {
    return this.selectedSlugCategoriesList().filter((c) => c.matchFormat === 'DOUBLES');
  });

  protected slugRoleInfo(cat: PublicCategoryDto) {
    return describeCategoryRole(cat);
  }

  protected isSlugCategoryOpenException(cid: string): boolean {
    return isCategoryAgeBypassed(this.detail()?.categoryLimitRule, cid);
  }

  protected isSlugCategoryExemptException(cid: string): boolean {
    return isCategoryExemptFromMaxLimit(this.detail()?.categoryLimitRule, cid);
  }

  protected isValidSlugEmail(val: string | null | undefined): boolean {
    return isValidEmailAddress(val);
  }

  protected isValidSlugPhone(val: string | null | undefined, required: boolean): boolean {
    return isValidMobileNumber(val, required);
  }

  protected isSlugCatMixed(cat: PublicCategoryDto): boolean {
    return isCategoryMixedFormat(cat);
  }

  protected isSlugCategorySelected(cid: string): boolean {
    return this.selectedSlugCategoryIds().includes(cid);
  }

  protected effectiveSlugMaxDisplay(): string | null {
    return effectiveCategoryMaxDisplay(this.detail()?.categoryLimitRule);
  }

  protected slugCategoryBlockReason(candidateId: string): string | null {
    return checkCategoryBlockReason(
      this.detail()?.categoryLimitRule,
      this.selectedSlugCategoryIds(),
      candidateId,
    );
  }

  protected toggleSlugCategorySelection(cat: PublicCategoryDto, checked: boolean): void {
    if (checked) {
      const blk = this.slugCategoryBlockReason(cat.id);
      if (blk) {
        this.slugStepError.set(blk);
        return;
      }
      this.selectedSlugCategoryIds.update((curr) => (curr.includes(cat.id) ? curr : [...curr, cat.id]));
      this.regForm.patchValue({ categoryId: cat.id });
    } else {
      this.selectedSlugCategoryIds.update((curr) => curr.filter((x) => x !== cat.id));
      const rem = this.selectedSlugCategoryIds();
      this.regForm.patchValue({ categoryId: rem[0] ?? '' });
    }
    this.slugStepError.set('');
    this.scheduleSlugPreCheck();
  }

  protected goToSlugStep(idx: number): void {
    if (idx <= this.slugStepIndex() && idx >= 0) {
      this.slugStepError.set('');
      this.rawSlugStepIndex.set(idx);
    }
  }

  protected goToSlugStepById(id: 'categories' | 'player' | 'partner' | 'review'): void {
    const idx = this.slugWizardSteps().findIndex((s) => s.id === id);
    if (idx >= 0) {
      this.slugStepError.set('');
      this.rawSlugStepIndex.set(idx);
    }
  }

  protected prevSlugStep(): void {
    this.slugStepError.set('');
    if (this.slugStepIndex() > 0) this.rawSlugStepIndex.set(this.slugStepIndex() - 1);
  }

  protected nextSlugStep(): void {
    this.slugStepError.set('');
    const cur = this.slugCurrentStepId();
    if (cur === 'categories' && this.selectedSlugCategoryIds().length === 0) {
      this.slugStepError.set('Select at least one competition category.');
      return;
    }
    if (cur === 'player') {
      const c = this.regForm.controls;
      if (c.fullName.invalid || !c.fullName.value.trim()) {
        this.slugStepError.set('Enter Player Full Name.');
        return;
      }
      if (!isValidEmailAddress(c.email.value)) {
        this.slugStepError.set('Enter a valid Email.');
        return;
      }
      if (c.phone.value.trim() && !isValidMobileNumber(c.phone.value, false)) {
        this.slugStepError.set('Enter a valid 10-15 digit Mobile Number.');
        return;
      }
      if ((this.detail()?.clubOptions?.length ?? 0) > 0 && !c.clubName.value.trim()) {
        this.slugStepError.set('Please select your Club / Organization / Unit from the dropdown.');
        return;
      }
      for (const f of this.visibleDynamicFields()) {
        const val = this.customValues[f.fieldKey];
        const rawText = val?.valueText?.trim() ?? '';
        if (f.required) {
          const ok = f.fieldType === 'FILE' || f.fieldType === 'IMAGE' ? !!val?.fileAssetId : !!rawText;
          if (!ok) {
            this.slugStepError.set(`Please complete required field: ${f.label}`);
            return;
          }
        }
        if (rawText && f.fieldType === 'EMAIL' && !isValidEmailAddress(rawText)) {
          this.slugStepError.set(`Enter a valid email address for ${f.label}.`);
          return;
        }
        if (rawText && f.fieldType === 'PHONE' && !isValidMobileNumber(rawText, false)) {
          this.slugStepError.set(`Enter a valid 10-15 digit phone number for ${f.label}.`);
          return;
        }
      }
      const pIssues = this.slugPlayerIssues();
      if (pIssues.length > 0) {
        this.slugStepError.set(`${pIssues[0].title}: ${pIssues[0].message}`);
        return;
      }
    }
    if (cur === 'partner') {
      for (const dCat of this.selectedSlugDoublesCategories()) {
        const pd = this.getSlugPartnerDraft(dCat.id);
        if (!pd.partnerWanted) {
          if (!pd.partnerFullName.trim() || !pd.partnerEmail.trim()) {
            this.slugStepError.set(`Enter Partner Full Name and Partner Email for ${dCat.name} (or check "Need a partner").`);
            return;
          }
          if (!isValidEmailAddress(pd.partnerEmail)) {
            this.slugStepError.set(`Enter a valid Partner Email for ${dCat.name}.`);
            return;
          }
          if (pd.partnerPhone.trim() && !isValidMobileNumber(pd.partnerPhone, false)) {
            this.slugStepError.set(`Enter a valid 10-15 digit Partner Mobile Number for ${dCat.name}.`);
            return;
          }
          const spw = this.samePersonSlugPartnerWarningFor(dCat);
          if (spw) {
            this.slugStepError.set(spw);
            return;
          }
          const mw = this.mixedSlugGenderWarningFor(dCat);
          if (mw) {
            this.slugStepError.set(mw);
            return;
          }
          for (const pf of this.slugPartnerDynamicFieldsFor(dCat)) {
            if (!pf.required) continue;
            const pVal = pd.customValues[pf.fieldKey];
            const pOk =
              pf.fieldType === 'FILE' || pf.fieldType === 'IMAGE'
                ? !!pVal?.fileAssetId
                : !!(pVal?.valueText && pVal.valueText.trim());
            if (!pOk) {
              this.slugStepError.set(`Please complete required partner field (${dCat.name}): ${pf.label}`);
              return;
            }
          }
          const partIssues = this.slugPartnerIssuesFor(dCat.id);
          if (partIssues.length > 0) {
            this.slugStepError.set(`${partIssues[0].title}: ${partIssues[0].message}`);
            return;
          }
        }
      }
    }
    const maxIdx = this.slugWizardSteps().length - 1;
    this.rawSlugStepIndex.set(Math.min(maxIdx, this.slugStepIndex() + 1));
    this.runSlugPreCheck();
  }

  protected readonly regForm = this.fb.nonNullable.group({
    categoryId: ['', Validators.required],
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    dateOfBirth: [''],
    gender: ['MALE', Validators.required],
    clubName: [''],
    teamName: [''],
    partnerFullName: [''],
    partnerEmail: [''],
    partnerPhone: [''],
    partnerDateOfBirth: [''],
    partnerGender: ['FEMALE'],
    partnerClubName: [''],
  });

  protected getSlugPartnerDraft(cid: string): PartnerDraftEntry {
    if (!this.slugPartnerByCategory[cid]) {
      const cat = this.detail()?.categories.find((c) => c.id === cid);
      const g1 = this.regForm.controls.gender.value;
      const defGender =
        cat?.discipline === 'WD' ? 'FEMALE' : cat?.discipline === 'MD' ? 'MALE' : g1 === 'MALE' ? 'FEMALE' : 'MALE';
      this.slugPartnerByCategory[cid] = {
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
    return this.slugPartnerByCategory[cid];
  }

  protected updateSlugPartnerDraft(cid: string, patch: Partial<PartnerDraftEntry>): void {
    const cur = this.getSlugPartnerDraft(cid);
    this.slugPartnerByCategory = { ...this.slugPartnerByCategory, [cid]: { ...cur, ...patch } };
    this.scheduleSlugPreCheck();
  }

  protected samePersonSlugPartnerWarningFor(cat: PublicCategoryDto): string | null {
    const d = this.getSlugPartnerDraft(cat.id);
    const v = this.regForm.getRawValue();
    return detectSamePersonPartnerConflict(
      { fullName: v.fullName, email: v.email, phone: v.phone },
      { email: d.partnerEmail, phone: d.partnerPhone, partnerWanted: d.partnerWanted },
      cat.name,
    );
  }

  protected anySlugSamePersonWarning(): string | null {
    for (const c of this.selectedSlugDoublesCategories()) {
      const msg = this.samePersonSlugPartnerWarningFor(c);
      if (msg) return msg;
    }
    return null;
  }

  protected mixedSlugGenderWarningFor(cat: PublicCategoryDto): string | null {
    const d = this.getSlugPartnerDraft(cat.id);
    if (!isCategoryMixedFormat(cat) || d.partnerWanted) return null;
    const g1 = this.regForm.controls.gender.value;
    const g2 = d.partnerGender;
    if ((g1 === 'MALE' && g2 === 'FEMALE') || (g1 === 'FEMALE' && g2 === 'MALE')) return null;
    return `Mixed Doubles (${cat.name}) requires one Male player and one Female player.`;
  }

  protected anySlugMixedWarning(): string | null {
    for (const c of this.selectedSlugDoublesCategories()) {
      const msg = this.mixedSlugGenderWarningFor(c);
      if (msg) return msg;
    }
    return null;
  }

  protected copyableSlugPartnerSourceFor(targetCid: string): PublicCategoryDto | null {
    for (const c of this.selectedSlugDoublesCategories()) {
      if (c.id === targetCid) continue;
      const d = this.slugPartnerByCategory[c.id];
      if (d && !d.partnerWanted && d.partnerFullName.trim() && d.partnerEmail.trim()) return c;
    }
    return null;
  }

  protected copySlugPartnerFrom(sourceCid: string, targetCid: string): void {
    const src = this.getSlugPartnerDraft(sourceCid);
    const targetCat = this.detail()?.categories.find((c) => c.id === targetCid);
    const g1 = this.regForm.controls.gender.value;
    const expectedMixedGender =
      targetCat && isCategoryMixedFormat(targetCat) ? (g1 === 'MALE' ? 'FEMALE' : 'MALE') : src.partnerGender;
    this.updateSlugPartnerDraft(targetCid, {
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

  protected visibleDynamicFields(): DynamicFormFieldDto[] {
    const fields = this.detail()?.formFields ?? [];
    const selectedSet = new Set(this.selectedSlugCategoryIds());
    const byKey = new Map<string, DynamicFormFieldDto>();
    for (const f of fields) {
      if (!f.categoryId) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    for (const f of fields) {
      if (f.categoryId && selectedSet.has(f.categoryId)) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    return [...byKey.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  protected slugPartnerDynamicFieldsFor(cat: PublicCategoryDto): DynamicFormFieldDto[] {
    const fields = this.detail()?.formFields ?? [];
    const byKey = new Map<string, DynamicFormFieldDto>();
    for (const f of fields) {
      if (!f.categoryId) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    for (const f of fields) {
      if (f.categoryId === cat.id) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    return [...byKey.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  protected updateSlugPartnerCustomValues(cid: string, values: Record<string, CustomValueInput>): void {
    this.updateSlugPartnerDraft(cid, { customValues: values });
  }

  protected uploadSlugPartnerFile(cid: string, sel: DynamicFileSelection): void {
    const slug = this.detail()?.slug;
    if (!slug) return;
    this.uploadingSlugScope.set('partner');
    this.uploadingSlugPartnerCatId.set(cid);
    this.uploadingSlugFieldKey.set(sel.fieldKey);
    this.regError.set('');
    this.api.uploadSlugFile(slug, sel.file, sel.maxFileMb).subscribe({
      next: (uploaded) => {
        const cur = this.getSlugPartnerDraft(cid);
        this.updateSlugPartnerDraft(cid, {
          customValues: {
            ...cur.customValues,
            [sel.fieldKey]: {
              fieldKey: sel.fieldKey,
              valueText: uploaded.filename,
              fileAssetId: uploaded.assetId,
            },
          },
        });
        this.uploadingSlugScope.set(null);
        this.uploadingSlugPartnerCatId.set(null);
        this.uploadingSlugFieldKey.set(null);
      },
      error: (err) => {
        this.uploadingSlugScope.set(null);
        this.uploadingSlugPartnerCatId.set(null);
        this.uploadingSlugFieldKey.set(null);
        this.regError.set(err?.error?.detail ?? 'File upload failed.');
      },
    });
  }

  protected uploadSlugFile(scope: 'player' | 'partner', sel: DynamicFileSelection): void {
    const slug = this.detail()?.slug;
    if (!slug) return;
    this.uploadingSlugScope.set(scope);
    this.uploadingSlugFieldKey.set(sel.fieldKey);
    this.regError.set('');
    this.api.uploadSlugFile(slug, sel.file, sel.maxFileMb).subscribe({
      next: (uploaded) => {
        const entry: CustomValueInput = {
          fieldKey: sel.fieldKey,
          valueText: uploaded.filename,
          fileAssetId: uploaded.assetId,
        };
        if (scope === 'player') {
          this.customValues = { ...this.customValues, [sel.fieldKey]: entry };
        }
        this.uploadingSlugScope.set(null);
        this.uploadingSlugFieldKey.set(null);
      },
      error: (err) => {
        this.uploadingSlugScope.set(null);
        this.uploadingSlugFieldKey.set(null);
        this.regError.set(err?.error?.detail ?? 'File upload failed.');
      },
    });
  }

  protected slugPlayerIssues() {
    return (this.slugEligibilityCheck()?.issues ?? []).filter((i) => i.scope === 'PLAYER' && i.severity === 'ERROR');
  }

  protected slugPartnerIssuesFor(cid: string) {
    return (this.slugEligibilityCheck()?.issues ?? []).filter(
      (i) => i.scope === 'PARTNER' && i.severity === 'ERROR' && (!i.categoryId || i.categoryId === cid),
    );
  }

  protected scheduleSlugPreCheck(): void {
    if (this.slugEligibilityTimer) clearTimeout(this.slugEligibilityTimer);
    this.slugEligibilityTimer = setTimeout(() => this.runSlugPreCheck(), 300);
  }

  private runSlugPreCheck(): void {
    const t = this.detail();
    if (!t || this.section() !== 'register') return;
    const raw = this.regForm.getRawValue();
    const firstDouble = this.selectedSlugDoublesCategories()[0];
    const pd = firstDouble ? this.getSlugPartnerDraft(firstDouble.id) : null;
    this.api
      .checkSlugEligibility(t.slug, {
        selectedCategoryIds: this.selectedSlugCategoryIds(),
        fullName: raw.fullName,
        email: raw.email,
        phone: raw.phone,
        gender: raw.gender,
        dateOfBirth: raw.dateOfBirth || null,
        clubName: raw.clubName,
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
        next: (res) => this.slugEligibilityCheck.set(res),
        error: () => {},
      });
  }

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') ?? '';
    const sec = this.route.snapshot.data['section'] ?? 'home';
    this.section.set(sec);
    this.regForm.valueChanges.subscribe(() => this.scheduleSlugPreCheck());

    if (!slug) {
      this.notFound.set(true);
      return;
    }

    this.api.getTournament(slug).subscribe({
      next: (t) => {
        this.detail.set(t);
        this.title.setTitle(`${t.name} — ScoreBracket`);
        this.meta.updateTag({ property: 'og:title', content: t.name });
        this.meta.updateTag({ name: 'description', content: `${t.name} in ${t.city || 'India'}` });
        if (t.categories.length > 0 && this.selectedSlugCategoryIds().length === 0) {
          this.selectedSlugCategoryIds.set([t.categories[0].id]);
          this.regForm.patchValue({ categoryId: t.categories[0].id });
        }
        this.runSlugPreCheck();
      },
      error: () => this.notFound.set(true),
    });

    if (sec === 'draws') this.api.getDraws(slug).subscribe((d) => this.draws.set(d));
    if (sec === 'schedule') this.api.getSchedule(slug).subscribe((s) => this.schedule.set(s));
    if (sec === 'results') this.api.getResults(slug).subscribe((r) => this.results.set(r));
    if (sec === 'live') {
      this.api.getLive(slug).subscribe((l) => this.liveMatches.set(l));
      if (isPlatformBrowser(this.platformId)) {
        this.es = new EventSource(`/api/v1/public/tournaments/${slug}/live-stream`);
        this.es.addEventListener('connected', () => this.sseConnected.set(true));
        this.es.addEventListener('score-update', () => {
          this.api.getLive(slug).subscribe((l) => this.liveMatches.set(l));
        });
      }
    }
  }

  ngOnDestroy(): void {
    this.es?.close();
    if (this.slugEligibilityTimer) clearTimeout(this.slugEligibilityTimer);
  }

  private buildSlugPartnerCustomValues(cid: string): CustomValueInput[] {
    const pd = this.getSlugPartnerDraft(cid);
    if (pd.partnerWanted) return [];
    return Object.values(pd.customValues).filter(
      (item) => (item.valueText != null && item.valueText.trim().length > 0) || !!item.fileAssetId,
    );
  }

  protected submitRegistration(): void {
    const t = this.detail();
    const ids = this.selectedSlugCategoryIds();
    if (!t || this.regForm.invalid || ids.length === 0) return;
    this.regBusy.set(true);
    this.regError.set('');
    const raw = this.regForm.getRawValue();

    if (ids.length === 1) {
      const singleId = ids[0];
      const cat = t.categories.find((c) => c.id === singleId);
      const pd = cat?.matchFormat === 'DOUBLES' ? this.getSlugPartnerDraft(singleId) : null;
      const partnerCustom = pd && !pd.partnerWanted ? this.buildSlugPartnerCustomValues(singleId) : [];
      this.api
        .registerPlayer(t.slug, {
          categoryId: singleId,
          fullName: raw.fullName.trim(),
          email: raw.email.trim(),
          phone: raw.phone.trim() || undefined,
          dateOfBirth: raw.dateOfBirth || null,
          gender: raw.gender,
          clubName: raw.clubName.trim() || undefined,
          teamName: pd ? (pd.teamName.trim() || undefined) : undefined,
          partnerFullName: pd && !pd.partnerWanted ? (pd.partnerFullName.trim() || undefined) : undefined,
          partnerEmail: pd && !pd.partnerWanted ? (pd.partnerEmail.trim() || undefined) : undefined,
          partnerPhone: pd && !pd.partnerWanted ? (pd.partnerPhone.trim() || undefined) : undefined,
          partnerDateOfBirth: pd && !pd.partnerWanted ? (pd.partnerDateOfBirth || null) : null,
          partnerGender: pd ? pd.partnerGender : undefined,
          partnerClubName: pd && !pd.partnerWanted ? (pd.partnerClubName.trim() || undefined) : undefined,
          partnerWanted: pd ? pd.partnerWanted : undefined,
          partnerNotes: pd ? (pd.partnerNotes.trim() || undefined) : undefined,
          customValues: Object.values(this.customValues),
          partnerCustomValues: partnerCustom.length > 0 ? partnerCustom : undefined,
        })
        .subscribe({
          next: (res) => {
            this.regResult.set(res);
            this.regBusy.set(false);
          },
          error: (err) => {
            this.regBusy.set(false);
            this.regError.set(err?.error?.detail ?? 'Registration failed.');
          },
        });
      return;
    }

    const categoryEntries = ids.map((cid) => {
      const cat = t.categories.find((c) => c.id === cid);
      const pd = cat?.matchFormat === 'DOUBLES' ? this.getSlugPartnerDraft(cid) : null;
      const partnerCustom = pd && !pd.partnerWanted ? this.buildSlugPartnerCustomValues(cid) : [];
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
      .registerMultiCategory(t.slug, {
        fullName: raw.fullName.trim(),
        email: raw.email.trim(),
        phone: raw.phone.trim() || undefined,
        dateOfBirth: raw.dateOfBirth || null,
        gender: raw.gender,
        clubName: raw.clubName.trim() || undefined,
        customValues: Object.values(this.customValues),
        categoryEntries,
      })
      .subscribe({
        next: (mres) => {
          this.multiRegResult.set(mres);
          this.regBusy.set(false);
        },
        error: (err) => {
          this.regBusy.set(false);
          this.regError.set(err?.error?.detail ?? 'Multi-category registration failed.');
        },
      });
  }

  protected paySandbox(res: PublicRegistrationResponse): void {
    const t = this.detail();
    if (!t || !res.paymentOrderId) return;
    const gwPay = `pay_pub_${Date.now()}`;
    this.api.getSandboxSignature(t.slug, res.paymentOrderId, gwPay).subscribe((sig) => {
      this.api.confirmCheckout(t.slug, res.paymentOrderId!, gwPay, sig.signature).subscribe(() => {
        this.regResult.set({ ...res, status: 'APPROVED', paymentStatus: 'PAID' });
      });
    });
  }
}
