import { isPlatformBrowser } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CustomValueInput,
  DynamicFormFieldDto,
} from '../../core/players/player-registration.service';
import {
  PublicLiveMatchDto,
  PublicMatchDto,
  PublicPortalApiService,
  PublicRegistrationResponse,
  PublicStandingDto,
  PublicTournamentDetailDto,
} from '../../core/public/public-portal.service';
import { DynamicFormFieldsRendererComponent } from '../../shared/ui/dynamic-form-fields-renderer.component';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';

@Component({
  selector: 'app-public-tournament-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, TosBrandLogoComponent, TosStatusBadgeComponent, DynamicFormFieldsRendererComponent, MaPlayerAvatarGroupComponent],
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
            <section class="tos-card p-6 max-w-2xl space-y-4">
              <div>
                <h2 class="text-lg font-bold text-[#0F172A]">Player Self-Registration</h2>
                @if (t.ruleSummaryText; as rs) {
                  <p class="mt-2 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1.5 text-[11px] font-medium text-[#1E40AF]">
                    {{ rs }}
                  </p>
                }
              </div>
              <form [formGroup]="regForm" (ngSubmit)="submitRegistration()" class="space-y-4 text-sm">
                <!-- Category Selection Card -->
                <div class="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-[#F8FAFC] via-white to-indigo-50/70 p-4 space-y-2">
                  <label for="pub-reg-cat" class="block text-xs font-bold uppercase tracking-wider text-[#14243A]">Step 1 · Competition Category *</label>
                  <select id="pub-reg-cat" formControlName="categoryId" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                    @for (c of t.categories; track c.id) {
                      <option [value]="c.id">{{ c.name }} ({{ c.entryFeeMinor === 0 ? 'Free' : (c.entryFeeMinor / 100) + ' ' + c.currency }})</option>
                    }
                  </select>
                </div>

                <!-- Primary Player Details + Custom Fields Unified Blue Card -->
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
                      <label for="pub-reg-club" class="block text-xs font-semibold text-[#1E293B] mb-1">Club / Academy / Unit</label>
                      <input id="pub-reg-club" type="text" formControlName="clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                    </div>
                  </div>
                  @if (visibleDynamicFields().length > 0) {
                    <div class="border-t border-blue-200/80 pt-3 space-y-2">
                      <p class="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">Organization &amp; Custom Fields</p>
                      <app-dynamic-form-fields-renderer
                        [fields]="visibleDynamicFields()"
                        [values]="customValues"
                        (valuesChange)="customValues = $event"
                        [gridLayout]="true"
                        idPrefix="slugdyn_"
                      />
                    </div>
                  }
                </div>

                <!-- Doubles / Mixed Doubles Partner Card (Distinct Teal / Amber Styling) -->
                @if (selectedCatFormat() === 'DOUBLES') {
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
                        <label for="pub-reg-pphone" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Phone</label>
                        <input id="pub-reg-pphone" type="tel" formControlName="partnerPhone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                      </div>
                      <div>
                        <label for="pub-reg-pgender" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Gender *</label>
                        <select id="pub-reg-pgender" formControlName="partnerGender" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                          <option value="MALE">Male</option>
                          <option value="FEMALE">Female</option>
                        </select>
                      </div>
                      <div>
                        <label for="pub-reg-pemp" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Employee Number</label>
                        <input id="pub-reg-pemp" type="text" formControlName="partnerEmployeeNumber" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="e.g. EMP-2045" />
                      </div>
                      <div>
                        <label for="pub-reg-pdesig" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Designation</label>
                        <input id="pub-reg-pdesig" type="text" formControlName="partnerDesignation" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="e.g. Senior Engineer" />
                      </div>
                      <div class="sm:col-span-2">
                        <label for="pub-reg-ppost" class="block text-xs font-semibold text-[#1E293B] mb-1">Partner Place of Posting</label>
                        <input id="pub-reg-ppost" type="text" formControlName="partnerPlaceOfPosting" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="e.g. Mumbai HQ / Indore Plant" />
                      </div>
                    </div>
                    @if (mixedWarning(); as mw) {
                      <p class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626]">
                        {{ mw }}
                      </p>
                    }
                  </div>
                }
                @if (regError()) {
                  <p class="text-xs font-semibold text-red-600">{{ regError() }}</p>
                }
                <button type="submit" [disabled]="regForm.invalid || regBusy() || !!mixedWarning()" class="tos-btn-primary px-4 py-2 text-xs cursor-pointer">
                  {{ regBusy() ? 'Submitting...' : 'Submit Entry' }}
                </button>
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
  protected readonly regBusy = signal(false);
  protected readonly regError = signal('');
  protected readonly regResult = signal<PublicRegistrationResponse | null>(null);
  private es?: EventSource;
  protected customValues: Record<string, CustomValueInput> = {};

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
    partnerGender: ['FEMALE'],
    partnerEmployeeNumber: [''],
    partnerDesignation: [''],
    partnerPlaceOfPosting: [''],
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
    return fields.filter((f) => (!f.categoryId || f.categoryId === cid) && f.fieldType !== 'FILE');
  }

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') ?? '';
    const sec = this.route.snapshot.data['section'] ?? 'home';
    this.section.set(sec);

    if (!slug) {
      this.notFound.set(true);
      return;
    }

    this.api.getTournament(slug).subscribe({
      next: (t) => {
        this.detail.set(t);
        this.title.setTitle(`${t.name} — TournamentOS`);
        this.meta.updateTag({ property: 'og:title', content: t.name });
        this.meta.updateTag({ name: 'description', content: `${t.name} in ${t.city || 'India'}` });
        if (t.categories.length > 0 && !this.regForm.getRawValue().categoryId) {
          this.regForm.patchValue({ categoryId: t.categories[0].id });
        }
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
  }

  protected submitRegistration(): void {
    const t = this.detail();
    if (!t || this.regForm.invalid) return;
    this.regBusy.set(true);
    this.regError.set('');
    const raw = this.regForm.getRawValue();
    const partnerCustomValues: CustomValueInput[] = [];
    if (raw.partnerEmployeeNumber.trim()) {
      partnerCustomValues.push({ fieldKey: 'employee_number', valueText: raw.partnerEmployeeNumber.trim() });
    }
    if (raw.partnerDesignation.trim()) {
      partnerCustomValues.push({ fieldKey: 'designation', valueText: raw.partnerDesignation.trim() });
    }
    if (raw.partnerPlaceOfPosting.trim()) {
      partnerCustomValues.push({ fieldKey: 'place_of_posting', valueText: raw.partnerPlaceOfPosting.trim() });
    }
    this.api
      .registerPlayer(t.slug, {
        ...raw,
        dateOfBirth: raw.dateOfBirth || null,
        teamName: raw.teamName || undefined,
        partnerFullName: raw.partnerFullName || undefined,
        partnerEmail: raw.partnerEmail || undefined,
        partnerPhone: raw.partnerPhone || undefined,
        partnerGender: raw.partnerGender || undefined,
        customValues: Object.values(this.customValues),
        partnerCustomValues: partnerCustomValues.length > 0 ? partnerCustomValues : undefined,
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
