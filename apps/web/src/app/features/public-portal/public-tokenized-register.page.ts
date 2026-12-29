import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CustomValueInput, DynamicFormFieldDto } from '../../core/players/player-registration.service';
import {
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

            @if (regResult(); as res) {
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

                <form [formGroup]="regForm" (ngSubmit)="submit()" class="space-y-4 text-sm">
                  @if (availableFormatFilters().length > 1) {
                    <div class="space-y-1.5">
                      <span class="block text-xs font-semibold text-[#334155]">Filter by Badminton Game Format</span>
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

                  <div>
                    <label for="tok-cat" class="block text-xs font-semibold text-[#334155] mb-1">Category *</label>
                    <select id="tok-cat" formControlName="categoryId" (change)="onCategoryChanged()" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm">
                      @for (c of filteredCategories(); track c.id) {
                        <option [value]="c.id">
                          {{ c.name }}{{ c.subcategory ? ' — ' + c.subcategory : '' }}
                          ({{ c.entryFeeMinor === 0 ? 'FREE' : (c.entryFeeMinor / 100).toFixed(0) + ' ' + c.currency }} · {{ c.registeredCount }}/{{ c.maxEntries }})
                        </option>
                      }
                    </select>
                    @if (selectedCategory(); as cat) {
                      <div class="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#475569]">
                        <span class="rounded bg-blue-50 px-2 py-0.5 font-bold text-[#2563EB]">
                          {{ gameFormatBadge(cat) }}
                        </span>
                        <span>Cohort: {{ cat.ageGroup }}</span>
                        @if (eligibilityNote(cat); as note) { <span>· {{ note }}</span> }
                      </div>
                    }
                  </div>

                  <div class="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label for="tok-name" class="block text-xs font-semibold text-[#334155] mb-1">Full Name *</label>
                      <input id="tok-name" type="text" formControlName="fullName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label for="tok-email" class="block text-xs font-semibold text-[#334155] mb-1">Email Address *</label>
                      <input id="tok-email" type="email" formControlName="email" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label for="tok-phone" class="block text-xs font-semibold text-[#334155] mb-1">Mobile Number *</label>
                      <input id="tok-phone" type="tel" formControlName="phone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="+91 98XXXXXXXX" />
                    </div>
                    <div>
                      <label for="tok-dob" class="block text-xs font-semibold text-[#334155] mb-1">Date of Birth</label>
                      <input id="tok-dob" type="date" formControlName="dateOfBirth" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                    </div>
                    <div>
                      <label for="tok-gender" class="block text-xs font-semibold text-[#334155] mb-1">Gender *</label>
                      <select id="tok-gender" formControlName="gender" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div>
                      <label for="tok-club" class="block text-xs font-semibold text-[#334155] mb-1">Club / Organization / Unit</label>
                      <input id="tok-club" type="text" formControlName="clubName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                    </div>
                  </div>

                  @if (isMinorDob()) {
                    <div class="rounded-xl border border-amber-200 bg-amber-50 p-3.5 grid gap-3 sm:grid-cols-2">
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

                  @if (selectedCategory()?.matchFormat === 'DOUBLES') {
                    <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p class="text-xs font-bold text-[#0F172A]">
                            {{ isMixedDoublesCategory() ? 'Mixed Doubles Pair (1 Male + 1 Female Required)' : 'Doubles Partner & Team Details' }}
                          </p>
                          <p class="text-[11px] text-[#64748B]">Both players are linked as one team entry with individual athlete records.</p>
                        </div>
                        <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#0755FF] cursor-pointer">
                          <input type="checkbox" formControlName="partnerWanted" />
                          <span>Need a partner (Join Open Partner Pool)</span>
                        </label>
                      </div>
                      @if (regForm.controls.partnerWanted.value) {
                        <div>
                          <label for="tok-pnotes" class="block text-xs font-semibold text-[#334155] mb-1">Partner Preference / Skill Note</label>
                          <input id="tok-pnotes" type="text" formControlName="partnerNotes" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="e.g. Looking for intermediate back-court partner" />
                        </div>
                      } @else {
                        <div>
                          <label for="tok-teamname" class="block text-xs font-semibold text-[#334155] mb-1">Team Name (Optional)</label>
                          <input id="tok-teamname" type="text" formControlName="teamName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" placeholder="e.g. Indore Strikers" />
                        </div>
                        <div class="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label for="tok-pname" class="block text-xs font-semibold text-[#334155] mb-1">Partner Full Name *</label>
                            <input id="tok-pname" type="text" formControlName="partnerFullName" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                          </div>
                          <div>
                            <label for="tok-pemail" class="block text-xs font-semibold text-[#334155] mb-1">Partner Email *</label>
                            <input id="tok-pemail" type="email" formControlName="partnerEmail" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                          </div>
                          <div>
                            <label for="tok-pphone" class="block text-xs font-semibold text-[#334155] mb-1">Partner Phone</label>
                            <input id="tok-pphone" type="tel" formControlName="partnerPhone" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm" />
                          </div>
                          <div>
                            <label for="tok-pgender" class="block text-xs font-semibold text-[#334155] mb-1">Partner Gender *</label>
                            <select id="tok-pgender" formControlName="partnerGender" class="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                              <option value="MALE">Male</option>
                              <option value="FEMALE">Female</option>
                            </select>
                          </div>
                        </div>
                        @if (mixedGenderWarning(); as mgw) {
                          <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                            {{ mgw }}
                          </div>
                        }
                      }
                    </div>
                  }

                  @if (activeDynamicFields().length > 0) {
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
                      <p class="text-xs font-bold uppercase tracking-wider text-[#0755FF]">Organization Registration Fields</p>
                      <app-dynamic-form-fields-renderer
                        [fields]="activeDynamicFields()"
                        [values]="customValues"
                        (valuesChange)="customValues = $event"
                        [uploadingFieldKey]="uploadingFieldKey()"
                        (fileSelected)="uploadFile($event)"
                        idPrefix="pubdyn_"
                      />
                    </div>
                  }

                  @if ((selectedCategory()?.entryFeeMinor ?? 0) > 0) {
                    <div>
                      <label for="tok-coupon" class="block text-xs font-semibold text-[#334155] mb-1">Promo / Fee Waiver Coupon (Optional)</label>
                      <input id="tok-coupon" type="text" formControlName="couponCode" class="w-full sm:w-64 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-mono uppercase" placeholder="EXPLORE100" />
                    </div>
                  }

                  @if (submitError()) {
                    <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#B91C1C]">
                      {{ submitError() }}
                    </div>
                  }

                  <button type="submit" [disabled]="regForm.invalid || busy() || !!uploadingFieldKey() || !!mixedGenderWarning()" class="tos-btn-primary w-full sm:w-auto px-6 py-3 text-sm justify-center cursor-pointer">
                    {{ busy() ? 'Submitting Registration…' : 'Complete Registration' }}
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
  protected readonly uploadingFieldKey = signal<string | null>(null);

  protected customValues: Record<string, CustomValueInput> = {};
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
      options.push({ key: 'WR_GROUP', label: 'Weight-Run (45+)' });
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
    if (cat.discipline === 'WRXD') return 'Weight-Run Mixed Doubles (45+ Pair)';
    if (cat.discipline === 'WRD') return 'Weight-Run Doubles (45+ Pair)';
    if (cat.discipline === 'WR') return 'Weight Runner Singles (45+)';
    if (cat.discipline === 'XD' || (cat.matchFormat === 'DOUBLES' && cat.name.toLowerCase().includes('mixed'))) {
      return 'Mixed Doubles (Pair)';
    }
    if (cat.matchFormat === 'DOUBLES') {
      return cat.discipline === 'WD' ? "Women's Doubles (Pair)" : "Men's / Open Doubles (Pair)";
    }
    return cat.discipline === 'WS' ? "Women's Singles" : "Men's / Open Singles";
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
    const cid = this.regForm.controls.categoryId.value;
    const byKey = new Map<string, DynamicFormFieldDto>();
    for (const f of fields) {
      if (!f.categoryId) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    for (const f of fields) {
      if (cid && f.categoryId === cid) byKey.set(f.fieldKey.toLowerCase(), f);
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
            this.regForm.patchValue({ categoryId: data.tournament.categories[0].id });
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
    if (this.regForm.invalid) return;
    const v = this.regForm.getRawValue();
    this.busy.set(true);
    this.submitError.set('');

    this.api
      .submitTokenizedRegistration(this.token, {
        categoryId: v.categoryId,
        fullName: v.fullName.trim(),
        email: v.email.trim(),
        phone: v.phone.trim(),
        dateOfBirth: v.dateOfBirth || null,
        gender: v.gender,
        clubName: v.clubName.trim() || undefined,
        guardianName: v.guardianName.trim() || undefined,
        guardianPhone: v.guardianPhone.trim() || undefined,
        partnerFullName: v.partnerWanted ? undefined : (v.partnerFullName.trim() || undefined),
        partnerEmail: v.partnerWanted ? undefined : (v.partnerEmail.trim() || undefined),
        partnerPhone: v.partnerWanted ? undefined : (v.partnerPhone.trim() || undefined),
        partnerGender: v.partnerGender,
        partnerWanted: v.partnerWanted,
        partnerNotes: v.partnerNotes.trim() || undefined,
        teamName: v.teamName.trim() || undefined,
        couponCode: v.couponCode.trim() || undefined,
        customValues: Object.values(this.customValues),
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
