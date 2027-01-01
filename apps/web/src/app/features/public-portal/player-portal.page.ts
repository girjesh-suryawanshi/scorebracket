import { DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CustomValueInput } from '../../core/players/player-registration.service';
import {
  PlayerHubRegistrationDto,
  PlayerHubResponse,
  PublicPortalApiService,
  PublicPortalLookupDto,
} from '../../core/public/public-portal.service';
import {
  DynamicFileSelection,
  DynamicFormFieldsRendererComponent,
} from '../../shared/ui/dynamic-form-fields-renderer.component';
import {
  isValidEmailAddress,
  isValidMobileNumber,
} from '../../shared/ui/ma-registration-role-banner.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

const PORTAL_TOKEN_STORAGE_KEY = 'sb_player_portal_token';

@Component({
  selector: 'app-player-portal-page',
  standalone: true,
  imports: [
    DatePipe,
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
        <div class="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <a routerLink="/"><app-tos-brand-logo theme="light" /></a>
          <div class="flex items-center gap-3">
            <a routerLink="/tournaments" class="text-xs font-semibold text-[#475569] hover:text-[#2563EB]">Explore Tournaments</a>
            <a routerLink="/auth/login" class="tos-btn-secondary text-xs px-3 py-1.5">Organizer Login</a>
          </div>
        </div>
      </header>

      <main class="max-w-5xl mx-auto px-4 py-7 space-y-6">
        <!-- Authenticated Player Hub -->
        @if (hub(); as h) {
          <section class="tos-card p-5 sm:p-6 space-y-4 border-teal-200 bg-gradient-to-br from-[#14243A] via-[#172B47] to-[#1D3557] text-white">
            <div class="flex flex-wrap items-center justify-between gap-4">
              <div class="space-y-1">
                <span class="inline-flex items-center gap-1.5 rounded-full bg-teal-400/20 border border-teal-300/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-200">
                  Verified Player Hub
                </span>
                <h1 class="text-xl sm:text-2xl font-black">{{ h.profile.fullName }}</h1>
                <p class="text-xs text-slate-300">
                  {{ h.profile.email }}
                  @if (h.profile.phone) { · {{ h.profile.phone }} }
                  @if (h.profile.clubName) { · {{ h.profile.clubName }} }
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-3">
                <div class="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-center">
                  <p class="text-[10px] uppercase tracking-wider text-slate-300">ELO Rating</p>
                  <p class="text-base font-black text-teal-300">{{ h.profile.eloRating }}</p>
                </div>
                <div class="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-center">
                  <p class="text-[10px] uppercase tracking-wider text-slate-300">W / Played</p>
                  <p class="text-base font-black text-white">{{ h.profile.matchesWon }} / {{ h.profile.matchesPlayed }}</p>
                </div>
                <button
                  type="button"
                  class="rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                  (click)="signOutHub()"
                >
                  Sign Out
                </button>
              </div>
            </div>

            <!-- Hub Navigation Tabs -->
            <div class="flex flex-wrap gap-2 pt-2 border-t border-white/15 text-xs font-bold">
              <button
                type="button"
                class="rounded-lg px-3.5 py-2 cursor-pointer transition-colors"
                [class]="hubTab() === 'registrations' ? 'bg-white text-[#14243A]' : 'bg-white/10 text-white hover:bg-white/20'"
                (click)="hubTab.set('registrations')"
              >
                My Registrations &amp; Edit ({{ h.registrations.length }})
              </button>
              <button
                type="button"
                class="rounded-lg px-3.5 py-2 cursor-pointer transition-colors"
                [class]="hubTab() === 'matches' ? 'bg-white text-[#14243A]' : 'bg-white/10 text-white hover:bg-white/20'"
                (click)="hubTab.set('matches')"
              >
                Match History ({{ h.matches.length }})
              </button>
              <button
                type="button"
                class="rounded-lg px-3.5 py-2 cursor-pointer transition-colors"
                [class]="hubTab() === 'certificates' ? 'bg-white text-[#14243A]' : 'bg-white/10 text-white hover:bg-white/20'"
                (click)="hubTab.set('certificates')"
              >
                Certificates &amp; PDFs ({{ h.certificates.length }})
              </button>
            </div>
          </section>

          @if (hubSuccess()) {
            <div class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
              {{ hubSuccess() }}
            </div>
          }
          @if (hubError()) {
            <div class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-[#B91C1C]">
              {{ hubError() }}
            </div>
          }

          <!-- TAB 1: REGISTRATIONS & SELF-EDIT -->
          @if (hubTab() === 'registrations') {
            <section class="space-y-4">
              @if (h.registrations.length === 0) {
                <div class="tos-card p-6 text-center text-xs text-[#64748B]">No tournament registrations found.</div>
              } @else {
                @for (reg of h.registrations; track reg.registrationId) {
                  <article class="tos-card p-5 space-y-4">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                      <div class="space-y-1">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="text-xs font-bold text-[#2563EB]">{{ reg.tournamentName }}</span>
                          <span class="font-mono text-[11px] font-semibold rounded bg-slate-100 px-2 py-0.5 text-[#14243A]">{{ reg.registrationCode }}</span>
                        </div>
                        <h2 class="text-base font-bold text-[#0F172A]">{{ reg.categoryName }} ({{ reg.matchFormat }})</h2>
                        <p class="text-xs text-[#475569]">
                          Player 1: <strong>{{ reg.player?.fullName || '—' }}</strong>
                          @if (reg.player?.phone) { · {{ reg.player?.phone }} }
                          @if (reg.matchFormat === 'DOUBLES') {
                            · Partner:
                            <strong>{{ reg.partnerWanted ? 'Open Partner Pool' : (reg.partner?.fullName || 'Pending') }}</strong>
                          }
                        </p>
                      </div>
                      <div class="flex flex-wrap items-center gap-2">
                        <app-tos-status-badge [label]="reg.status" [tone]="reg.status === 'APPROVED' ? 'success' : 'warning'" />
                        <app-tos-status-badge [label]="reg.paymentStatus" [tone]="reg.paymentStatus === 'PAID' || reg.paymentStatus === 'WAIVED' || reg.paymentStatus === 'NOT_REQUIRED' ? 'success' : 'warning'" />
                      </div>
                    </div>

                    <!-- Self-Edit Deadline Bar + Action -->
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div class="space-y-0.5">
                        @if (reg.canEdit) {
                          <p class="font-semibold text-[#0F766E]">
                            Self-Edit Open
                            @if (reg.editDeadline) { · Until {{ reg.editDeadline | date:'medium' }} }
                          </p>
                          @if (reg.drawPublished) {
                            <p class="text-[11px] text-[#B45309]">Draw is published — personal details can still be updated, but Partner selection is locked.</p>
                          }
                        } @else {
                          <p class="font-semibold text-[#64748B]">Editing Locked: {{ reg.editBlockedReason }}</p>
                        }
                      </div>
                      <div class="flex flex-wrap items-center gap-2">
                        <a [routerLink]="['/t', reg.tournamentSlug]" class="tos-btn-secondary !min-h-[34px] px-3 text-xs">View Tournament</a>
                        @if (reg.canEdit) {
                          <button
                            type="button"
                            class="tos-btn-primary !min-h-[34px] px-3.5 text-xs cursor-pointer"
                            (click)="toggleEditRegistration(reg)"
                          >
                            {{ editingRegId() === reg.registrationId ? 'Close Editor' : 'Edit Registration Details' }}
                          </button>
                        }
                      </div>
                    </div>

                    <!-- Inline Self-Edit Form -->
                    @if (editingRegId() === reg.registrationId && editDraft(); as ed) {
                      <div class="rounded-2xl border-2 border-[#93C5FD] bg-[#F8FBFF] p-4 sm:p-5 space-y-4 text-sm">
                        <div class="flex items-center justify-between border-b border-blue-200 pb-2.5">
                          <h3 class="text-sm font-bold text-[#14243A]">Edit Registration · {{ reg.categoryName }}</h3>
                          <span class="text-[11px] text-[#475569]">Changes update immediately across rosters &amp; check-in.</span>
                        </div>

                        <div class="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label [for]="'ed-name-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Full Name *</label>
                            <input [id]="'ed-name-' + reg.registrationId" type="text" [(ngModel)]="ed.fullName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                          </div>
                          <div>
                            <label [for]="'ed-phone-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Mobile Number *</label>
                            <input [id]="'ed-phone-' + reg.registrationId" type="tel" inputmode="tel" [(ngModel)]="ed.phone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                            @if (ed.phone.trim() && !isValidPhone(ed.phone)) {
                              <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid 10-15 digit mobile number.</p>
                            }
                          </div>
                          <div>
                            <label [for]="'ed-gender-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Gender *</label>
                            <select [id]="'ed-gender-' + reg.registrationId" [(ngModel)]="ed.gender" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                              <option value="MALE">Male</option>
                              <option value="FEMALE">Female</option>
                              <option value="OTHER">Other</option>
                            </select>
                          </div>
                          <div>
                            <label [for]="'ed-dob-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Date of Birth</label>
                            <input [id]="'ed-dob-' + reg.registrationId" type="date" [(ngModel)]="ed.dateOfBirth" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                          </div>
                          <div class="sm:col-span-2">
                            <label [for]="'ed-club-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Club / Organization / Unit</label>
                            @if (reg.clubOptions.length > 0) {
                              <select [id]="'ed-club-' + reg.registrationId" [(ngModel)]="ed.clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                                <option value="">Select Club / Unit / Region…</option>
                                @for (co of reg.clubOptions; track co) {
                                  <option [value]="co">{{ co }}</option>
                                }
                              </select>
                            } @else {
                              <input [id]="'ed-club-' + reg.registrationId" type="text" [(ngModel)]="ed.clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                            }
                          </div>
                        </div>

                        @if (reg.formFields.length > 0) {
                          <div class="border-t border-blue-200 pt-3 space-y-2">
                            <p class="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">Organization &amp; Custom Fields</p>
                            <app-dynamic-form-fields-renderer
                              [fields]="reg.formFields"
                              [values]="ed.customValues"
                              (valuesChange)="ed.customValues = $event"
                              [uploadingFieldKey]="hubUploadingScope() === 'player' ? hubUploadingFieldKey() : null"
                              [gridLayout]="true"
                              [idPrefix]="'hubp1_' + reg.registrationId + '_'"
                              (fileSelected)="uploadHubFile(reg, 'player', $event)"
                            />
                          </div>
                        }

                        @if (reg.matchFormat === 'DOUBLES') {
                          <div class="rounded-xl border border-teal-200 bg-teal-50/70 p-3.5 space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                              <p class="text-xs font-bold text-[#0F766E]">Doubles / Mixed Doubles Partner</p>
                              @if (reg.canEditPartner) {
                                <label class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] cursor-pointer">
                                  <input type="checkbox" [(ngModel)]="ed.partnerWanted" />
                                  <span>Need a partner</span>
                                </label>
                              } @else {
                                <span class="text-[11px] font-semibold text-[#B45309]">Locked (Draw Published)</span>
                              }
                            </div>

                            @if (reg.canEditPartner && !ed.partnerWanted) {
                              <div class="grid gap-3 sm:grid-cols-2">
                                <div>
                                  <label [for]="'ed-pname-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Full Name *</label>
                                  <input [id]="'ed-pname-' + reg.registrationId" type="text" [(ngModel)]="ed.partnerFullName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                                </div>
                                <div>
                                  <label [for]="'ed-pemail-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Email *</label>
                                  <input [id]="'ed-pemail-' + reg.registrationId" type="email" [(ngModel)]="ed.partnerEmail" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                                  @if (ed.partnerEmail.trim() && !isValidEmail(ed.partnerEmail)) {
                                    <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid partner email.</p>
                                  }
                                </div>
                                <div>
                                  <label [for]="'ed-pphone-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Mobile</label>
                                  <input [id]="'ed-pphone-' + reg.registrationId" type="tel" inputmode="tel" [(ngModel)]="ed.partnerPhone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                                  @if (ed.partnerPhone.trim() && !isValidPhone(ed.partnerPhone)) {
                                    <p class="text-[11px] font-semibold text-[#DC2626] mt-1">Enter a valid 10-15 digit mobile number.</p>
                                  }
                                </div>
                                <div>
                                  <label [for]="'ed-pgender-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Gender *</label>
                                  <select [id]="'ed-pgender-' + reg.registrationId" [(ngModel)]="ed.partnerGender" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                                    <option value="MALE">Male</option>
                                    <option value="FEMALE">Female</option>
                                  </select>
                                </div>
                                <div>
                                  <label [for]="'ed-pdob-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Date of Birth</label>
                                  <input [id]="'ed-pdob-' + reg.registrationId" type="date" [(ngModel)]="ed.partnerDateOfBirth" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                                </div>
                                <div>
                                  <label [for]="'ed-pclub-' + reg.registrationId" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Club / Unit</label>
                                  @if (reg.clubOptions.length > 0) {
                                    <select [id]="'ed-pclub-' + reg.registrationId" [(ngModel)]="ed.partnerClubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                                      <option value="">Same as Player 1 or select…</option>
                                      @for (co of reg.clubOptions; track co) {
                                        <option [value]="co">{{ co }}</option>
                                      }
                                    </select>
                                  } @else {
                                    <input [id]="'ed-pclub-' + reg.registrationId" type="text" [(ngModel)]="ed.partnerClubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                                  }
                                </div>
                              </div>
                              @if (reg.formFields.length > 0) {
                                <app-dynamic-form-fields-renderer
                                  [fields]="reg.formFields"
                                  [values]="ed.partnerCustomValues"
                                  (valuesChange)="ed.partnerCustomValues = $event"
                                  [uploadingFieldKey]="hubUploadingScope() === 'partner' ? hubUploadingFieldKey() : null"
                                  [gridLayout]="true"
                                  [idPrefix]="'hubp2_' + reg.registrationId + '_'"
                                  (fileSelected)="uploadHubFile(reg, 'partner', $event)"
                                />
                              }
                            }
                          </div>
                        }

                        @if (editError()) {
                          <p class="text-xs font-semibold text-[#DC2626]">{{ editError() }}</p>
                        }

                        <div class="flex flex-wrap justify-end gap-2 pt-2 border-t border-blue-200">
                          <button type="button" class="tos-btn-secondary px-4 py-2 text-xs cursor-pointer" (click)="editingRegId.set(null)">Cancel</button>
                          <button type="button" class="tos-btn-primary px-5 py-2 text-xs cursor-pointer" [disabled]="editBusy()" (click)="saveRegistrationEdits(reg)">
                            {{ editBusy() ? 'Saving Changes…' : 'Save Registration Changes' }}
                          </button>
                        </div>
                      </div>
                    }
                  </article>
                }
              }
            </section>
          }

          <!-- TAB 2: MATCH HISTORY -->
          @if (hubTab() === 'matches') {
            <section class="tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Match History &amp; Upcoming Fixtures ({{ h.matches.length }})</h2>
              @if (h.matches.length === 0) {
                <p class="text-xs text-[#64748B]">No matches drawn or played yet.</p>
              } @else {
                <div class="divide-y divide-[#E2E8F0]">
                  @for (m of h.matches; track m.matchId) {
                    <div class="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div class="space-y-0.5">
                        <p class="font-bold text-[#2563EB]">{{ m.tournamentName }} · {{ m.categoryName }} ({{ m.roundName }})</p>
                        <p class="font-semibold text-[#0F172A]">{{ m.player1Name }} vs {{ m.player2Name }}</p>
                        <p class="text-[#64748B]">
                          {{ m.courtName || 'Court TBD' }}
                          @if (m.scoreSummary) { · Score: <strong>{{ m.scoreSummary }}</strong> }
                        </p>
                      </div>
                      <div class="flex items-center gap-2">
                        @if (m.won) {
                          <app-tos-status-badge label="WON" tone="success" />
                        }
                        <app-tos-status-badge [label]="m.status" [tone]="m.status === 'COMPLETED' ? 'neutral' : 'info'" />
                      </div>
                    </div>
                  }
                </div>
              }
            </section>
          }

          <!-- TAB 3: CERTIFICATES VAULT -->
          @if (hubTab() === 'certificates') {
            <section class="tos-card p-5 space-y-3">
              <h2 class="text-base font-bold text-[#0F172A]">Your Certificates &amp; Official PDFs ({{ h.certificates.length }})</h2>
              @if (h.certificates.length === 0) {
                <p class="text-xs text-[#64748B]">No certificates issued to your email yet.</p>
              } @else {
                <div class="grid gap-3 sm:grid-cols-2">
                  @for (cert of h.certificates; track cert.certificateId) {
                    <div class="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2.5 text-xs">
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          <p class="font-bold text-[#0F766E]">{{ cert.awardTitle }}</p>
                          <p class="font-bold text-sm text-[#0F172A]">{{ cert.tournamentName }}</p>
                          <p class="text-[#475569]">{{ cert.categoryName }} · {{ cert.recipientName }}</p>
                        </div>
                        <span class="font-mono text-[11px] font-bold text-[#14243A] bg-white border border-emerald-200 rounded px-2 py-0.5">{{ cert.verificationCode }}</span>
                      </div>
                      <div class="flex flex-wrap gap-2 pt-1">
                        <a
                          [href]="'/api/v1/public/certificates/verify/' + cert.verificationCode + '/pdf'"
                          target="_blank"
                          rel="noopener"
                          class="tos-btn-primary !min-h-[32px] px-3 text-xs"
                        >
                          Download PDF
                        </a>
                        <a [routerLink]="['/verify', cert.verificationCode]" class="tos-btn-secondary !min-h-[32px] px-3 text-xs">
                          Verify Online →
                        </a>
                      </div>
                    </div>
                  }
                </div>
              }
            </section>
          }
        } @else {
          <!-- Dual Self-Service Entry: Quick Code Lookup + Passwordless Email OTP Player Hub -->
          <div class="grid gap-5 lg:grid-cols-2">
            <!-- Card 1: Quick Code Lookup (Backward-compatible existing workflow) -->
            <section class="tos-card p-6 space-y-4">
              <div>
                <span class="inline-block rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">Quick Lookup</span>
                <h1 class="text-lg font-bold text-[#0F172A] mt-1.5">Player Self-Service Portal</h1>
                <p class="text-xs text-[#64748B] mt-1">Check registration status, venue QR pass, upcoming matches, and verified certificates using your Registration Code.</p>
              </div>

              <form [formGroup]="form" (ngSubmit)="lookup()" class="space-y-3 text-sm">
                <div>
                  <label for="pp-code" class="block text-xs font-semibold text-[#334155] mb-1">Registration Code</label>
                  <input id="pp-code" type="text" formControlName="registrationCode" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono" placeholder="REG-..." />
                </div>
                <div>
                  <label for="pp-email" class="block text-xs font-semibold text-[#334155] mb-1">Registered Email</label>
                  <input id="pp-email" type="email" formControlName="email" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" placeholder="player@club.test" />
                </div>
                <button type="submit" [disabled]="form.invalid" class="tos-btn-primary w-full sm:w-auto px-5 py-2 text-xs cursor-pointer h-[38px]">
                  Lookup Entry
                </button>
              </form>

              @if (error()) {
                <p class="text-xs font-semibold text-red-600">{{ error() }}</p>
              }
            </section>

            <!-- Card 2: Passwordless Email OTP Login for Self-Edit, History & Certificates -->
            <section class="tos-card p-6 space-y-4 border-teal-200 bg-gradient-to-br from-teal-50/40 via-white to-blue-50/40">
              <div>
                <span class="inline-block rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">Full Player Hub</span>
                <h2 class="text-lg font-bold text-[#0F172A] mt-1.5">Edit Registration, Match History &amp; Certificates</h2>
                <p class="text-xs text-[#64748B] mt-1">Verify your registered email with a 6-digit OTP to fix form mistakes before the tournament deadline, see all matches, and download PDF certificates.</p>
              </div>

              <div class="space-y-3 text-sm">
                <div>
                  <label for="hub-otp-email" class="block text-xs font-semibold text-[#334155] mb-1">Player Hub Email *</label>
                  <div class="flex flex-wrap gap-2">
                    <input
                      id="hub-otp-email"
                      type="email"
                      [(ngModel)]="otpEmail"
                      class="flex-1 min-w-[200px] rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                      placeholder="you@example.com"
                    />
                    <button
                      type="button"
                      class="tos-btn-secondary px-4 py-2 text-xs cursor-pointer shrink-0"
                      [disabled]="otpBusy() || !isValidEmail(otpEmail)"
                      (click)="sendOtp()"
                    >
                      {{ otpBusy() && !otpSent() ? 'Sending…' : (otpSent() ? 'Resend OTP' : 'Send 6-Digit OTP') }}
                    </button>
                  </div>
                </div>

                @if (otpSent()) {
                  <div class="rounded-xl border border-teal-200 bg-white p-3.5 space-y-2.5">
                    <p class="text-xs text-[#0F766E] font-semibold">
                      6-digit OTP sent to {{ otpMaskedEmail() }} (valid 10 minutes).
                    </p>
                    @if (devOtpPreview(); as devCode) {
                      <div class="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px]">
                        <span class="font-semibold text-amber-900">Dev Mode OTP: <code class="font-mono font-bold">{{ devCode }}</code></span>
                        <button type="button" class="font-bold text-[#2563EB] hover:underline cursor-pointer" (click)="otpCode = devCode">Auto-Fill</button>
                      </div>
                    }
                    <div class="flex flex-wrap gap-2 items-center">
                      <input
                        id="hub-otp-code"
                        type="text"
                        inputmode="numeric"
                        maxlength="6"
                        [(ngModel)]="otpCode"
                        class="w-40 rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono tracking-widest"
                        placeholder="6-digit OTP"
                      />
                      <button
                        type="button"
                        class="tos-btn-primary px-4 py-2 text-xs cursor-pointer"
                        [disabled]="otpBusy() || otpCode.trim().length !== 6"
                        (click)="verifyOtp()"
                      >
                        {{ otpBusy() ? 'Verifying…' : 'Verify & Open Player Hub' }}
                      </button>
                    </div>
                  </div>
                }

                @if (otpError()) {
                  <p class="text-xs font-semibold text-[#DC2626]">{{ otpError() }}</p>
                }
              </div>
            </section>
          </div>
        }

        @if (!hub() && data(); as d) {
          <section class="tos-card p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-xs text-[#0755FF] font-semibold">{{ d.tournamentName }} · {{ d.categoryName }}</p>
                <h2 class="text-lg font-bold text-[#0F172A]">{{ d.participantName }} ({{ d.registrationCode }})</h2>
              </div>
              <div class="flex gap-2">
                <app-tos-status-badge [label]="d.status" [tone]="d.status === 'APPROVED' ? 'success' : 'warning'" />
                <app-tos-status-badge [label]="d.paymentStatus" [tone]="d.paymentStatus === 'PAID' || d.paymentStatus === 'WAIVED' ? 'success' : 'warning'" />
              </div>
            </div>

            <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-wrap items-center justify-between gap-4">
              <div class="flex items-center gap-4">
                <img [src]="passQrUrl(d.registrationCode)" alt="Player QR Check-In Pass" class="w-24 h-24 rounded border border-[#E2E8F0] bg-white" />
                <div class="text-xs space-y-1">
                  <p class="font-bold text-[#0F172A]">Venue QR Check-In Pass</p>
                  <p class="text-[#64748B]">Present this QR code at the venue registration desk.</p>
                </div>
              </div>
              @if (d.status !== 'WITHDRAWN' && d.status !== 'REJECTED') {
                <button type="button" class="rounded-lg border border-red-300 bg-red-50 text-red-700 px-3 py-1.5 text-xs font-semibold cursor-pointer" (click)="requestWithdraw(d.registrationCode)">
                  Request Entry Withdrawal
                </button>
              }
            </div>
            @if (withdrawMessage()) {
              <p class="text-xs font-semibold text-emerald-700">{{ withdrawMessage() }}</p>
            }

            <div class="space-y-2">
              <h3 class="text-sm font-bold text-[#0F172A]">Scheduled Matches ({{ d.matches.length }})</h3>
              @if (d.matches.length === 0) {
                <p class="text-xs text-[#64748B]">No matches drawn/scheduled yet.</p>
              } @else {
                @for (m of d.matches; track m.matchId) {
                  <div class="rounded-lg border border-[#E2E8F0] p-3 text-xs flex justify-between">
                    <span><strong>{{ m.matchCode }}</strong>: {{ m.player1Name }} vs {{ m.player2Name }}</span>
                    <span>{{ m.courtName || 'Court TBD' }}</span>
                  </div>
                }
              }
            </div>

            <div class="space-y-2">
              <h3 class="text-sm font-bold text-[#0F172A]">Certificates ({{ d.certificateCodes.length }})</h3>
              @if (d.certificateCodes.length === 0) {
                <p class="text-xs text-[#64748B]">No certificates issued yet.</p>
              } @else {
                <div class="flex flex-wrap gap-2">
                  @for (code of d.certificateCodes; track code) {
                    <a [routerLink]="['/verify', code]" class="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-mono font-bold text-emerald-800 hover:underline">
                      Verify {{ code }} →
                    </a>
                  }
                </div>
              }
            </div>
          </section>
        }
      </main>
    </div>
  `,
})
export class PlayerPortalPage implements OnInit {
  private readonly api = inject(PublicPortalApiService);
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly data = signal<PublicPortalLookupDto | null>(null);
  protected readonly error = signal('');
  protected readonly withdrawMessage = signal('');

  protected readonly hub = signal<PlayerHubResponse | null>(null);
  protected readonly hubTab = signal<'registrations' | 'matches' | 'certificates'>('registrations');
  protected readonly hubError = signal('');
  protected readonly hubSuccess = signal('');

  protected otpEmail = '';
  protected otpCode = '';
  protected readonly otpBusy = signal(false);
  protected readonly otpSent = signal(false);
  protected readonly otpMaskedEmail = signal('');
  protected readonly devOtpPreview = signal<string | null>(null);
  protected readonly otpError = signal('');

  protected readonly editingRegId = signal<string | null>(null);
  protected readonly editBusy = signal(false);
  protected readonly editError = signal('');
  protected readonly hubUploadingScope = signal<'player' | 'partner' | null>(null);
  protected readonly hubUploadingFieldKey = signal<string | null>(null);
  protected readonly editDraft = signal<{
    fullName: string;
    phone: string;
    gender: string;
    dateOfBirth: string;
    clubName: string;
    partnerWanted: boolean;
    partnerNotes: string;
    partnerFullName: string;
    partnerEmail: string;
    partnerPhone: string;
    partnerGender: string;
    partnerDateOfBirth: string;
    partnerClubName: string;
    customValues: Record<string, CustomValueInput>;
    partnerCustomValues: Record<string, CustomValueInput>;
  } | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    registrationCode: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      const savedToken = sessionStorage.getItem(PORTAL_TOKEN_STORAGE_KEY);
      if (savedToken) {
        this.fetchHub(savedToken, true);
      }
    }
  }

  protected isValidEmail(val: string | null | undefined): boolean {
    return isValidEmailAddress(val);
  }

  protected isValidPhone(val: string | null | undefined): boolean {
    return isValidMobileNumber(val, false);
  }

  protected lookup(): void {
    if (this.form.invalid) return;
    this.error.set('');
    this.withdrawMessage.set('');
    const { registrationCode, email } = this.form.getRawValue();
    this.api.lookupPortal(registrationCode, email).subscribe({
      next: (res) => this.data.set(res),
      error: (err) => {
        this.data.set(null);
        this.error.set(err?.error?.detail ?? 'Entry not found.');
      },
    });
  }

  protected passQrUrl(code: string): string {
    return this.api.getPlayerPassQrUrl(code, this.form.controls.email.value);
  }

  protected requestWithdraw(code: string): void {
    this.api
      .requestPublicWithdrawal(code, this.form.controls.email.value, 'Player self-service withdrawal request')
      .subscribe({
        next: (res) => this.withdrawMessage.set(`Withdrawal request submitted (${res.status}). Organizer will review shortly.`),
        error: (err) => this.error.set(err?.error?.detail ?? 'Unable to submit withdrawal request.'),
      });
  }

  protected sendOtp(): void {
    if (!isValidEmailAddress(this.otpEmail)) {
      this.otpError.set('Enter a valid email address.');
      return;
    }
    this.otpBusy.set(true);
    this.otpError.set('');
    this.api.requestPlayerOtp(this.otpEmail.trim()).subscribe({
      next: (res) => {
        this.otpBusy.set(false);
        this.otpSent.set(res.sent);
        this.otpMaskedEmail.set(res.maskedEmail);
        this.devOtpPreview.set(res.devOtpPreview);
      },
      error: (err) => {
        this.otpBusy.set(false);
        this.otpError.set(err?.error?.detail ?? 'Could not send OTP to this email.');
      },
    });
  }

  protected verifyOtp(): void {
    if (!isValidEmailAddress(this.otpEmail) || this.otpCode.trim().length !== 6) {
      this.otpError.set('Enter the 6-digit OTP code.');
      return;
    }
    this.otpBusy.set(true);
    this.otpError.set('');
    this.api.verifyPlayerOtp(this.otpEmail.trim(), this.otpCode.trim()).subscribe({
      next: (res) => {
        this.otpBusy.set(false);
        if (isPlatformBrowser(this.platformId)) {
          sessionStorage.setItem(PORTAL_TOKEN_STORAGE_KEY, res.portalToken);
        }
        this.fetchHub(res.portalToken, false);
      },
      error: (err) => {
        this.otpBusy.set(false);
        this.otpError.set(err?.error?.detail ?? 'Invalid or expired OTP.');
      },
    });
  }

  private fetchHub(portalToken: string, silentOnExpired: boolean): void {
    this.api.loadPlayerHub(portalToken).subscribe({
      next: (res) => {
        this.hub.set(res);
        this.hubError.set('');
      },
      error: (err) => {
        if (isPlatformBrowser(this.platformId)) {
          sessionStorage.removeItem(PORTAL_TOKEN_STORAGE_KEY);
        }
        if (!silentOnExpired) {
          this.otpError.set(err?.error?.detail ?? 'Could not load Player Hub.');
        }
      },
    });
  }

  protected signOutHub(): void {
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem(PORTAL_TOKEN_STORAGE_KEY);
    }
    this.hub.set(null);
    this.editingRegId.set(null);
    this.editDraft.set(null);
    this.otpSent.set(false);
    this.otpCode = '';
    this.devOtpPreview.set(null);
  }

  protected toggleEditRegistration(reg: PlayerHubRegistrationDto): void {
    this.editError.set('');
    this.hubSuccess.set('');
    if (this.editingRegId() === reg.registrationId) {
      this.editingRegId.set(null);
      this.editDraft.set(null);
      return;
    }
    const p1Custom: Record<string, CustomValueInput> = {};
    for (const cv of reg.customValues ?? []) {
      p1Custom[cv.fieldKey] = { ...cv };
    }
    const p2Custom: Record<string, CustomValueInput> = {};
    for (const cv of reg.partnerCustomValues ?? []) {
      p2Custom[cv.fieldKey] = { ...cv };
    }
    this.editDraft.set({
      fullName: reg.player?.fullName ?? '',
      phone: reg.player?.phone ?? '',
      gender: reg.player?.gender ?? 'MALE',
      dateOfBirth: reg.player?.dateOfBirth ?? '',
      clubName: reg.player?.clubName ?? '',
      partnerWanted: reg.partnerWanted,
      partnerNotes: reg.partnerNotes ?? '',
      partnerFullName: reg.partner?.fullName ?? '',
      partnerEmail: reg.partner?.email ?? '',
      partnerPhone: reg.partner?.phone ?? '',
      partnerGender: reg.partner?.gender ?? 'FEMALE',
      partnerDateOfBirth: reg.partner?.dateOfBirth ?? '',
      partnerClubName: reg.partner?.clubName ?? '',
      customValues: p1Custom,
      partnerCustomValues: p2Custom,
    });
    this.editingRegId.set(reg.registrationId);
  }

  protected uploadHubFile(reg: PlayerHubRegistrationDto, scope: 'player' | 'partner', sel: DynamicFileSelection): void {
    const token = isPlatformBrowser(this.platformId) ? sessionStorage.getItem(PORTAL_TOKEN_STORAGE_KEY) : null;
    if (!token) return;
    this.hubUploadingScope.set(scope);
    this.hubUploadingFieldKey.set(sel.fieldKey);
    this.editError.set('');
    this.api.uploadPlayerHubFile(token, reg.tournamentId, sel.file, sel.maxFileMb).subscribe({
      next: (uploaded) => {
        const draft = this.editDraft();
        if (draft) {
          const entry: CustomValueInput = {
            fieldKey: sel.fieldKey,
            valueText: uploaded.filename,
            fileAssetId: uploaded.assetId,
          };
          if (scope === 'player') {
            this.editDraft.set({ ...draft, customValues: { ...draft.customValues, [sel.fieldKey]: entry } });
          } else {
            this.editDraft.set({ ...draft, partnerCustomValues: { ...draft.partnerCustomValues, [sel.fieldKey]: entry } });
          }
        }
        this.hubUploadingScope.set(null);
        this.hubUploadingFieldKey.set(null);
      },
      error: (err) => {
        this.hubUploadingScope.set(null);
        this.hubUploadingFieldKey.set(null);
        this.editError.set(err?.error?.detail ?? 'File upload failed.');
      },
    });
  }

  protected saveRegistrationEdits(reg: PlayerHubRegistrationDto): void {
    const draft = this.editDraft();
    const token = isPlatformBrowser(this.platformId) ? sessionStorage.getItem(PORTAL_TOKEN_STORAGE_KEY) : null;
    if (!draft || !token) return;

    if (!draft.fullName.trim()) {
      this.editError.set('Full Name is required.');
      return;
    }
    if (!isValidMobileNumber(draft.phone, true)) {
      this.editError.set('Enter a valid 10-15 digit Mobile Number.');
      return;
    }
    if (reg.canEditPartner && !draft.partnerWanted) {
      if (!draft.partnerFullName.trim() || !isValidEmailAddress(draft.partnerEmail)) {
        this.editError.set('Valid Partner Full Name and Partner Email are required.');
        return;
      }
      if (draft.partnerPhone.trim() && !isValidMobileNumber(draft.partnerPhone, false)) {
        this.editError.set('Enter a valid 10-15 digit Partner Mobile Number.');
        return;
      }
    }

    this.editBusy.set(true);
    this.editError.set('');
    this.hubSuccess.set('');

    this.api
      .updatePlayerRegistration(token, reg.registrationId, {
        fullName: draft.fullName.trim(),
        phone: draft.phone.trim(),
        gender: draft.gender,
        dateOfBirth: draft.dateOfBirth || null,
        clubName: draft.clubName.trim(),
        partnerWanted: draft.partnerWanted,
        partnerNotes: draft.partnerNotes.trim() || undefined,
        partnerFullName: reg.canEditPartner && !draft.partnerWanted ? draft.partnerFullName.trim() : undefined,
        partnerEmail: reg.canEditPartner && !draft.partnerWanted ? draft.partnerEmail.trim() : undefined,
        partnerPhone: reg.canEditPartner && !draft.partnerWanted ? draft.partnerPhone.trim() : undefined,
        partnerGender: reg.canEditPartner && !draft.partnerWanted ? draft.partnerGender : undefined,
        partnerDateOfBirth: reg.canEditPartner && !draft.partnerWanted ? (draft.partnerDateOfBirth || null) : null,
        partnerClubName: reg.canEditPartner && !draft.partnerWanted ? draft.partnerClubName.trim() : undefined,
        customValues: Object.values(draft.customValues),
        partnerCustomValues: reg.canEditPartner && !draft.partnerWanted ? Object.values(draft.partnerCustomValues) : undefined,
      })
      .subscribe({
        next: (updated) => {
          this.editBusy.set(false);
          this.editingRegId.set(null);
          this.editDraft.set(null);
          this.hubSuccess.set(`Updated ${updated.categoryName} (${updated.registrationCode}) successfully!`);
          const curHub = this.hub();
          if (curHub) {
            this.hub.set({
              ...curHub,
              registrations: curHub.registrations.map((r) =>
                r.registrationId === updated.registrationId ? updated : r,
              ),
            });
          }
        },
        error: (err) => {
          this.editBusy.set(false);
          this.editError.set(err?.error?.detail ?? 'Failed to save changes.');
        },
      });
  }
}
