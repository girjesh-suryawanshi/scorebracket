import { isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CustomValueInput,
  DynamicFormFieldDto,
  EligibilityPreCheckResponse,
} from '../../core/players/player-registration.service';
import {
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
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-public-tournament-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TosBrandLogoComponent, TosStatusBadgeComponent, DynamicFormFieldsRendererComponent, MaPlayerAvatarGroupComponent, MaRegistrationCountdownBarComponent],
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
                  <div class="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-[#F8FAFC] via-white to-indigo-50/70 p-4 space-y-2">
                    <label for="pub-reg-cat" class="block text-xs font-bold uppercase tracking-wider text-[#14243A]">Step 1 · Competition Category *</label>
                    <select id="pub-reg-cat" formControlName="categoryId" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                      @for (c of t.categories; track c.id) {
                        <option [value]="c.id">{{ c.name }} ({{ c.entryFeeMinor === 0 ? 'Free' : (c.entryFeeMinor / 100) + ' ' + c.currency }})</option>
                      }
                    </select>
                  </div>
                }

                <!-- Step 2: Primary Player Details + Custom Fields Unified Blue Card -->
                @if (slugCurrentStepId() === 'player') {
                  <div class="rounded-2xl border-2 border-[#93C5FD] bg-gradient-to-br from-[#EFF6FF]/90 via-[#F8FBFF] to-[#E0F2FE]/60 p-4 space-y-3.5">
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
                      </div>
                      <div>
                        <label for="pub-reg-phone" class="block text-xs font-semibold text-[#1E293B] mb-1">Mobile Number</label>
                        <input id="pub-reg-phone" type="tel" formControlName="phone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="+91 98XXXXXXXX" />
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

                <!-- Step 3: Doubles / Mixed Doubles Partner Card (Distinct Teal / Amber Styling) -->
                @if (slugCurrentStepId() === 'partner' && selectedCatFormat() === 'DOUBLES') {
                  <div
                    class="rounded-2xl border-2 p-4 space-y-3"
                    [class]="isMixedCategory() ? 'border-amber-300 bg-gradient-to-br from-amber-50/90 via-[#FFFDF7] to-orange-50/65' : 'border-teal-300 bg-gradient-to-br from-teal-50/90 via-[#F6FEFC] to-emerald-50/70'"
                  >
                    <div class="flex items-center gap-2 border-b pb-2.5" [class]="isMixedCategory() ? 'border-amber-200' : 'border-teal-200'">
                      <span
                        class="rounded-full text-white px-2.5 py-0.5 text-[10px] font-bold uppercase"
                        [class]="isMixedCategory() ? 'bg-[#D97706]' : 'bg-[#0D9488]'"
                      >
                        {{ isMixedCategory() ? 'Mixed Partner' : 'Doubles Partner' }}
                      </span>
                      <p class="text-xs font-bold text-[#0F172A]">
                        {{ isMixedCategory() ? 'Mixed Doubles Pair (1 Male + 1 Female Required)' : 'Doubles Pair & Partner Details' }}
                      </p>
                    </div>
                    <div>
                      <label for="pub-reg-teamname" class="block text-xs font-semibold text-[#1E293B] mb-1">Team Name (Optional)</label>
                      <input id="pub-reg-teamname" type="text" formControlName="teamName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="e.g. City Smashers" />
                    </div>
                    <div class="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label for="pub-reg-pname" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Full Name *</label>
                        <input id="pub-reg-pname" type="text" formControlName="partnerFullName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="pub-reg-pemail" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Email *</label>
                        <input id="pub-reg-pemail" type="email" formControlName="partnerEmail" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="pub-reg-pphone" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Mobile Number</label>
                        <input id="pub-reg-pphone" type="tel" formControlName="partnerPhone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="+91 98XXXXXXXX" />
                      </div>
                      <div>
                        <label for="pub-reg-pdob" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Date of Birth</label>
                        <input id="pub-reg-pdob" type="date" formControlName="partnerDateOfBirth" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="pub-reg-pgender" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Gender *</label>
                        <select id="pub-reg-pgender" formControlName="partnerGender" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                          <option value="MALE">Male</option>
                          <option value="FEMALE">Female</option>
                        </select>
                      </div>
                      <div>
                        <label for="pub-reg-pclub" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Club / Organization / Unit</label>
                        @if ((t.clubOptions?.length ?? 0) > 0) {
                          <select id="pub-reg-pclub" formControlName="partnerClubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                            <option value="">Same as Player 1 or select Club / Unit / Region…</option>
                            @for (co of t.clubOptions ?? []; track co) {
                              <option [value]="co">{{ co }}</option>
                            }
                          </select>
                          <p class="text-[10px] text-[#475569] mt-1">Used for fair Draw &amp; Fixture separation across clubs, cities, states &amp; regions.</p>
                        } @else {
                          <input id="pub-reg-pclub" type="text" formControlName="partnerClubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                        }
                      </div>
                    </div>
                    @if (visibleDynamicFields().length > 0) {
                      <div class="border-t pt-3 space-y-2" [class]="isMixedCategory() ? 'border-amber-200/80' : 'border-teal-200/80'">
                        <p class="text-[11px] font-bold uppercase tracking-wider" [class]="isMixedCategory() ? 'text-[#B45309]' : 'text-[#0F766E]'">
                          Partner Organization &amp; Custom Fields
                        </p>
                        <app-dynamic-form-fields-renderer
                          [fields]="visibleDynamicFields()"
                          [values]="partnerCustomValues"
                          (valuesChange)="partnerCustomValues = $event; scheduleSlugPreCheck()"
                          [uploadingFieldKey]="uploadingSlugScope() === 'partner' ? uploadingSlugFieldKey() : null"
                          [gridLayout]="true"
                          (fileSelected)="uploadSlugFile('partner', $event)"
                          idPrefix="slugpdyn_"
                        />
                      </div>
                    }
                    @if (mixedWarning(); as mw) {
                      <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626]">
                        {{ mw }}
                      </p>
                    }
                    @for (piss of slugPartnerIssues(); track piss.title + piss.message) {
                      <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626]">
                        {{ piss.title }}: {{ piss.message }}
                      </p>
                    }
                  </div>
                }

                <!-- Final Step: Review & Submit -->
                @if (slugCurrentStepId() === 'review') {
                  <div class="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 p-4 space-y-2.5 text-xs">
                    <p class="font-bold text-sm text-[#0F172A]">Confirm Your Registration</p>
                    <p>Category: <strong>{{ selectedCatName() }}</strong></p>
                    <p>Player 1: <strong>{{ regForm.controls.fullName.value }}</strong> ({{ regForm.controls.email.value }} · {{ regForm.controls.gender.value }})</p>
                    @if (selectedCatFormat() === 'DOUBLES') {
                      <p>
                        Partner: <strong>{{ regForm.controls.partnerFullName.value }}</strong> ({{ regForm.controls.partnerEmail.value }})
                        @if (regForm.controls.partnerClubName.value) {
                          · {{ regForm.controls.partnerClubName.value }}
                        }
                      </p>
                      @for (pf of visibleDynamicFields(); track pf.id) {
                        @if (partnerCustomValues[pf.fieldKey]?.valueText || partnerCustomValues[pf.fieldKey]?.fileAssetId) {
                          <p>Partner {{ pf.label }}: <strong>{{ partnerCustomValues[pf.fieldKey].valueText || 'File attached' }}</strong></p>
                        }
                      }
                    }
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
                    <button type="submit" [disabled]="regForm.invalid || regBusy() || !!mixedWarning()" class="tos-btn-primary px-4 py-2 text-xs cursor-pointer">
                      {{ regBusy() ? 'Submitting...' : 'Submit Entry' }}
                    </button>
                  }
                </div>
              </form>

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
  protected readonly uploadingSlugScope = signal<'player' | 'partner' | null>(null);
  protected readonly uploadingSlugFieldKey = signal<string | null>(null);
  protected readonly slugEligibilityCheck = signal<EligibilityPreCheckResponse | null>(null);
  protected readonly regResult = signal<PublicRegistrationResponse | null>(null);
  private es?: EventSource;
  private slugEligibilityTimer?: ReturnType<typeof setTimeout>;
  protected customValues: Record<string, CustomValueInput> = {};
  protected partnerCustomValues: Record<string, CustomValueInput> = {};

  protected readonly slugWizardSteps = computed(() => {
    const steps: { id: 'categories' | 'player' | 'partner' | 'review'; label: string }[] = [
      { id: 'categories', label: 'Category' },
      { id: 'player', label: 'Player 1' },
    ];
    if (this.selectedCatFormat() === 'DOUBLES') {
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

  protected selectedCatName(): string {
    const cid = this.regForm.controls.categoryId.value;
    return this.detail()?.categories.find((c) => c.id === cid)?.name ?? '';
  }

  protected goToSlugStep(idx: number): void {
    if (idx <= this.slugStepIndex() && idx >= 0) {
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
    if (cur === 'categories' && !this.regForm.controls.categoryId.value) {
      this.slugStepError.set('Select a competition category.');
      return;
    }
    if (cur === 'player') {
      const c = this.regForm.controls;
      if (c.fullName.invalid || !c.fullName.value.trim()) {
        this.slugStepError.set('Enter Player Full Name.');
        return;
      }
      if (c.email.invalid || !c.email.value.trim()) {
        this.slugStepError.set('Enter a valid Email.');
        return;
      }
      if ((this.detail()?.clubOptions?.length ?? 0) > 0 && !c.clubName.value.trim()) {
        this.slugStepError.set('Please select your Club / Organization / Unit from the dropdown.');
        return;
      }
      for (const f of this.visibleDynamicFields()) {
        if (!f.required) continue;
        const val = this.customValues[f.fieldKey];
        const ok =
          f.fieldType === 'FILE' || f.fieldType === 'IMAGE'
            ? !!val?.fileAssetId
            : !!(val?.valueText && val.valueText.trim());
        if (!ok) {
          this.slugStepError.set(`Please complete required field: ${f.label}`);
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
      const c = this.regForm.controls;
      if (!c.partnerFullName.value.trim() || !c.partnerEmail.value.trim()) {
        this.slugStepError.set('Enter Partner Full Name and Partner Email.');
        return;
      }
      const mw = this.mixedWarning();
      if (mw) {
        this.slugStepError.set(mw);
        return;
      }
      for (const pf of this.visibleDynamicFields()) {
        if (!pf.required) continue;
        const pVal = this.partnerCustomValues[pf.fieldKey];
        const pOk =
          pf.fieldType === 'FILE' || pf.fieldType === 'IMAGE'
            ? !!pVal?.fileAssetId
            : !!(pVal?.valueText && pVal.valueText.trim());
        if (!pOk) {
          this.slugStepError.set(`Please complete required partner field: ${pf.label}`);
          return;
        }
      }
      const partIssues = this.slugPartnerIssues();
      if (partIssues.length > 0) {
        this.slugStepError.set(`${partIssues[0].title}: ${partIssues[0].message}`);
        return;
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

  protected selectedCatFormat(): string {
    const cid = this.regForm.controls.categoryId.value;
    return this.detail()?.categories.find((c) => c.id === cid)?.matchFormat ?? 'SINGLES';
  }

  protected isMixedCategory(): boolean {
    const cid = this.regForm.controls.categoryId.value;
    const cat = this.detail()?.categories.find((c) => c.id === cid);
    return !!cat && cat.matchFormat === 'DOUBLES' && (cat.discipline === 'XD' || cat.discipline === 'WRXD' || cat.name.toLowerCase().includes('mixed'));
  }

  protected mixedWarning(): string | null {
    if (!this.isMixedCategory()) return null;
    const g1 = this.regForm.controls.gender.value;
    const g2 = this.regForm.controls.partnerGender.value;
    if ((g1 === 'MALE' && g2 === 'FEMALE') || (g1 === 'FEMALE' && g2 === 'MALE')) return null;
    return 'Mixed Doubles requires one Male player and one Female player.';
  }

  protected visibleDynamicFields(): DynamicFormFieldDto[] {
    const fields = this.detail()?.formFields ?? [];
    const cid = this.regForm.controls.categoryId.value;
    return fields.filter((f) => !f.categoryId || f.categoryId === cid);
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
        } else {
          this.partnerCustomValues = { ...this.partnerCustomValues, [sel.fieldKey]: entry };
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

  protected slugPartnerIssues() {
    return (this.slugEligibilityCheck()?.issues ?? []).filter((i) => i.scope === 'PARTNER' && i.severity === 'ERROR');
  }

  protected scheduleSlugPreCheck(): void {
    if (this.slugEligibilityTimer) clearTimeout(this.slugEligibilityTimer);
    this.slugEligibilityTimer = setTimeout(() => this.runSlugPreCheck(), 300);
  }

  private runSlugPreCheck(): void {
    const t = this.detail();
    if (!t || this.section() !== 'register') return;
    const raw = this.regForm.getRawValue();
    this.api
      .checkSlugEligibility(t.slug, {
        selectedCategoryIds: raw.categoryId ? [raw.categoryId] : [],
        fullName: raw.fullName,
        email: raw.email,
        phone: raw.phone,
        gender: raw.gender,
        dateOfBirth: raw.dateOfBirth || null,
        clubName: raw.clubName,
        customValues: Object.values(this.customValues),
        partner:
          this.selectedCatFormat() === 'DOUBLES'
            ? {
                fullName: raw.partnerFullName,
                email: raw.partnerEmail,
                phone: raw.partnerPhone,
                gender: raw.partnerGender,
                dateOfBirth: raw.partnerDateOfBirth || null,
                customValues: Object.values(this.partnerCustomValues),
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
        if (t.categories.length > 0 && !this.regForm.getRawValue().categoryId) {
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

  protected submitRegistration(): void {
    const t = this.detail();
    if (!t || this.regForm.invalid) return;
    this.regBusy.set(true);
    this.regError.set('');
    const raw = this.regForm.getRawValue();
    const partnerCustom = Object.values(this.partnerCustomValues).filter(
      (item) => (item.valueText != null && item.valueText.trim().length > 0) || !!item.fileAssetId,
    );
    this.api
      .registerPlayer(t.slug, {
        ...raw,
        dateOfBirth: raw.dateOfBirth || null,
        teamName: raw.teamName || undefined,
        partnerFullName: raw.partnerFullName || undefined,
        partnerEmail: raw.partnerEmail || undefined,
        partnerPhone: raw.partnerPhone || undefined,
        partnerDateOfBirth: raw.partnerDateOfBirth || null,
        partnerGender: raw.partnerGender || undefined,
        partnerClubName: raw.partnerClubName.trim() || undefined,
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
