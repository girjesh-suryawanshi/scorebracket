import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { OrgMemberView, TenantService } from '../../core/auth/tenant.service';
import {
  CategoryExceptionRuleConfig,
  CategoryLimitRuleConfig,
  DynamicFormFieldDto,
  ParticipationOverrideRuleConfig,
  PlayerRegistrationService,
  RuleImpactPreviewDto,
  TournamentRulesOverviewDto,
  UniqueIdentityRuleConfig,
} from '../../core/players/player-registration.service';
import { CategoryDto, TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-staff-rules-page',
  standalone: true,
  imports: [FormsModule, RouterLink, AdminLayoutComponent, TosStatusBadgeComponent],
  template: `
    <app-admin-layout
      headerTitle="Tournament Staff & Rules"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (detail(); as t) {
        <div class="max-w-5xl mx-auto space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-xs text-[#64748B]">{{ t.name }}</p>
              <h1 class="text-2xl font-bold text-[#06182F]">
                {{ mode() === 'rules' ? 'Registration, Eligibility & Scoring Rules' : 'Tournament Staff & Roles' }}
              </h1>
            </div>
            <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="tos-btn-secondary">← Back to Overview</a>
          </div>

          @if (mode() === 'staff') {
            <section class="tos-card p-6 space-y-4">
              <h2 class="text-base font-bold text-[#0F172A]">Assign Organization Member</h2>
              <div class="grid gap-3 sm:grid-cols-3 items-end">
                <div>
                  <label for="st-user" class="block text-xs font-semibold text-[#334155] mb-1">Member</label>
                  <select id="st-user" class="tos-input" [(ngModel)]="selectedUserId">
                    @for (m of orgMembers(); track m.userId) {
                      <option [value]="m.userId">{{ m.fullName }} ({{ m.email }})</option>
                    }
                  </select>
                </div>
                <div>
                  <label for="st-role" class="block text-xs font-semibold text-[#334155] mb-1">Role</label>
                  <select id="st-role" class="tos-input" [(ngModel)]="selectedRole">
                    <option value="TOURNAMENT_DIRECTOR">Tournament Director</option>
                    <option value="REGISTRATION_MANAGER">Registration Manager</option>
                    <option value="FINANCE_MANAGER">Finance Manager</option>
                    <option value="UMPIRE">Umpire / Referee</option>
                    <option value="COURT_MANAGER">Court Manager</option>
                  </select>
                </div>
                <button type="button" class="tos-btn-primary" (click)="assignStaff()">Assign</button>
              </div>

              <ul class="divide-y divide-[#E2E8F0] pt-2">
                @for (s of t.staff; track s.id) {
                  <li class="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p class="text-sm font-semibold text-[#0F172A]">{{ s.fullName }}</p>
                      <p class="text-xs text-[#64748B]">{{ s.email }}</p>
                    </div>
                    <div class="flex items-center gap-3">
                      <app-tos-status-badge [label]="s.staffRole" tone="info" />
                      <button type="button" class="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer" (click)="removeStaff(s.id)">
                        Remove
                      </button>
                    </div>
                  </li>
                }
              </ul>
            </section>
          } @else {
            <div class="space-y-6">
              <!-- Player Unique Identity & Category Participation Rules Engine -->
              <section class="tos-card p-6 space-y-5">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 class="text-lg font-bold text-[#0F172A]">Unique Player Identity &amp; Category Limits</h2>
                    <p class="text-xs text-[#64748B]">
                      Define how duplicate athletes are detected and limit how many categories each player can enter. Changes are dry-run checked before saving.
                    </p>
                  </div>
                  @if (rulesOverview(); as ov) {
                    <app-tos-status-badge
                      [label]="ov.tournamentStatus"
                      tone="info"
                    />
                  }
                </div>

                <!-- 1. Unique Player Identification Rule -->
                <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p class="text-sm font-bold text-[#0F172A]">1. Unique Player Identification Rule</p>
                      <p class="text-[11px] text-[#64748B]">Prevents duplicate registrations across Public Portal, Manual Entry &amp; CSV Import.</p>
                    </div>
                    <label class="inline-flex items-center gap-2 font-semibold text-[#0755FF] cursor-pointer">
                      <input id="rule-uid-enabled" type="checkbox" [(ngModel)]="uniqueRule.enabled" (ngModelChange)="onUniqueEnabledChange($event)" />
                      <span>Enable Identity Rule</span>
                    </label>
                  </div>

                  @if (uniqueRule.enabled) {
                    <div class="grid gap-3 sm:grid-cols-3 pt-1">
                      <div>
                        <label for="rule-uid-mode" class="block font-semibold text-[#334155] mb-1">Identification Method</label>
                        <select id="rule-uid-mode" class="tos-input" [(ngModel)]="uniqueRule.mode" (ngModelChange)="onUniqueModeChange($event)">
                          <option value="SIMPLE">Simple (Single Field)</option>
                          <option value="COMPOSITE">Composite (Combine 2+ Fields)</option>
                        </select>
                      </div>
                      <div>
                        <label for="rule-uid-scope" class="block font-semibold text-[#334155] mb-1">Uniqueness Scope</label>
                        <select id="rule-uid-scope" class="tos-input" [(ngModel)]="uniqueRule.scope">
                          <option value="TOURNAMENT">Within Tournament</option>
                          <option value="CATEGORY">Within Category</option>
                          <option value="ORGANIZATION">Across Organization</option>
                        </select>
                      </div>
                      <div class="flex flex-col justify-end gap-1 pb-1">
                        <label class="inline-flex items-center gap-2 font-medium text-[#334155] cursor-pointer">
                          <input type="checkbox" [(ngModel)]="uniqueRule.mandatoryOnRegistration" />
                          <span>Require on registration form</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <p class="font-semibold text-[#334155] mb-1.5">
                        {{ uniqueRule.mode === 'SIMPLE' ? 'Select 1 Identifier Attribute *' : 'Combine 2 or More Identifier Attributes *' }}
                      </p>
                      <div class="flex flex-wrap gap-1.5">
                        @for (attr of availableIdentityAttributes(); track attr.key) {
                          <button
                            type="button"
                            class="rounded-full px-3 py-1 text-[11px] font-semibold border cursor-pointer"
                            [class]="hasIdentityAttr(attr.key) ? 'bg-[#0755FF] text-white border-[#0755FF]' : 'bg-white text-[#334155] border-[#CBD5E1]'"
                            (click)="toggleIdentityAttr(attr.key)"
                          >
                            {{ hasIdentityAttr(attr.key) ? '✓ ' : '' }}{{ attr.label }}
                          </button>
                        }
                      </div>
                    </div>

                    <div class="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 text-[11px] text-[#1E40AF]">
                      <strong>Live Rule Preview:</strong> {{ uniqueRulePreview() }}
                    </div>
                  }
                </div>

                <!-- 2. Category Participation Limits -->
                <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p class="text-sm font-bold text-[#0F172A]">2. Maximum Categories Per Player &amp; Combination Rules</p>
                      <p class="text-[11px] text-[#64748B]">Enforced across primary athletes and Doubles / Mixed Doubles partners.</p>
                    </div>
                    <label class="inline-flex items-center gap-2 font-semibold text-[#0755FF] cursor-pointer">
                      <input id="rule-cat-enabled" type="checkbox" [(ngModel)]="limitRule.enabled" />
                      <span>Enable Participation Limit</span>
                    </label>
                  </div>

                  @if (limitRule.enabled) {
                    <div class="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label for="rule-max-cats" class="block font-semibold text-[#334155] mb-1">Max Active Categories per Player</label>
                        <input
                          id="rule-max-cats"
                          type="number"
                          min="1"
                          max="12"
                          class="tos-input"
                          [(ngModel)]="limitRule.maxCategoriesPerPlayer"
                          placeholder="Leave blank for unlimited"
                        />
                      </div>
                      <div class="flex items-end pb-2">
                        <label class="inline-flex items-center gap-2 font-semibold text-[#334155] cursor-pointer">
                          <input
                            type="checkbox"
                            [ngModel]="limitRule.limitScope === 'CATEGORY_GROUP'"
                            (ngModelChange)="limitRule.limitScope = $event ? 'CATEGORY_GROUP' : 'TOURNAMENT'"
                          />
                          <span>Apply separate max limits per category group</span>
                        </label>
                      </div>
                    </div>

                    @if (limitRule.limitScope === 'CATEGORY_GROUP') {
                      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                        <div>
                          <label for="grp-singles" class="block font-semibold text-[#475569] mb-1">Max Singles</label>
                          <input id="grp-singles" type="number" min="0" max="5" class="tos-input" [(ngModel)]="groupLimitsForm['SINGLES']" />
                        </div>
                        <div>
                          <label for="grp-doubles" class="block font-semibold text-[#475569] mb-1">Max Doubles</label>
                          <input id="grp-doubles" type="number" min="0" max="5" class="tos-input" [(ngModel)]="groupLimitsForm['DOUBLES']" />
                        </div>
                        <div>
                          <label for="grp-xd" class="block font-semibold text-[#475569] mb-1">Max Mixed Doubles</label>
                          <input id="grp-xd" type="number" min="0" max="5" class="tos-input" [(ngModel)]="groupLimitsForm['MIXED_DOUBLES']" />
                        </div>
                        <div>
                          <label for="grp-wr" class="block font-semibold text-[#475569] mb-1">Max Veterans (45+)</label>
                          <input id="grp-wr" type="number" min="0" max="5" class="tos-input" [(ngModel)]="groupLimitsForm['WEIGHT_RUN']" />
                        </div>
                      </div>
                    }

                    <!-- Eligible Categories -->
                    <div>
                      <p class="font-semibold text-[#334155] mb-1">Eligible Categories (leave unchecked to allow all active categories)</p>
                      <div class="flex flex-wrap gap-1.5">
                        @for (cat of t.categories; track cat.id) {
                          <button
                            type="button"
                            class="rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer"
                            [class]="isEligibleCategorySelected(cat.id) ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white text-[#334155] border-[#CBD5E1]'"
                            (click)="toggleEligibleCategory(cat.id)"
                          >
                            {{ isEligibleCategorySelected(cat.id) ? '✓ ' : '' }}{{ cat.name }} ({{ cat.discipline }})
                          </button>
                        }
                      </div>
                    </div>

                    <!-- Restricted Category Combinations -->
                    @if (t.categories.length >= 2) {
                      <div class="space-y-2 border-t border-[#E2E8F0] pt-2">
                        <p class="font-semibold text-[#334155]">Restricted Category Combinations (Mutually Exclusive)</p>
                        <div class="flex flex-wrap items-center gap-2">
                          <select class="tos-input !w-auto min-w-[160px]" [(ngModel)]="restrictCatA">
                            @for (c of t.categories; track c.id) {
                              <option [value]="c.id">{{ c.name }}</option>
                            }
                          </select>
                          <span class="text-[#64748B] font-bold">× cannot pair with ×</span>
                          <select class="tos-input !w-auto min-w-[160px]" [(ngModel)]="restrictCatB">
                            @for (c of t.categories; track c.id) {
                              <option [value]="c.id">{{ c.name }}</option>
                            }
                          </select>
                          <button type="button" class="tos-btn-secondary !min-h-[34px] px-3 text-xs cursor-pointer" (click)="addRestrictedPair()">
                            + Add Restriction
                          </button>
                        </div>
                        @if (limitRule.restrictedCombinations.length > 0) {
                          <div class="flex flex-wrap gap-1.5">
                            @for (pair of limitRule.restrictedCombinations; track pair.categoryIdA + '-' + pair.categoryIdB; let i = $index) {
                              <span class="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-800">
                                {{ categoryName(pair.categoryIdA) }} × {{ categoryName(pair.categoryIdB) }}
                                <button type="button" class="font-bold hover:text-red-950 cursor-pointer" (click)="removeRestrictedPair(i)">✕</button>
                              </span>
                            }
                          </div>
                        }
                      </div>

                      <!-- Per-Category Participation Rules Matrix -->
                      <div class="space-y-2.5 border-t border-[#E2E8F0] pt-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p class="font-semibold text-[#334155]">Per-Category Participation Matrix (Optional)</p>
                            <p class="text-[11px] text-[#64748B]">Define which additional categories remain eligible or restricted when a player enters a specific category.</p>
                          </div>
                        </div>
                        <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
                          <div class="grid gap-2.5 sm:grid-cols-3">
                            <div>
                              <label for="mat-src-cat" class="block text-[11px] font-semibold text-[#475569] mb-1">If Player Selects Category *</label>
                              <select id="mat-src-cat" class="tos-input" [(ngModel)]="matrixDraft.sourceCategoryId">
                                @for (c of t.categories; track c.id) {
                                  <option [value]="c.id">{{ c.name }}</option>
                                }
                              </select>
                            </div>
                            <div>
                              <label for="mat-max-cat" class="block text-[11px] font-semibold text-[#475569] mb-1">Max Total Categories (with this)</label>
                              <input id="mat-max-cat" type="number" min="1" max="12" class="tos-input" [(ngModel)]="matrixDraft.maxAdditionalCategories" [disabled]="matrixDraft.allowUnlimited" placeholder="Optional cap" />
                            </div>
                            <div class="flex items-end pb-1.5">
                              <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                                <input type="checkbox" [(ngModel)]="matrixDraft.allowUnlimited" />
                                <span>Allow Unlimited Combinations</span>
                              </label>
                            </div>
                          </div>
                          @if (!matrixDraft.allowUnlimited) {
                            <div class="grid gap-3 sm:grid-cols-2">
                              <div>
                                <p class="text-[11px] font-semibold text-[#15803D] mb-1">Allowed Additional Categories (leave blank for any non-restricted)</p>
                                <div class="flex flex-wrap gap-1.5">
                                  @for (c of t.categories; track c.id) {
                                    @if (c.id !== matrixDraft.sourceCategoryId) {
                                      <button type="button" class="rounded-full px-2 py-0.5 text-[11px] border cursor-pointer"
                                        [class]="matrixDraft.allowedAdditionalCategoryIds.includes(c.id) ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-[#334155] border-[#CBD5E1]'"
                                        (click)="toggleMatrixCat('allowed', c.id)">
                                        {{ matrixDraft.allowedAdditionalCategoryIds.includes(c.id) ? '✓ ' : '' }}{{ c.name }}
                                      </button>
                                    }
                                  }
                                </div>
                              </div>
                              <div>
                                <p class="text-[11px] font-semibold text-[#B91C1C] mb-1">Restricted Categories (Mutually Exclusive)</p>
                                <div class="flex flex-wrap gap-1.5">
                                  @for (c of t.categories; track c.id) {
                                    @if (c.id !== matrixDraft.sourceCategoryId) {
                                      <button type="button" class="rounded-full px-2 py-0.5 text-[11px] border cursor-pointer"
                                        [class]="matrixDraft.restrictedCategoryIds.includes(c.id) ? 'bg-red-600 text-white border-red-600' : 'bg-white text-[#334155] border-[#CBD5E1]'"
                                        (click)="toggleMatrixCat('restricted', c.id)">
                                        {{ matrixDraft.restrictedCategoryIds.includes(c.id) ? '✕ ' : '' }}{{ c.name }}
                                      </button>
                                    }
                                  }
                                </div>
                              </div>
                            </div>
                          }
                          <button type="button" class="tos-btn-secondary !min-h-[34px] px-3 text-xs cursor-pointer" (click)="saveMatrixRule()">
                            + Save Per-Category Rule
                          </button>
                        </div>

                        @if ((limitRule.perCategoryRules?.length ?? 0) > 0) {
                          <ul class="space-y-1.5">
                            @for (pr of limitRule.perCategoryRules ?? []; track pr.sourceCategoryId; let pi = $index) {
                              <li class="rounded-lg bg-white border border-[#E2E8F0] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <div>
                                  <strong>{{ categoryName(pr.sourceCategoryId) }}</strong> →
                                  @if (pr.allowUnlimited) {
                                    <span class="text-emerald-700 font-semibold">Unlimited additional events</span>
                                  } @else {
                                    <span>Max {{ pr.maxAdditionalCategories ?? 'any' }}</span>
                                    @if (pr.allowedAdditionalCategoryIds.length) {
                                      · Allowed: <strong>{{ joinCatNames(pr.allowedAdditionalCategoryIds) }}</strong>
                                    }
                                    @if (pr.restrictedCategoryIds.length) {
                                      · Blocked: <span class="text-red-700 font-semibold">{{ joinCatNames(pr.restrictedCategoryIds) }}</span>
                                    }
                                  }
                                </div>
                                <button type="button" class="text-red-600 font-bold hover:underline cursor-pointer" (click)="removeMatrixRule(pi)">Remove</button>
                              </li>
                            }
                          </ul>
                        }
                      </div>
                    }

                    <!-- Segment Exception Overrides (Female, Veterans 45+, Custom) -->
                    <div class="space-y-2.5 border-t border-[#E2E8F0] pt-3">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p class="font-semibold text-[#0F172A]">Special Participation Exceptions (Female, Veterans &gt; 45 &amp; Custom Segments)</p>
                          <p class="text-[11px] text-[#64748B]">Override the default limit for specific athletes (e.g. Female max 3, Veterans 45+ max 3).</p>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                          <button type="button" class="rounded-full bg-white border border-teal-300 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] cursor-pointer" (click)="addPresetSegment('FEMALE')">
                            + Female (Max 3)
                          </button>
                          <button type="button" class="rounded-full bg-white border border-amber-300 px-2.5 py-1 text-[11px] font-semibold text-[#B45309] cursor-pointer" (click)="addPresetSegment('VETERANS')">
                            + Veterans &gt; 45 (Max 3)
                          </button>
                        </div>
                      </div>
                      <div class="grid gap-2 sm:grid-cols-5 items-end bg-white rounded-lg border border-[#E2E8F0] p-2.5">
                        <div class="sm:col-span-2">
                          <label for="rl-ov-label" class="block text-[11px] font-semibold text-[#334155] mb-1">Exception Name</label>
                          <input id="rl-ov-label" type="text" class="tos-input" [(ngModel)]="segmentDraft.label" placeholder="e.g. Female Players Bonus" />
                        </div>
                        <div>
                          <label for="rl-ov-gender" class="block text-[11px] font-semibold text-[#334155] mb-1">Gender</label>
                          <select id="rl-ov-gender" class="tos-input" [(ngModel)]="segmentDraft.gender">
                            <option value="ANY">Any</option>
                            <option value="FEMALE">Female Only</option>
                            <option value="MALE">Male Only</option>
                          </select>
                        </div>
                        <div>
                          <label for="rl-ov-age" class="block text-[11px] font-semibold text-[#334155] mb-1">Min Age</label>
                          <input id="rl-ov-age" type="number" min="10" max="90" class="tos-input" [(ngModel)]="segmentDraft.minAge" placeholder="e.g. 46" />
                        </div>
                        <div>
                          <label for="rl-ov-max" class="block text-[11px] font-semibold text-[#334155] mb-1">Allowed Limit</label>
                          <select id="rl-ov-max" class="tos-input" [(ngModel)]="segmentDraft.maxMode">
                            <option value="3">Max 3</option>
                            <option value="4">Max 4</option>
                            <option value="5">Max 5</option>
                            <option value="UNLIMITED">Unlimited</option>
                          </select>
                        </div>
                        <div class="sm:col-span-5 flex flex-wrap items-center justify-between gap-2 pt-1">
                          <label class="inline-flex items-center gap-2 text-[11px] font-medium text-[#334155] cursor-pointer">
                            <input type="checkbox" [(ngModel)]="segmentDraft.matchVeteranCategory" />
                            <span>Match Veterans (&gt; 45) / Weight-Runner categories</span>
                          </label>
                          <button type="button" class="tos-btn-secondary !min-h-[32px] px-3 text-xs cursor-pointer" (click)="addSegmentRule()">+ Add Exception</button>
                        </div>
                      </div>
                      @if ((limitRule.segmentOverrides?.length ?? 0) > 0) {
                        <ul class="space-y-1.5">
                          @for (so of limitRule.segmentOverrides ?? []; track so.id; let si = $index) {
                            <li class="rounded-lg bg-white border border-teal-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span>
                                <strong>{{ so.label }}</strong> ({{ so.gender }}@if (so.minAge) {, Age {{ so.minAge }}+}@if (so.matchVeteranCategory) {, Veterans 45+})
                                → <strong class="text-[#0F766E]">{{ so.allowUnlimited ? 'Unlimited' : 'Max ' + so.maxCategoriesPerPlayer }}</strong>
                              </span>
                              <button type="button" class="text-red-600 font-bold hover:underline cursor-pointer" (click)="removeSegmentRule(si)">Remove</button>
                            </li>
                          }
                        </ul>
                      }
                    </div>

                    <!-- Category Exception Rules (Mixed Doubles Open / Age Bypass / Bonus Cap) -->
                    <div class="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50 p-3.5 space-y-3 text-xs">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p class="font-bold text-[#0F172A]">Category Exception Rules (Mixed Doubles Open / Any-Age Pairing)</p>
                          <p class="text-[11px] text-[#475569]">
                            Exempt a specific category from age/45+ rules (Mixed Doubles still requires 1 Male + 1 Female) and/or from the player max-categories cap.
                          </p>
                        </div>
                        <button
                          type="button"
                          class="rounded-full bg-white border border-indigo-300 px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-indigo-50 cursor-pointer"
                          (click)="addMixedOpenExceptionPreset()"
                        >
                          + Mixed Doubles Open (No Age Limit · 1M + 1F Only)
                        </button>
                      </div>
                      <div class="grid gap-2 sm:grid-cols-4 items-end bg-white rounded-lg border border-[#E2E8F0] p-2.5">
                        <div>
                          <label for="sr-ce-cat" class="block text-[11px] font-semibold text-[#334155] mb-1">Category</label>
                          <select id="sr-ce-cat" class="tos-input" [(ngModel)]="catExceptionDraft.categoryId">
                            <option value="">Select category…</option>
                            @for (c of t.categories; track c.id) {
                              <option [value]="c.id">{{ c.name }}</option>
                            }
                          </select>
                        </div>
                        <div>
                          <label for="sr-ce-label" class="block text-[11px] font-semibold text-[#334155] mb-1">Exception Label</label>
                          <input id="sr-ce-label" type="text" class="tos-input" [(ngModel)]="catExceptionDraft.label" placeholder="e.g. Mixed Doubles Open" />
                        </div>
                        <div class="space-y-1">
                          <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#334155] cursor-pointer">
                            <input type="checkbox" [(ngModel)]="catExceptionDraft.bypassAgeCriteria" />
                            <span>Ignore Age / 45+ Criteria</span>
                          </label>
                          <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#334155] cursor-pointer">
                            <input type="checkbox" [(ngModel)]="catExceptionDraft.exemptFromMaxLimit" />
                            <span>Exempt from Max Cap</span>
                          </label>
                        </div>
                        <button type="button" class="tos-btn-secondary !min-h-[32px] px-3 text-xs cursor-pointer" (click)="addCategoryException()">+ Add Category Exception</button>
                      </div>
                      @if ((limitRule.categoryExceptions?.length ?? 0) > 0) {
                        <ul class="space-y-1.5">
                          @for (ce of limitRule.categoryExceptions ?? []; track ce.id; let ci = $index) {
                            <li class="rounded-lg bg-white border border-indigo-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span>
                                <strong>{{ ce.label }}</strong> ({{ categoryName(ce.categoryId) }}) ·
                                @if (ce.bypassAgeCriteria) { <strong class="text-[#0F766E]">No Age / 45+ Limit</strong> }
                                @if (ce.bypassAgeCriteria && ce.exemptFromMaxLimit) { · }
                                @if (ce.exemptFromMaxLimit) { <strong class="text-[#1D4ED8]">Exempt from Max Cap</strong> }
                              </span>
                              <button type="button" class="text-red-600 font-bold hover:underline cursor-pointer" (click)="removeCategoryException(ci)">Remove</button>
                            </li>
                          }
                        </ul>
                      }
                    </div>
                  }
                </div>

                <!-- Action Bar & Audit Reason -->
                <div class="flex flex-wrap items-end justify-between gap-3 pt-1">
                  <div class="flex-1 min-w-[220px]">
                    <label for="rule-reason" class="block text-xs font-semibold text-[#334155] mb-1">Change Note (recorded in audit log)</label>
                    <input id="rule-reason" type="text" class="tos-input" [(ngModel)]="changeReason" placeholder="e.g. Enforce employee ID check & max 2 events" />
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <button type="button" class="tos-btn-secondary text-xs cursor-pointer" (click)="resetDomain('ALL')">
                      Reset / Disable All Rules
                    </button>
                    <button type="button" class="tos-btn-secondary text-xs cursor-pointer" [disabled]="ruleBusy()" (click)="runPreviewImpact()">
                      🔍 Preview Conflict Impact
                    </button>
                    <button type="button" class="tos-btn-primary text-xs cursor-pointer" [disabled]="ruleBusy()" (click)="attemptSaveRules()">
                      {{ ruleBusy() ? 'Saving…' : 'Save Registration Rules' }}
                    </button>
                  </div>
                </div>

                <!-- Dry-run Impact Conflict Inspector -->
                @if (impactPreview(); as imp) {
                  <div
                    class="rounded-xl border p-4 space-y-3 text-xs"
                    [class]="imp.hasConflicts ? 'border-amber-300 bg-amber-50' : 'border-emerald-200 bg-emerald-50'"
                  >
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="font-bold text-sm" [class]="imp.hasConflicts ? 'text-amber-950' : 'text-emerald-900'">
                        {{ imp.previewSummary }}
                      </p>
                      <span class="font-mono text-[11px] font-semibold">
                        Status: {{ imp.tournamentStatus }}
                      </span>
                    </div>

                    @if (imp.identityConflicts.length > 0) {
                      <div class="space-y-1">
                        <p class="font-bold text-amber-900">Duplicate Identity Conflicts ({{ imp.identityConflicts.length }}):</p>
                        @for (dc of imp.identityConflicts; track dc.identityLabel) {
                          <p class="text-[11px] text-amber-900 bg-white/80 rounded px-2.5 py-1 border border-amber-200">
                            <strong>{{ dc.identityLabel }}</strong> ({{ dc.conflictType }}) — {{ dc.message }}
                          </p>
                        }
                      </div>
                    }

                    @if (imp.categoryLimitConflicts.length > 0) {
                      <div class="space-y-1">
                        <p class="font-bold text-amber-900">Category Participation Limit Conflicts ({{ imp.categoryLimitConflicts.length }}):</p>
                        @for (cc of imp.categoryLimitConflicts; track cc.playerId) {
                          <p class="text-[11px] text-amber-900 bg-white/80 rounded px-2.5 py-1 border border-amber-200">
                            <strong>{{ cc.playerName }}</strong> ({{ cc.currentCategoryCount }}/{{ cc.allowedMax }}) — {{ cc.message }}
                          </p>
                        }
                      </div>
                    }

                    @if (imp.hasConflicts) {
                      <div class="rounded-lg bg-white p-3 border border-amber-300 space-y-2">
                        <p class="font-bold text-[#0F172A]">Choose Safe Resolution Mode Before Applying:</p>
                        <div class="flex flex-wrap gap-2">
                          <button
                            type="button"
                            class="tos-btn-primary text-xs cursor-pointer"
                            (click)="confirmAndApplyRules('FUTURE_ONLY')"
                          >
                            Apply to Future Registrations Only (Keep Existing Safe)
                          </button>
                          <button
                            type="button"
                            class="tos-btn-secondary text-xs text-[#DC2626] border-red-200 cursor-pointer"
                            (click)="confirmAndApplyRules('STRICT_VALIDATED')"
                          >
                            Enforce Strictly (Requires Conflict Resolution First)
                          </button>
                        </div>
                      </div>
                    }
                  </div>
                }

                <!-- Audit Trail -->
                @if ((rulesOverview()?.auditLogs?.length ?? 0) > 0) {
                  <div class="border-t border-[#E2E8F0] pt-3 space-y-2">
                    <p class="text-xs font-bold uppercase tracking-wider text-[#64748B]">Rule Audit History</p>
                    <div class="max-h-40 overflow-y-auto divide-y divide-[#F1F5F9] text-xs">
                      @for (log of rulesOverview()!.auditLogs; track log.id) {
                        <div class="py-1.5 flex flex-wrap items-center justify-between gap-2">
                          <span>
                            <strong class="text-[#0F172A]">{{ log.ruleDomain }}</strong> ·
                            <span class="font-mono text-[#0755FF]">{{ log.action }}</span>
                            @if (log.reason) { — <span class="text-[#475569]">{{ log.reason }}</span> }
                          </span>
                          <span class="text-[11px] text-[#64748B]">{{ log.resolutionPolicy }} · {{ log.createdAt.slice(0, 19).replace('T', ' ') }}</span>
                        </div>
                      }
                    </div>
                  </div>
                }
              </section>

              <h2 class="text-base font-bold text-[#0F172A] pt-2">Category Match &amp; Scoring Rules</h2>
              @for (cat of t.categories; track cat.id) {
                <section class="tos-card p-5 space-y-4">
                  <div class="flex items-center justify-between">
                    <h3 class="text-base font-bold text-[#0F172A]">{{ cat.name }} ({{ cat.discipline }})</h3>
                    <button type="button" class="tos-btn-primary" (click)="saveRules(cat)">Save Rules</button>
                  </div>
                  <div class="grid gap-3 sm:grid-cols-5">
                    <div>
                      <label [for]="'r-games-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Best of Games</label>
                      <input [id]="'r-games-' + cat.id" type="number" min="1" max="5" class="tos-input" [(ngModel)]="cat.rules.bestOfGames" />
                    </div>
                    <div>
                      <label [for]="'r-pts-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Points to Win</label>
                      <input [id]="'r-pts-' + cat.id" type="number" min="5" max="30" class="tos-input" [(ngModel)]="cat.rules.pointsToWin" />
                    </div>
                    <div>
                      <label [for]="'r-cap-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Cap Points</label>
                      <input [id]="'r-cap-' + cat.id" type="number" min="11" max="35" class="tos-input" [(ngModel)]="cat.rules.capPoints" />
                    </div>
                    <div>
                      <label [for]="'r-seeds-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Seeded Slots</label>
                      <input [id]="'r-seeds-' + cat.id" type="number" min="0" max="32" class="tos-input" [(ngModel)]="cat.rules.seededSlots" />
                    </div>
                    <div>
                      <label [for]="'r-grace-' + cat.id" class="block text-xs font-semibold text-[#334155] mb-1">Walkover Grace (min)</label>
                      <input [id]="'r-grace-' + cat.id" type="number" min="5" max="60" class="tos-input" [(ngModel)]="cat.rules.walkoverGraceMinutes" />
                    </div>
                  </div>
                </section>
              }
            </div>
          }
        </div>
      }
    </app-admin-layout>
  `,
})
export class TournamentStaffRulesPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(TournamentApiService);
  private readonly regApi = inject(PlayerRegistrationService);
  private readonly tenant = inject(TenantService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(TosToastService);

  protected readonly detail = signal<TournamentDetailDto | null>(null);
  protected readonly orgMembers = signal<OrgMemberView[]>([]);
  protected readonly mode = signal<'staff' | 'rules'>('staff');
  protected readonly formFields = signal<DynamicFormFieldDto[]>([]);
  protected readonly rulesOverview = signal<TournamentRulesOverviewDto | null>(null);
  protected readonly impactPreview = signal<RuleImpactPreviewDto | null>(null);
  protected readonly ruleBusy = signal(false);

  protected selectedUserId = '';
  protected selectedRole = 'TOURNAMENT_DIRECTOR';
  protected changeReason = '';
  protected restrictCatA = '';
  protected restrictCatB = '';

  protected uniqueRule: UniqueIdentityRuleConfig = {
    enabled: false,
    mode: 'SIMPLE',
    scope: 'TOURNAMENT',
    attributeKeys: ['email'],
    mandatoryOnRegistration: true,
    legacyDuplicateRule: 'PLAYER_CATEGORY',
  };

  protected limitRule: CategoryLimitRuleConfig = {
    enabled: false,
    maxCategoriesPerPlayer: null,
    limitScope: 'TOURNAMENT',
    groupMaxLimits: {},
    eligibleCategoryIds: [],
    restrictedCombinations: [],
    segmentOverrides: [],
    categoryExceptions: [],
  };

  protected catExceptionDraft = {
    categoryId: '',
    label: '',
    bypassAgeCriteria: true,
    exemptFromMaxLimit: false,
  };

  protected segmentDraft = {
    label: '',
    gender: 'FEMALE' as 'ANY' | 'FEMALE' | 'MALE',
    minAge: null as number | null,
    matchVeteranCategory: false,
    maxMode: '3' as '3' | '4' | '5' | 'UNLIMITED',
  };

  protected groupLimitsForm: Record<string, number | null> = {
    SINGLES: null,
    DOUBLES: null,
    MIXED_DOUBLES: null,
    WEIGHT_RUN: null,
  };

  protected readonly availableIdentityAttributes = computed(() => {
    const ov = this.rulesOverview();
    if (ov && ov.availableAttributes.length > 0) {
      return ov.availableAttributes;
    }
    const base: { key: string; label: string }[] = [
      { key: 'email', label: 'Email Address' },
      { key: 'phone', label: 'Mobile Number' },
      { key: 'full_name', label: 'Player Name' },
      { key: 'date_of_birth', label: 'Date of Birth' },
      { key: 'organization_id', label: 'Organization ID' },
      { key: 'employee_number', label: 'Employee Number' },
      { key: 'student_id', label: 'Student ID' },
      { key: 'admission_number', label: 'Admission Number' },
      { key: 'enrollment_number', label: 'Enrollment Number' },
      { key: 'bai_id', label: 'BAI / Federation ID' },
    ];
    const seen = new Set(base.map((b) => b.key));
    for (const f of this.formFields()) {
      const k = f.fieldKey.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        base.push({ key: f.fieldKey, label: f.label });
      }
    }
    return base;
  });

  ngOnInit(): void {
    this.mode.set((this.route.snapshot.data['mode'] as 'staff' | 'rules') ?? 'staff');
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.route.snapshot.paramMap.get('id');
    if (orgId) {
      this.tenant.listMembers(orgId).subscribe((m) => {
        this.orgMembers.set(m);
        if (m.length > 0) this.selectedUserId = m[0].userId;
      });
    }
    if (orgId && id) {
      this.api.getTournament(orgId, id).subscribe((d) => {
        this.detail.set(d);
        if (d.categories.length >= 2) {
          this.restrictCatA = d.categories[0].id;
          this.restrictCatB = d.categories[1].id;
        }
      });
      this.regApi.listFormFields(orgId, id, '', true).subscribe((ff) => this.formFields.set(ff));
      this.loadRulesOverview(orgId, id);
    }
  }

  private loadRulesOverview(orgId: string, tid: string): void {
    this.regApi.getTournamentRulesOverview(orgId, tid).subscribe({
      next: (ov) => {
        this.rulesOverview.set(ov);
        const normalizedMode = ov.uniqueIdentityRule.mode === 'COMPOSITE' ? 'COMPOSITE' : 'SIMPLE';
        const attrs = ov.uniqueIdentityRule.attributeKeys.length ? [...ov.uniqueIdentityRule.attributeKeys] : ['email'];
        this.uniqueRule = {
          ...ov.uniqueIdentityRule,
          mode: normalizedMode,
          scope: ov.uniqueIdentityRule.enabled ? ov.uniqueIdentityRule.scope : 'TOURNAMENT',
          attributeKeys: normalizedMode === 'SIMPLE' && attrs.length > 1 ? [attrs[0]] : attrs,
        };
        this.limitRule = {
          ...ov.categoryLimitRule,
          groupMaxLimits: { ...(ov.categoryLimitRule.groupMaxLimits ?? {}) },
          eligibleCategoryIds: [...(ov.categoryLimitRule.eligibleCategoryIds ?? [])],
          restrictedCombinations: (ov.categoryLimitRule.restrictedCombinations ?? []).map((p) => ({ ...p })),
          perCategoryRules: (ov.categoryLimitRule.perCategoryRules ?? []).map((pr) => ({
            ...pr,
            allowedAdditionalCategoryIds: [...(pr.allowedAdditionalCategoryIds ?? [])],
            restrictedCategoryIds: [...(pr.restrictedCategoryIds ?? [])],
          })),
          segmentOverrides: (ov.categoryLimitRule.segmentOverrides ?? []).map((so) => ({ ...so })),
          categoryExceptions: (ov.categoryLimitRule.categoryExceptions ?? []).map((ce) => ({ ...ce })),
        };
        if (!this.matrixDraft.sourceCategoryId && (this.detail()?.categories?.length ?? 0) > 0) {
          this.matrixDraft.sourceCategoryId = this.detail()!.categories[0].id;
        }
        this.groupLimitsForm = {
          SINGLES: ov.categoryLimitRule.groupMaxLimits?.['SINGLES'] ?? null,
          DOUBLES: ov.categoryLimitRule.groupMaxLimits?.['DOUBLES'] ?? null,
          MIXED_DOUBLES: ov.categoryLimitRule.groupMaxLimits?.['MIXED_DOUBLES'] ?? null,
          WEIGHT_RUN: ov.categoryLimitRule.groupMaxLimits?.['WEIGHT_RUN'] ?? null,
        };
      },
      error: () => {},
    });
  }

  protected onUniqueEnabledChange(enabled: boolean): void {
    if (enabled && this.uniqueRule.mode !== 'COMPOSITE') {
      this.uniqueRule.mode = 'SIMPLE';
      if (this.uniqueRule.attributeKeys.length !== 1) {
        this.uniqueRule.attributeKeys = [this.uniqueRule.attributeKeys[0] || 'email'];
      }
      if (!this.uniqueRule.scope || this.uniqueRule.scope === 'CATEGORY') {
        this.uniqueRule.scope = 'TOURNAMENT';
      }
    }
  }

  protected onUniqueModeChange(nextMode: string): void {
    if (nextMode === 'SIMPLE' && this.uniqueRule.attributeKeys.length > 1) {
      this.uniqueRule.attributeKeys = [this.uniqueRule.attributeKeys[0]];
    } else if (nextMode === 'COMPOSITE' && this.uniqueRule.attributeKeys.length < 2) {
      const second = this.uniqueRule.attributeKeys.includes('full_name') ? 'date_of_birth' : 'full_name';
      this.uniqueRule.attributeKeys = [...new Set([...this.uniqueRule.attributeKeys, second])];
    }
  }

  protected hasIdentityAttr(key: string): boolean {
    return this.uniqueRule.attributeKeys.some((a) => a.toLowerCase() === key.toLowerCase());
  }

  protected toggleIdentityAttr(key: string): void {
    if (this.uniqueRule.mode !== 'COMPOSITE') {
      this.uniqueRule.mode = 'SIMPLE';
      this.uniqueRule.attributeKeys = [key];
      return;
    }
    this.uniqueRule.attributeKeys = this.hasIdentityAttr(key)
      ? this.uniqueRule.attributeKeys.filter((a) => a.toLowerCase() !== key.toLowerCase())
      : [...this.uniqueRule.attributeKeys, key];
  }

  protected uniqueRulePreview(): string {
    if (!this.uniqueRule.enabled || this.uniqueRule.attributeKeys.length === 0) return 'Disabled (standard policy)';
    return `${this.uniqueRule.mode} key on [${this.uniqueRule.attributeKeys.join(' + ')}] scoped per ${this.uniqueRule.scope}`;
  }

  protected isEligibleCategorySelected(catId: string): boolean {
    return this.limitRule.eligibleCategoryIds.includes(catId);
  }

  protected toggleEligibleCategory(catId: string): void {
    this.limitRule.eligibleCategoryIds = this.isEligibleCategorySelected(catId)
      ? this.limitRule.eligibleCategoryIds.filter((id) => id !== catId)
      : [...this.limitRule.eligibleCategoryIds, catId];
  }

  protected addRestrictedPair(): void {
    if (!this.restrictCatA || !this.restrictCatB || this.restrictCatA === this.restrictCatB) {
      this.toast.show({ title: 'Choose two distinct categories to restrict.', tone: 'warning' });
      return;
    }
    const exists = this.limitRule.restrictedCombinations.some(
      (p) =>
        (p.categoryIdA === this.restrictCatA && p.categoryIdB === this.restrictCatB) ||
        (p.categoryIdA === this.restrictCatB && p.categoryIdB === this.restrictCatA),
    );
    if (!exists) {
      this.limitRule.restrictedCombinations = [
        ...this.limitRule.restrictedCombinations,
        { categoryIdA: this.restrictCatA, categoryIdB: this.restrictCatB, reason: 'Mutually exclusive category pair' },
      ];
    }
  }

  protected removeRestrictedPair(index: number): void {
    this.limitRule.restrictedCombinations = this.limitRule.restrictedCombinations.filter((_, i) => i !== index);
  }

  protected matrixDraft = {
    sourceCategoryId: '',
    allowedAdditionalCategoryIds: [] as string[],
    restrictedCategoryIds: [] as string[],
    maxAdditionalCategories: null as number | null,
    allowUnlimited: false,
  };

  protected toggleMatrixCat(kind: 'allowed' | 'restricted', catId: string): void {
    if (kind === 'allowed') {
      const has = this.matrixDraft.allowedAdditionalCategoryIds.includes(catId);
      this.matrixDraft.allowedAdditionalCategoryIds = has
        ? this.matrixDraft.allowedAdditionalCategoryIds.filter((id) => id !== catId)
        : [...this.matrixDraft.allowedAdditionalCategoryIds, catId];
      if (!has) {
        this.matrixDraft.restrictedCategoryIds = this.matrixDraft.restrictedCategoryIds.filter((id) => id !== catId);
      }
    } else {
      const has = this.matrixDraft.restrictedCategoryIds.includes(catId);
      this.matrixDraft.restrictedCategoryIds = has
        ? this.matrixDraft.restrictedCategoryIds.filter((id) => id !== catId)
        : [...this.matrixDraft.restrictedCategoryIds, catId];
      if (!has) {
        this.matrixDraft.allowedAdditionalCategoryIds = this.matrixDraft.allowedAdditionalCategoryIds.filter((id) => id !== catId);
      }
    }
  }

  protected saveMatrixRule(): void {
    if (!this.matrixDraft.sourceCategoryId) return;
    const rule = {
      sourceCategoryId: this.matrixDraft.sourceCategoryId,
      allowedAdditionalCategoryIds: this.matrixDraft.allowUnlimited ? [] : [...this.matrixDraft.allowedAdditionalCategoryIds],
      restrictedCategoryIds: this.matrixDraft.allowUnlimited ? [] : [...this.matrixDraft.restrictedCategoryIds],
      maxAdditionalCategories: this.matrixDraft.allowUnlimited ? null : (this.matrixDraft.maxAdditionalCategories ? Number(this.matrixDraft.maxAdditionalCategories) : null),
      allowUnlimited: this.matrixDraft.allowUnlimited,
    };
    const existing = (this.limitRule.perCategoryRules ?? []).filter((r) => r.sourceCategoryId !== rule.sourceCategoryId);
    this.limitRule.perCategoryRules = [...existing, rule];
    this.limitRule.enabled = true;
    this.toast.show({ title: `Saved per-category rule for ${this.categoryName(rule.sourceCategoryId)}.`, tone: 'success' });
  }

  protected removeMatrixRule(idx: number): void {
    this.limitRule.perCategoryRules = (this.limitRule.perCategoryRules ?? []).filter((_, i) => i !== idx);
  }

  protected addPresetSegment(preset: 'FEMALE' | 'VETERANS'): void {
    const cur = this.limitRule.segmentOverrides ?? [];
    const next: ParticipationOverrideRuleConfig =
      preset === 'FEMALE'
        ? {
            id: 'ov_female_' + Date.now(),
            label: 'Female Players Bonus Slot',
            gender: 'FEMALE',
            minAge: null,
            maxAge: null,
            matchVeteranCategory: false,
            customFieldKey: null,
            customFieldValue: null,
            maxCategoriesPerPlayer: 3,
            allowUnlimited: false,
            allowedCategoryIds: [],
          }
        : {
            id: 'ov_vet_' + Date.now(),
            label: 'Veterans (Age > 45) Extended Entry',
            gender: 'ANY',
            minAge: 46,
            maxAge: null,
            matchVeteranCategory: true,
            customFieldKey: null,
            customFieldValue: null,
            maxCategoriesPerPlayer: 3,
            allowUnlimited: false,
            allowedCategoryIds: [],
          };
    this.limitRule.segmentOverrides = [...cur, next];
    this.limitRule.enabled = true;
  }

  protected addSegmentRule(): void {
    const unlimited = this.segmentDraft.maxMode === 'UNLIMITED';
    const next: ParticipationOverrideRuleConfig = {
      id: 'ov_' + Date.now(),
      label: this.segmentDraft.label.trim() || `${this.segmentDraft.gender} Exception`,
      gender: this.segmentDraft.gender,
      minAge: this.segmentDraft.minAge ? Number(this.segmentDraft.minAge) : null,
      maxAge: null,
      matchVeteranCategory: this.segmentDraft.matchVeteranCategory,
      customFieldKey: null,
      customFieldValue: null,
      maxCategoriesPerPlayer: unlimited ? null : Number(this.segmentDraft.maxMode),
      allowUnlimited: unlimited,
      allowedCategoryIds: [],
    };
    this.limitRule.segmentOverrides = [...(this.limitRule.segmentOverrides ?? []), next];
    this.limitRule.enabled = true;
    this.segmentDraft.label = '';
  }

  protected removeSegmentRule(idx: number): void {
    this.limitRule.segmentOverrides = (this.limitRule.segmentOverrides ?? []).filter((_, i) => i !== idx);
  }

  protected addMixedOpenExceptionPreset(): void {
    const xdCat = this.detail()?.categories.find(
      (c) =>
        c.matchFormat === 'DOUBLES' &&
        (c.discipline === 'XD' ||
          (c.name.toLowerCase().includes('mixed') && c.discipline !== 'WRXD' && !c.ageGroup.includes('WEIGHT') && !c.ageGroup.includes('45'))),
    );
    if (!xdCat) {
      this.toast.show({ title: 'No Mixed Doubles (Open) category found in this tournament.', tone: 'info' });
      return;
    }
    const cur = this.limitRule.categoryExceptions ?? [];
    if (cur.some((e) => e.categoryId === xdCat.id)) {
      this.toast.show({ title: `${xdCat.name} exception already added.`, tone: 'info' });
      return;
    }
    this.limitRule.categoryExceptions = [
      ...cur,
      {
        id: 'ce_xd_' + Date.now(),
        categoryId: xdCat.id,
        label: 'Mixed Doubles Open (Any Age · 1 Male + 1 Female)',
        bypassAgeCriteria: true,
        exemptFromMaxLimit: false,
      },
    ];
    this.limitRule.enabled = true;
  }

  protected addCategoryException(): void {
    if (!this.catExceptionDraft.categoryId) {
      this.toast.show({ title: 'Select a category first.', tone: 'warning' });
      return;
    }
    const cur = this.limitRule.categoryExceptions ?? [];
    const idx = cur.findIndex((e) => e.categoryId === this.catExceptionDraft.categoryId);
    const next: CategoryExceptionRuleConfig = {
      id: idx >= 0 ? cur[idx].id : 'ce_' + Date.now(),
      categoryId: this.catExceptionDraft.categoryId,
      label: this.catExceptionDraft.label.trim() || `${this.categoryName(this.catExceptionDraft.categoryId)} Open Exception`,
      bypassAgeCriteria: this.catExceptionDraft.bypassAgeCriteria,
      exemptFromMaxLimit: this.catExceptionDraft.exemptFromMaxLimit,
    };
    this.limitRule.categoryExceptions = idx >= 0 ? cur.map((e, i) => (i === idx ? next : e)) : [...cur, next];
    this.limitRule.enabled = true;
    this.catExceptionDraft.label = '';
  }

  protected removeCategoryException(idx: number): void {
    this.limitRule.categoryExceptions = (this.limitRule.categoryExceptions ?? []).filter((_, i) => i !== idx);
  }

  protected joinCatNames(ids: string[]): string {
    return ids.map((id) => this.categoryName(id)).join(', ');
  }

  protected categoryName(catId: string): string {
    return this.detail()?.categories.find((c) => c.id === catId)?.name ?? catId;
  }

  private buildNormalizedUniqueRule(): UniqueIdentityRuleConfig {
    return {
      ...this.uniqueRule,
      mode: this.uniqueRule.enabled ? (this.uniqueRule.mode === 'COMPOSITE' ? 'COMPOSITE' : 'SIMPLE') : 'LEGACY',
    };
  }

  private buildNormalizedLimitRule(): CategoryLimitRuleConfig {
    const cleanedGroups: Record<string, number> = {};
    for (const [k, v] of Object.entries(this.groupLimitsForm)) {
      if (v !== null && v !== undefined && Number(v) >= 0) cleanedGroups[k] = Number(v);
    }
    return {
      ...this.limitRule,
      maxCategoriesPerPlayer: this.limitRule.maxCategoriesPerPlayer ? Number(this.limitRule.maxCategoriesPerPlayer) : null,
      groupMaxLimits: this.limitRule.limitScope === 'CATEGORY_GROUP' ? cleanedGroups : {},
      perCategoryRules: this.limitRule.perCategoryRules ?? [],
      segmentOverrides: this.limitRule.segmentOverrides ?? [],
      categoryExceptions: this.limitRule.categoryExceptions ?? [],
    };
  }

  protected runPreviewImpact(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.detail()?.id;
    if (!orgId || !tid) return;
    if (this.uniqueRule.enabled && this.uniqueRule.mode === 'COMPOSITE' && this.uniqueRule.attributeKeys.length < 2) {
      this.toast.show({ title: 'Composite rule requires at least 2 attributes.', tone: 'warning' });
      return;
    }
    this.ruleBusy.set(true);
    this.regApi
      .previewTournamentRulesImpact(orgId, tid, {
        uniqueIdentityRule: this.buildNormalizedUniqueRule(),
        categoryLimitRule: this.buildNormalizedLimitRule(),
        confirmApply: false,
        resolutionPolicy: 'STRICT_VALIDATED',
      })
      .subscribe({
        next: (imp) => {
          this.impactPreview.set(imp);
          this.ruleBusy.set(false);
        },
        error: (err) => {
          this.ruleBusy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Impact check failed.', tone: 'error' });
        },
      });
  }

  protected attemptSaveRules(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.detail()?.id;
    if (!orgId || !tid) return;
    if (this.uniqueRule.enabled && this.uniqueRule.mode === 'COMPOSITE' && this.uniqueRule.attributeKeys.length < 2) {
      this.toast.show({ title: 'Composite rule requires at least 2 attributes.', tone: 'warning' });
      return;
    }
    this.ruleBusy.set(true);
    this.regApi
      .previewTournamentRulesImpact(orgId, tid, {
        uniqueIdentityRule: this.buildNormalizedUniqueRule(),
        categoryLimitRule: this.buildNormalizedLimitRule(),
        confirmApply: false,
        resolutionPolicy: 'STRICT_VALIDATED',
      })
      .subscribe({
        next: (imp) => {
          this.impactPreview.set(imp);
          if (imp.hasConflicts) {
            this.ruleBusy.set(false);
            this.toast.show({
              title: 'Existing registrations conflict with proposed rules. Choose a safe resolution mode below.',
              tone: 'warning',
            });
            return;
          }
          this.confirmAndApplyRules('STRICT_VALIDATED');
        },
        error: (err) => {
          this.ruleBusy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Failed to validate rules.', tone: 'error' });
        },
      });
  }

  protected confirmAndApplyRules(resolutionPolicy: 'FUTURE_ONLY' | 'STRICT_VALIDATED'): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.detail()?.id;
    if (!orgId || !tid) return;
    this.ruleBusy.set(true);
    this.regApi
      .updateTournamentRules(orgId, tid, {
        uniqueIdentityRule: this.buildNormalizedUniqueRule(),
        categoryLimitRule: this.buildNormalizedLimitRule(),
        resolutionPolicy,
        confirmApply: true,
        reason: this.changeReason.trim() || 'Updated via Tournament Rules Editor',
      })
      .subscribe({
        next: (ov) => {
          this.ruleBusy.set(false);
          this.impactPreview.set(null);
          this.rulesOverview.set(ov);
          this.toast.show({ title: 'Tournament registration rules saved safely.', tone: 'success' });
        },
        error: (err) => {
          this.ruleBusy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Could not save registration rules.', tone: 'error' });
        },
      });
  }

  protected resetDomain(domain: 'UNIQUE_IDENTITY' | 'CATEGORY_LIMIT' | 'ALL'): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.detail()?.id;
    if (!orgId || !tid) return;
    this.ruleBusy.set(true);
    this.regApi
      .resetTournamentRules(orgId, tid, domain, true, this.changeReason.trim() || 'Deactivated by organizer')
      .subscribe({
        next: (ov) => {
          this.ruleBusy.set(false);
          this.impactPreview.set(null);
          this.rulesOverview.set(ov);
          this.loadRulesOverview(orgId, tid);
          this.toast.show({ title: 'Registration rules reset to defaults.', tone: 'success' });
        },
        error: (err) => {
          this.ruleBusy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Failed to reset rules.', tone: 'error' });
        },
      });
  }

  protected assignStaff(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id || !this.selectedUserId) return;
    this.api.assignStaff(orgId, id, this.selectedUserId, this.selectedRole).subscribe({
      next: () => {
        this.toast.show({ title: 'Staff assigned.', tone: 'success' });
        this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
      },
    });
  }

  protected removeStaff(staffId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id) return;
    this.api.removeStaff(orgId, id, staffId).subscribe({
      next: () => {
        this.toast.show({ title: 'Staff removed.', tone: 'success' });
        this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
      },
    });
  }

  protected saveRules(cat: CategoryDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.detail()?.id;
    if (!orgId || !id) return;
    this.api.updateCategoryRules(orgId, id, cat.id, cat.rules).subscribe({
      next: () => this.toast.show({ title: `Rules saved for ${cat.name}.`, tone: 'success' }),
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to save rules.', tone: 'error' }),
    });
  }
}
