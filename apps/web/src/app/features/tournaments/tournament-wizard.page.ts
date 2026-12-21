import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { OrgMemberView, TenantService } from '../../core/auth/tenant.service';
import {
  CategoryDto,
  SportRuleSetDto,
  TournamentApiService,
  TournamentDetailDto,
} from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { CustomFieldsEditorComponent } from '../../shared/ui/custom-fields-editor.component';
import { TosFileUploadComponent } from '../../shared/ui/tos-file-upload.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { StepItem, TosStepperComponent } from '../../shared/ui/tos-stepper.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-wizard-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosStepperComponent,
    TosStatusBadgeComponent,
    TosFileUploadComponent,
    CustomFieldsEditorComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Create Tournament"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-xs text-[#64748B]">Tournaments &gt; Create Tournament</p>
            <h1 class="text-2xl font-bold text-[#06182F]">Create Tournament</h1>
            <p class="text-sm text-[#64748B]">Set up your badminton tournament in 7 simple steps. Save as draft anytime.</p>
          </div>
          <div class="flex items-center gap-2.5">
            @if (tournamentId()) {
              <a [routerLink]="['/app/tournaments', tournamentId(), 'overview']" class="tos-btn-secondary">
                Overview
              </a>
            }
            <button type="button" class="tos-btn-secondary" [disabled]="saving()" (click)="saveCurrentStep(false)">
              {{ saving() ? 'Saving...' : 'Save as Draft' }}
            </button>
          </div>
        </div>

        <div class="tos-card px-5 py-3">
          <app-tos-stepper
            [steps]="wizardSteps()"
            [currentIndex]="stepIndex()"
            [allowStepClick]="!!tournamentId()"
            (stepChange)="stepIndex.set($event)"
          />
        </div>

        <!-- 2-Column Wizard + Live Preview (matching 035-tournament-creation-wizard.png) -->
        <div class="grid gap-5 lg:grid-cols-12 items-start">
          <section class="min-w-0 lg:col-span-8 tos-card p-6 space-y-6">
            @switch (stepIndex()) {
              @case (0) {
                <div class="space-y-4">
                  <h2 class="text-lg font-bold text-[#0F172A]">Step 1: Basic Information</h2>
                  <p class="text-xs text-[#64748B]">Provide core tournament identity, sport, competition level, and public URL slug.</p>

                  <div class="grid gap-4 sm:grid-cols-2">
                    <div class="sm:col-span-2">
                      <label for="w-name" class="block text-xs font-semibold text-[#334155] mb-1">Tournament Name *</label>
                      <input id="w-name" type="text" class="tos-input" [(ngModel)]="form.name" placeholder="Pune District Badminton Championship 2026" />
                    </div>
                    <div class="sm:col-span-2">
                      <label for="w-desc" class="block text-xs font-semibold text-[#334155] mb-1">Description</label>
                      <textarea id="w-desc" rows="3" class="tos-input" [(ngModel)]="form.description" placeholder="Annual district level badminton tournament across singles and doubles categories."></textarea>
                    </div>
                    <div>
                      <label for="w-level" class="block text-xs font-semibold text-[#334155] mb-1">Competition Level *</label>
                      <select id="w-level" class="tos-input" [(ngModel)]="form.level">
                        <option value="CLUB">Club</option>
                        <option value="DISTRICT">District</option>
                        <option value="STATE">State</option>
                        <option value="NATIONAL">National</option>
                        <option value="UNIVERSITY">University</option>
                        <option value="CORPORATE">Corporate / Organization</option>
                      </select>
                    </div>
                    <div>
                      <label for="w-type" class="block text-xs font-semibold text-[#334155] mb-1">Tournament Type *</label>
                      <select id="w-type" class="tos-input" [(ngModel)]="form.tournamentType">
                        <option value="OPEN">Open Tournament</option>
                        <option value="INVITATIONAL">Invitational</option>
                        <option value="INTER_CLUB">Inter-Club League</option>
                        <option value="INTERNAL_EVENT">Employee / Internal Event</option>
                      </select>
                    </div>
                    <div class="sm:col-span-2">
                      <app-custom-fields-editor
                        title="Custom Tournament Configuration Fields (Optional)"
                        idPrefix="wiz_tcf"
                        [jsonValue]="form.customFieldsJson"
                        (jsonValueChange)="form.customFieldsJson = $event"
                      />
                    </div>
                    <div class="sm:col-span-2">
                      <label for="w-slug" class="block text-xs font-semibold text-[#334155] mb-1">Public Slug (optional auto-generated)</label>
                      <input id="w-slug" type="text" class="tos-input font-mono" [(ngModel)]="form.slug" placeholder="pune-district-badminton-2026" />
                    </div>
                    @if (tournamentId()) {
                      <div class="sm:col-span-2">
                        <app-tos-file-upload
                          label="Tournament Banner (PNG/JPEG/WEBP, max 5 MB)"
                          accept="image/png,image/jpeg,image/webp"
                          (fileSelected)="uploadBanner($event)"
                        />
                      </div>
                    }
                  </div>
                </div>
              }

              @case (1) {
                <div class="space-y-4">
                  <h2 class="text-lg font-bold text-[#0F172A]">Step 2: Dates &amp; Venue</h2>
                  <p class="text-xs text-[#64748B]">Set primary tournament venue location, timezone, and tournament schedule dates.</p>

                  <div class="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label for="w-venue" class="block text-xs font-semibold text-[#334155] mb-1">Primary Venue Name *</label>
                      <input id="w-venue" type="text" class="tos-input" [(ngModel)]="form.venueName" placeholder="Shiv Chhatrapati Sports Complex" />
                    </div>
                    <div>
                      <label for="w-city" class="block text-xs font-semibold text-[#334155] mb-1">City</label>
                      <input id="w-city" type="text" class="tos-input" [(ngModel)]="form.city" placeholder="Pune" />
                    </div>
                    <div>
                      <label for="w-country" class="block text-xs font-semibold text-[#334155] mb-1">Country</label>
                      <input id="w-country" type="text" class="tos-input" [(ngModel)]="form.country" />
                    </div>
                    <div>
                      <label for="w-tz" class="block text-xs font-semibold text-[#334155] mb-1">Timezone</label>
                      <select id="w-tz" class="tos-input" [(ngModel)]="form.timezone">
                        <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                        <option value="Asia/Singapore">Asia/Singapore</option>
                        <option value="UTC">UTC</option>
                      </select>
                    </div>
                    <div>
                      <label for="w-start" class="block text-xs font-semibold text-[#334155] mb-1">Start Date *</label>
                      <input id="w-start" type="date" class="tos-input" [(ngModel)]="form.startDate" />
                    </div>
                    <div>
                      <label for="w-end" class="block text-xs font-semibold text-[#334155] mb-1">End Date *</label>
                      <input id="w-end" type="date" class="tos-input" [(ngModel)]="form.endDate" />
                    </div>
                  </div>
                </div>
              }

              @case (2) {
                <div class="space-y-4">
                  <div class="flex items-center justify-between">
                    <div>
                      <h2 class="text-lg font-bold text-[#0F172A]">Step 3: Competition Categories</h2>
                      <p class="text-xs text-[#64748B]">At least 1 active category is required before publishing.</p>
                    </div>
                    <app-tos-status-badge [label]="categories().length + ' Categories'" tone="info" />
                  </div>

                  <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                    <div class="grid gap-3 sm:grid-cols-4 items-end">
                      <div>
                        <label for="wc-name" class="block text-xs font-semibold text-[#334155] mb-1">Category Name</label>
                        <input id="wc-name" type="text" class="tos-input" [(ngModel)]="quickCategory.name" placeholder="Men's Singles (Open)" />
                      </div>
                      <div>
                        <label for="wc-disc" class="block text-xs font-semibold text-[#334155] mb-1">Discipline</label>
                        <select id="wc-disc" class="tos-input" [(ngModel)]="quickCategory.discipline" (ngModelChange)="syncQuickFormat($event)">
                          <option value="MS">MS · Men's Singles</option>
                          <option value="WS">WS · Women's Singles</option>
                          <option value="MD">MD · Men's Doubles</option>
                          <option value="WD">WD · Women's Doubles</option>
                          <option value="XD">XD · Mixed Doubles</option>
                          <option value="WR">WR · Weight Runner (Age &gt; 45)</option>
                          <option value="CUSTOM">Custom Organization Category…</option>
                        </select>
                      </div>
                      <div>
                        <label for="wc-fee" class="block text-xs font-semibold text-[#334155] mb-1">Entry Fee (INR)</label>
                        <input id="wc-fee" type="number" min="0" class="tos-input" [ngModel]="quickFeeInr()" (ngModelChange)="setQuickFeeInr($event)" />
                      </div>
                      <div class="flex gap-2">
                        <div class="flex-1">
                          <label for="wc-max" class="block text-xs font-semibold text-[#334155] mb-1">Max Draw</label>
                          <input id="wc-max" type="number" min="2" class="tos-input" [(ngModel)]="quickCategory.maxEntries" />
                        </div>
                        <button type="button" class="tos-btn-primary self-end" (click)="addQuickCategory()">
                          + Add
                        </button>
                      </div>
                    </div>
                    @if (quickCategory.discipline === 'CUSTOM') {
                      <div class="grid gap-3 sm:grid-cols-3 pt-1">
                        <div>
                          <label for="wc-cdisc" class="block text-[11px] font-semibold text-[#334155] mb-1">Custom Discipline Code</label>
                          <input id="wc-cdisc" type="text" class="tos-input font-mono" [(ngModel)]="quickCustomDiscipline" placeholder="EMP_SINGLES" />
                        </div>
                        <div>
                          <label for="wc-csub" class="block text-[11px] font-semibold text-[#334155] mb-1">Subcategory / Division</label>
                          <input id="wc-csub" type="text" class="tos-input" [(ngModel)]="quickCategory.subcategory" placeholder="Department Singles" />
                        </div>
                        <div>
                          <label for="wc-cfmt" class="block text-[11px] font-semibold text-[#334155] mb-1">Format</label>
                          <select id="wc-cfmt" class="tos-input" [(ngModel)]="quickCategory.matchFormat">
                            <option value="SINGLES">Singles</option>
                            <option value="DOUBLES">Doubles</option>
                          </select>
                        </div>
                      </div>
                    }
                    <label for="wc-free" class="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                      <input id="wc-free" type="checkbox" [checked]="quickCategory.entryFeeMinor === 0" (change)="toggleQuickFree($event)" />
                      <span>Free Match / No Entry Fee (&#8377;0 &mdash; immediate auto-approval)</span>
                    </label>
                  </div>

                  @if (categories().length > 0) {
                    <ul class="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl">
                      @for (cat of categories(); track cat.id) {
                        <li class="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                          <div>
                            <p class="font-semibold text-[#0F172A]">{{ cat.name }}</p>
                            <p class="text-xs text-[#64748B]">{{ cat.discipline }} · {{ cat.matchFormat }} · Max {{ cat.maxEntries }} · Fee INR {{ (cat.entryFeeMinor / 100).toFixed(0) }}</p>
                          </div>
                          <app-tos-status-badge [label]="cat.status" tone="success" />
                        </li>
                      }
                    </ul>
                  }
                </div>
              }

              @case (3) {
                <div class="space-y-4">
                  <h2 class="text-lg font-bold text-[#0F172A]">Step 4: Badminton Rules &amp; Format</h2>
                  <p class="text-xs text-[#64748B]">Choose the default BWF or Club scoring rule preset applied to this tournament.</p>

                  <div class="space-y-3">
                    @for (rs of ruleSets(); track rs.id) {
                      <label class="flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors"
                        [class]="form.ruleSetId === rs.id ? 'border-[#0755FF] bg-[#EFF6FF]/60' : 'border-[#E2E8F0]'">
                        <input type="radio" name="ruleSet" [value]="rs.id" [(ngModel)]="form.ruleSetId" class="mt-1" />
                        <div>
                          <p class="text-sm font-bold text-[#0F172A]">{{ rs.name }}</p>
                          <p class="text-xs font-mono text-[#64748B]">{{ rs.code }} · v{{ rs.version }}</p>
                        </div>
                      </label>
                    }
                  </div>
                </div>
              }

              @case (4) {
                <div class="space-y-4">
                  <h2 class="text-lg font-bold text-[#0F172A]">Step 5: Registration Policy</h2>
                  <p class="text-xs text-[#64748B]">Configure capacity limits, public visibility, and waitlist policy.</p>

                  <div class="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label for="w-maxp" class="block text-xs font-semibold text-[#334155] mb-1">Overall Max Players (optional)</label>
                      <input id="w-maxp" type="number" min="2" class="tos-input" [(ngModel)]="form.maxPlayers" placeholder="256" />
                    </div>
                    <div>
                      <label for="w-duprule" class="block text-xs font-semibold text-[#334155] mb-1">Duplicate Submission Policy</label>
                      <select id="w-duprule" class="tos-input" [(ngModel)]="form.duplicateRule">
                        <option value="PLAYER_CATEGORY">1 Entry per Player per Category (Default)</option>
                        <option value="EMAIL_CATEGORY">1 Entry per Email per Category</option>
                        <option value="EMAIL_TOURNAMENT">1 Entry per Email per Tournament</option>
                        <option value="ALLOW_MULTIPLE">Allow Multiple Entries</option>
                      </select>
                    </div>
                    <div class="sm:col-span-2 flex flex-col justify-end gap-2 pt-1">
                      <label class="inline-flex items-center gap-2 text-sm text-[#334155]">
                        <input type="checkbox" [(ngModel)]="form.allowWaitlist" />
                        <span>Enable FIFO waitlist when a category is full</span>
                      </label>
                      <label class="inline-flex items-center gap-2 text-sm text-[#334155]">
                        <input type="checkbox" [(ngModel)]="form.publicTournament" />
                        <span>List on public tournament portal when published</span>
                      </label>
                      @if (tournamentId()) {
                        <div class="pt-2">
                          <a [routerLink]="['/app/tournaments', tournamentId(), 'form-builder']" class="tos-btn-secondary text-xs px-3.5 py-2 inline-flex">
                            Configure Dynamic Player Registration Form Fields →
                          </a>
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }

              @case (5) {
                <div class="space-y-4">
                  <h2 class="text-lg font-bold text-[#0F172A]">Step 6: Staff &amp; Roles</h2>
                  <p class="text-xs text-[#64748B]">Assign active organization members to operational roles for this tournament.</p>

                  <div class="grid gap-3 sm:grid-cols-3 items-end">
                    <div>
                      <label for="ws-member" class="block text-xs font-semibold text-[#334155] mb-1">Organization Member</label>
                      <select id="ws-member" class="tos-input" [(ngModel)]="staffUserId">
                        @for (m of orgMembers(); track m.userId) {
                          <option [value]="m.userId">{{ m.fullName }} ({{ m.roleCode }})</option>
                        }
                      </select>
                    </div>
                    <div>
                      <label for="ws-role" class="block text-xs font-semibold text-[#334155] mb-1">Tournament Role</label>
                      <select id="ws-role" class="tos-input" [(ngModel)]="staffRole">
                        <option value="TOURNAMENT_DIRECTOR">Tournament Director</option>
                        <option value="REGISTRATION_MANAGER">Registration Manager</option>
                        <option value="FINANCE_MANAGER">Finance Manager</option>
                        <option value="UMPIRE">Umpire / Referee</option>
                      </select>
                    </div>
                    <button type="button" class="tos-btn-primary" (click)="assignStaffMember()">Assign Staff</button>
                  </div>

                  @if (detail()?.staff?.length) {
                    <ul class="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl">
                      @for (s of detail()?.staff ?? []; track s.id) {
                        <li class="px-4 py-2.5 flex items-center justify-between text-sm">
                          <span><strong>{{ s.fullName }}</strong> · <span class="text-[#64748B]">{{ s.staffRole }}</span></span>
                          <span class="text-xs text-[#64748B]">{{ s.email }}</span>
                        </li>
                      }
                    </ul>
                  }
                </div>
              }

              @case (6) {
                <div class="space-y-4">
                  <h2 class="text-lg font-bold text-[#0F172A]">Step 7: Review &amp; Publish</h2>
                  <p class="text-xs text-[#64748B]">Verify all mandatory completeness checks before publishing the tournament.</p>

                  <div class="rounded-xl border border-[#E2E8F0] p-4 space-y-2 bg-[#F8FAFC]">
                    <p class="text-sm font-bold text-[#0F172A]">Publish Readiness</p>
                    @if (detail()?.readiness?.publishReady) {
                      <p class="text-sm text-[#15803D] font-semibold">✓ All required fields and categories are complete.</p>
                    } @else {
                      <p class="text-sm text-[#B45309] font-semibold">Missing before publish:</p>
                      <ul class="list-disc pl-5 text-xs text-[#B45309]">
                        @for (m of detail()?.readiness?.missingItems ?? []; track m) {
                          <li>{{ m }}</li>
                        }
                      </ul>
                    }
                  </div>

                  <div class="flex flex-wrap gap-3">
                    <button
                      type="button"
                      class="tos-btn-primary"
                      [disabled]="saving() || !(detail()?.readiness?.publishReady)"
                      (click)="publishNow()"
                    >
                      Publish Tournament
                    </button>
                    @if (tournamentId()) {
                      <a [routerLink]="['/app/tournaments', tournamentId(), 'overview']" class="tos-btn-secondary">
                        Go to Tournament Overview
                      </a>
                    }
                  </div>
                </div>
              }
            }

            <div class="flex items-center justify-between pt-4 border-t border-[#E2E8F0]">
              <button type="button" class="tos-btn-secondary" [disabled]="stepIndex() === 0" (click)="prevStep()">
                ← Back
              </button>
              <span class="text-xs text-[#64748B]">Step {{ stepIndex() + 1 }} of 7</span>
              @if (stepIndex() < 6) {
                <button type="button" class="tos-btn-primary" [disabled]="saving()" (click)="saveCurrentStep(true)">
                  Save &amp; Next →
                </button>
              } @else {
                <a [routerLink]="tournamentId() ? ['/app/tournaments', tournamentId(), 'overview'] : ['/app/tournaments']" class="tos-btn-secondary">
                  Finish
                </a>
              }
            </div>
          </section>

          <!-- Sticky Right Live Tournament Preview Card (matching 035) -->
          <aside class="min-w-0 lg:col-span-4 space-y-4">
            <div class="tos-card p-5 space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="text-sm font-bold text-[#0F172A]">Tournament Preview</h2>
                <app-tos-status-badge [label]="detail()?.status ?? 'DRAFT'" tone="warning" />
              </div>

              <div class="rounded-xl bg-gradient-to-br from-[#06182F] via-[#0B2D5B] to-[#0755FF] p-5 text-white space-y-2">
                <p class="text-[11px] font-semibold uppercase tracking-wider text-[#00DCE5]">BADMINTON · {{ form.level }}</p>
                <p class="text-lg font-extrabold leading-snug">
                  {{ form.name || 'Untitled Badminton Tournament' }}
                </p>
              </div>

              <div class="space-y-2 text-xs text-[#475569]">
                <div class="flex items-center justify-between">
                  <span class="font-semibold text-[#0F172A]">{{ auth.activeOrganization()?.name }}</span>
                  <span class="rounded bg-[#EFF6FF] text-[#0755FF] px-2 py-0.5 font-semibold">{{ form.level }}</span>
                </div>
                <p>📅 {{ form.startDate || 'Start TBA' }} – {{ form.endDate || 'End TBA' }}</p>
                <p>📍 {{ form.venueName || 'Venue TBA' }}{{ form.city ? ', ' + form.city : '' }}</p>
                @if (form.description) {
                  <p class="text-[#64748B] leading-relaxed">{{ form.description }}</p>
                }
              </div>
            </div>

            <div class="tos-card p-4 bg-amber-50/70 border-amber-200 space-y-1">
              <p class="text-xs font-bold text-[#0F172A]">💡 Next Step</p>
              <p class="text-xs text-[#64748B]">{{ nextStepHint() }}</p>
            </div>
          </aside>
        </div>
      </div>
    </app-admin-layout>
  `,
})
export class TournamentWizardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(TournamentApiService);
  private readonly tenant = inject(TenantService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly tournamentId = signal<string | null>(null);
  protected readonly detail = signal<TournamentDetailDto | null>(null);
  protected readonly ruleSets = signal<SportRuleSetDto[]>([]);
  protected readonly orgMembers = signal<OrgMemberView[]>([]);
  protected readonly stepIndex = signal(0);
  protected readonly saving = signal(false);

  protected readonly categories = computed<CategoryDto[]>(() => this.detail()?.categories ?? []);

  protected form = {
    name: '',
    slug: '',
    description: '',
    level: 'DISTRICT',
    tournamentType: 'OPEN',
    venueName: '',
    city: '',
    country: 'India',
    timezone: 'Asia/Kolkata',
    startDate: '',
    endDate: '',
    maxPlayers: 256 as number | null,
    allowWaitlist: true,
    publicTournament: true,
    ruleSetId: '' as string,
    customFieldsJson: null as string | null,
    duplicateRule: 'PLAYER_CATEGORY',
  };

  protected quickCustomDiscipline = '';
  protected quickCategory = {
    name: "Men's Singles (Open)",
    discipline: 'MS',
    subcategory: '',
    matchFormat: 'SINGLES',
    gender: 'MALE',
    ageGroup: 'OPEN',
    maxEntries: 32,
    entryFeeMinor: 49900,
  };

  protected staffUserId = '';
  protected staffRole = 'TOURNAMENT_DIRECTOR';

  protected readonly wizardSteps = computed<StepItem[]>(() => [
    { id: 'basic', label: 'Basic Info', completed: this.stepIndex() > 0 },
    { id: 'dates', label: 'Dates & Venue', completed: this.stepIndex() > 1 },
    { id: 'cats', label: 'Categories', completed: this.stepIndex() > 2 },
    { id: 'rules', label: 'Rules & Format', completed: this.stepIndex() > 3 },
    { id: 'reg', label: 'Registration', completed: this.stepIndex() > 4 },
    { id: 'staff', label: 'Staff & Roles', completed: this.stepIndex() > 5 },
    { id: 'review', label: 'Review & Publish', completed: false },
  ]);

  protected readonly nextStepHint = computed(() => {
    switch (this.stepIndex()) {
      case 0:
        return 'Set tournament dates, venue, and timezone details.';
      case 1:
        return 'Add badminton competition categories (MS, WS, MD, WD, XD).';
      case 2:
        return 'Review BWF / Club game scoring presets.';
      case 3:
        return 'Configure registration capacity and waitlist behavior.';
      case 4:
        return 'Assign directors and umpires from your organization.';
      case 5:
        return 'Verify completeness checks and publish your tournament.';
      default:
        return 'Publish when all completeness requirements pass.';
    }
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const paramId = this.route.snapshot.paramMap.get('id');

    this.api.listRuleSets().subscribe((sets) => {
      this.ruleSets.set(sets);
      if (!this.form.ruleSetId && sets.length > 0) {
        this.form.ruleSetId = sets[0].id;
      }
    });

    if (orgId) {
      this.tenant.listMembers(orgId).subscribe((members) => {
        this.orgMembers.set(members);
        if (members.length > 0 && !this.staffUserId) {
          this.staffUserId = members[0].userId;
        }
      });
    }

    if (orgId && paramId) {
      this.tournamentId.set(paramId);
      this.api.getTournament(orgId, paramId).subscribe((d) => this.applyDetail(d));
    }
  }

  protected syncQuickFormat(disc: string): void {
    if (disc === 'WR') {
      this.quickCategory.matchFormat = 'SINGLES';
      this.quickCategory.gender = 'MIXED';
      this.quickCategory.ageGroup = 'WEIGHT_RUNNER';
      this.quickCategory.name = 'Weight Runner (Age 45+)';
      return;
    }
    this.quickCategory.matchFormat = disc === 'MD' || disc === 'WD' || disc === 'XD' ? 'DOUBLES' : 'SINGLES';
    this.quickCategory.gender = disc.startsWith('W') ? 'FEMALE' : disc === 'XD' ? 'MIXED' : 'MALE';
    this.quickCategory.ageGroup = 'OPEN';
    const labels: Record<string, string> = {
      MS: "Men's Singles (Open)",
      WS: "Women's Singles (Open)",
      MD: "Men's Doubles (Open)",
      WD: "Women's Doubles (Open)",
      XD: 'Mixed Doubles (Open)',
    };
    this.quickCategory.name = labels[disc] ?? disc;
  }

  protected quickFeeInr(): number {
    return Math.round((this.quickCategory.entryFeeMinor || 0) / 100);
  }

  protected setQuickFeeInr(val: number): void {
    this.quickCategory.entryFeeMinor = Math.max(0, Math.round((Number(val) || 0) * 100));
  }

  protected toggleQuickFree(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.quickCategory.entryFeeMinor = checked ? 0 : 49900;
  }

  protected prevStep(): void {
    if (this.stepIndex() > 0) {
      this.stepIndex.set(this.stepIndex() - 1);
    }
  }

  protected saveCurrentStep(advance: boolean): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    if (!this.form.name.trim()) {
      this.toast.show({ title: 'Tournament name is required.', tone: 'warning' });
      return;
    }

    this.saving.set(true);
    const id = this.tournamentId();
    const nextStep = advance ? Math.min(7, this.stepIndex() + 2) : this.stepIndex() + 1;
    const payload = {
      name: this.form.name,
      slug: this.form.slug || undefined,
      description: this.form.description || undefined,
      level: this.form.level,
      tournamentType: this.form.tournamentType,
      venueName: this.form.venueName || undefined,
      city: this.form.city || undefined,
      country: this.form.country,
      timezone: this.form.timezone,
      startDate: this.form.startDate || null,
      endDate: this.form.endDate || null,
      maxPlayers: this.form.maxPlayers || null,
      allowWaitlist: this.form.allowWaitlist,
      publicTournament: this.form.publicTournament,
      ruleSetId: this.form.ruleSetId || null,
      customFieldsJson: this.form.customFieldsJson,
      duplicateRule: this.form.duplicateRule,
      currentWizardStep: nextStep,
    };

    const obs = id
      ? this.api.updateTournament(orgId, id, payload)
      : this.api.createTournament(orgId, payload);

    obs.subscribe({
      next: (saved) => {
        this.applyDetail(saved);
        this.saving.set(false);
        this.toast.show({ title: id ? 'Draft step saved.' : 'Tournament draft created.', tone: 'success' });
        if (!id) {
          this.tournamentId.set(saved.id);
          void this.router.navigate(['/app/tournaments', saved.id, 'wizard'], { replaceUrl: true });
        }
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Unable to save tournament.', tone: 'error' });
      },
    });
  }

  protected addQuickCategory(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.tournamentId();
    if (!orgId || !id) return;
    const discipline = this.quickCategory.discipline === 'CUSTOM'
      ? (this.quickCustomDiscipline.trim().toUpperCase() || 'CUSTOM')
      : this.quickCategory.discipline;
    this.api
      .createCategory(orgId, id, {
        ...this.quickCategory,
        discipline,
        subcategory: this.quickCategory.subcategory.trim() || null,
      })
      .subscribe({
      next: () => {
        this.toast.show({ title: 'Category added.', tone: 'success' });
        this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
      },
      error: (err) => {
        this.toast.show({ title: err?.error?.detail ?? 'Failed to add category.', tone: 'error' });
      },
    });
  }

  protected assignStaffMember(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.tournamentId();
    if (!orgId || !id || !this.staffUserId) return;
    this.api.assignStaff(orgId, id, this.staffUserId, this.staffRole).subscribe({
      next: () => {
        this.toast.show({ title: 'Tournament staff assigned.', tone: 'success' });
        this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
      },
      error: (err) => {
        this.toast.show({ title: err?.error?.detail ?? 'Unable to assign staff.', tone: 'error' });
      },
    });
  }

  protected uploadBanner(file: File): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.tournamentId();
    if (!orgId || !id) return;
    this.api.uploadBanner(orgId, id, file).subscribe({
      next: (d) => {
        this.detail.set(d);
        this.toast.show({ title: 'Tournament banner uploaded.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Upload failed.', tone: 'error' }),
    });
  }

  protected publishNow(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.tournamentId();
    if (!orgId || !id) return;
    this.saving.set(true);
    this.api.transitionTournament(orgId, id, 'PUBLISHED', 'Wizard completed').subscribe({
      next: (d) => {
        this.detail.set(d);
        this.saving.set(false);
        this.toast.show({ title: 'Tournament published!', tone: 'success' });
        void this.router.navigate(['/app/tournaments', id, 'overview']);
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Publish failed.', tone: 'error' });
      },
    });
  }

  private applyDetail(d: TournamentDetailDto): void {
    this.detail.set(d);
    if (d.currentWizardStep >= 1 && d.currentWizardStep <= 7) {
      this.stepIndex.set(d.currentWizardStep - 1);
    }
    this.form = {
      name: d.name,
      slug: d.slug,
      description: d.description ?? '',
      level: d.level,
      tournamentType: d.tournamentType,
      venueName: d.venueName ?? '',
      city: d.city ?? '',
      country: d.country,
      timezone: d.timezone,
      startDate: d.startDate ?? '',
      endDate: d.endDate ?? '',
      maxPlayers: d.maxPlayers,
      allowWaitlist: d.allowWaitlist,
      publicTournament: d.publicTournament,
      ruleSetId: d.ruleSetId ?? this.form.ruleSetId,
      customFieldsJson: d.customFieldsJson ?? null,
      duplicateRule: d.duplicateRule ?? 'PLAYER_CATEGORY',
    };
  }
}
