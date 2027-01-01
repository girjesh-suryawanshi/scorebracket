import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { OrgMemberView, TenantService } from '../../core/auth/tenant.service';
import {
  CategoryExceptionRuleConfig,
  CategoryLimitRuleConfig,
  DynamicFormFieldDto,
  ParticipationOverrideRuleConfig,
  PlayerRegistrationService,
  TemplateSuggestionDto,
  UniqueIdentityRuleConfig,
} from '../../core/players/player-registration.service';
import {
  CategoryDto,
  SportRuleSetDto,
  TournamentApiService,
  TournamentDetailDto,
} from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { CustomFieldsEditorComponent } from '../../shared/ui/custom-fields-editor.component';
import { MaDragDropFormStudioComponent } from '../../shared/ui/ma-drag-drop-form-studio.component';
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
    MaDragDropFormStudioComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Guided Tournament Setup"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-xs text-[#64748B]">Tournaments &gt; Guided Tournament Creation Wizard</p>
            <h1 class="text-2xl font-bold text-[#06182F]">Create Tournament</h1>
            <p class="text-sm text-[#64748B]">
              Follow 8 guided steps. ScoreBracket recommends registration forms, categories, and draw settings automatically.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            @if (autoSaveStatus()) {
              <span class="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                ✓ {{ autoSaveStatus() }}
              </span>
            }
            @if (tournamentId()) {
              <a [routerLink]="['/app/tournaments', tournamentId(), 'overview']" class="tos-btn-secondary">
                Overview
              </a>
            }
            <button type="button" class="tos-btn-secondary cursor-pointer" [disabled]="saving()" (click)="saveCurrentStep(false)">
              {{ saving() ? 'Saving...' : 'Save as Draft' }}
            </button>
          </div>
        </div>

        @if (restoredLocalDraft()) {
          <div class="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span class="font-semibold text-[#0F172A]">
              Restored your unsaved local draft progress automatically so nothing was lost.
            </span>
            <button type="button" class="font-bold text-[#0755FF] hover:underline cursor-pointer" (click)="clearLocalDraftCache()">
              Discard Local Draft
            </button>
          </div>
        }

        <div class="tos-card px-5 py-3">
          <div class="flex items-center justify-between text-[11px] text-[#64748B] mb-2">
            <span>Step {{ stepIndex() + 1 }} of 8 · {{ remainingStepsCount() }} remaining</span>
            <span>{{ completedStepCount() }} / 8 completed</span>
          </div>
          <app-tos-stepper
            [steps]="wizardSteps()"
            [currentIndex]="stepIndex()"
            [allowStepClick]="true"
            (stepChange)="goToStep($event)"
          />
        </div>

        <div class="grid gap-5 lg:grid-cols-12 items-start">
          <section class="min-w-0 lg:col-span-8 tos-card p-6 space-y-6">
            @switch (stepIndex()) {
              @case (0) {
                <div class="space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 class="text-lg font-bold text-[#0F172A]">Step 1: Basic Tournament Information</h2>
                      <p class="text-xs text-[#64748B]">Give your event a clear name players will recognize on registration links and QR passes.</p>
                    </div>
                    <button
                      type="button"
                      class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer"
                      (click)="showAdvancedBasic.set(!showAdvancedBasic())"
                    >
                      {{ showAdvancedBasic() ? 'Hide Advanced Options' : 'Show Advanced Options' }}
                    </button>
                  </div>

                  <div class="rounded-xl bg-[#EFF6FF] border border-blue-200 p-3.5 text-xs text-[#1E3A8A]">
                    <strong>Tip:</strong> Only <strong>Tournament Name</strong> is required here. Slug and banner image can be added now or later.
                  </div>

                  <!-- Club / Organization / Unit / Region Dropdown Options Builder -->
                  <div class="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50 p-4 space-y-3">
                    <div class="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p class="text-xs font-bold text-[#0F172A]">
                          Club / Organization / Unit / Region Dropdown ({{ form.clubOptions.length }} options)
                        </p>
                        <p class="text-[11px] text-[#475569]">
                          Create the dropdown choices players select when registering instead of typing free text.
                        </p>
                      </div>
                      @if (form.clubOptions.length > 0) {
                        <span class="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                          DROPDOWN ACTIVE
                        </span>
                      } @else {
                        <span class="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                          FREE TEXT (DEFAULT)
                        </span>
                      }
                    </div>

                    <div class="rounded-lg border border-indigo-200/80 bg-indigo-50/80 px-3 py-2 text-[11px] text-[#1E3A8A] leading-relaxed">
                      <strong>Draw &amp; Fixture Tip:</strong> Standardizing clubs, states, regions, cities, plants, or zones in this dropdown helps the
                      <strong>Draw &amp; Fixture Engine</strong> automatically separate players from the same club, state, region, or city so they do not meet in early rounds.
                    </div>

                    <div class="flex flex-wrap gap-2">
                      <input
                        id="w-club-opt-input"
                        type="text"
                        [(ngModel)]="newClubOptionText"
                        (keyup.enter)="addClubOptionsFromInput()"
                        class="tos-input bg-white flex-1 min-w-[220px]"
                        placeholder="Add values (comma-separated, e.g. Indore Region, Bhopal Region, Ujjain, North Zone)"
                      />
                      <button
                        type="button"
                        class="tos-btn-primary !min-h-[36px] px-3.5 text-xs cursor-pointer"
                        (click)="addClubOptionsFromInput()"
                      >
                        + Add Dropdown Option(s)
                      </button>
                    </div>

                    @if (form.clubOptions.length > 0) {
                      <div class="flex flex-wrap gap-1.5">
                        @for (opt of form.clubOptions; track opt; let idx = $index) {
                          <span class="inline-flex items-center gap-1.5 rounded-full bg-white border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-[#0F172A] shadow-xs">
                            <span>{{ opt }}</span>
                            <button type="button" class="text-[10px] text-[#475569] hover:text-[#2563EB] cursor-pointer" [disabled]="idx === 0" (click)="moveClubOption(idx, -1)" title="Move Left">←</button>
                            <button type="button" class="text-[10px] text-[#475569] hover:text-[#2563EB] cursor-pointer" [disabled]="idx === form.clubOptions.length - 1" (click)="moveClubOption(idx, 1)" title="Move Right">→</button>
                            <button type="button" class="text-[11px] font-bold text-[#DC2626] hover:text-red-800 cursor-pointer" (click)="removeClubOption(idx)" title="Remove">✕</button>
                          </span>
                        }
                      </div>
                    }
                  </div>

                  <div class="grid gap-4 sm:grid-cols-2">
                    <div class="sm:col-span-2">
                      <label for="w-name" class="block text-xs font-semibold text-[#334155] mb-1">
                        Tournament Name *
                        <span class="font-normal text-[#64748B]">(e.g., Infosys Corporate Shuttle Cup 2026)</span>
                      </label>
                      <input
                        id="w-name"
                        type="text"
                        class="tos-input"
                        [(ngModel)]="form.name"
                        (ngModelChange)="onDraftFieldChange()"
                        placeholder="Pune District Badminton Championship 2026"
                      />
                    </div>
                    <div class="sm:col-span-2">
                      <label for="w-desc" class="block text-xs font-semibold text-[#334155] mb-1">
                        Short Description
                        <span class="font-normal text-[#64748B]">(Shown on public registration &amp; tournament portal)</span>
                      </label>
                      <textarea
                        id="w-desc"
                        rows="3"
                        class="tos-input"
                        [(ngModel)]="form.description"
                        (ngModelChange)="onDraftFieldChange()"
                        placeholder="Annual badminton tournament across singles and doubles categories."
                      ></textarea>
                    </div>

                    @if (showAdvancedBasic()) {
                      <div class="sm:col-span-2">
                        <label for="w-slug" class="block text-xs font-semibold text-[#334155] mb-1">Public URL Slug (auto-generated if blank)</label>
                        <input
                          id="w-slug"
                          type="text"
                          class="tos-input font-mono"
                          [(ngModel)]="form.slug"
                          (ngModelChange)="onDraftFieldChange()"
                          placeholder="pune-district-badminton-2026"
                        />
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
                    }
                  </div>
                </div>
              }

              @case (1) {
                <div class="space-y-4">
                  <div>
                    <h2 class="text-lg font-bold text-[#0F172A]">Step 2: Competition Level &amp; Tournament Type</h2>
                    <p class="text-xs text-[#64748B]">
                      ScoreBracket uses these two choices to automatically design your player registration form and recommend draw rules.
                    </p>
                  </div>

                  <!-- Club / Organization / Unit / Region Dropdown Options Builder -->
                  <div class="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50 p-4 space-y-3">
                    <div class="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p class="text-xs font-bold text-[#0F172A]">
                          Club / Organization / Unit / Region Dropdown ({{ form.clubOptions.length }} options)
                        </p>
                        <p class="text-[11px] text-[#475569]">
                          Create the dropdown choices players select when registering instead of typing free text.
                        </p>
                      </div>
                      @if (form.clubOptions.length > 0) {
                        <span class="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                          DROPDOWN ACTIVE
                        </span>
                      } @else {
                        <span class="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                          FREE TEXT (DEFAULT)
                        </span>
                      }
                    </div>

                    <div class="rounded-lg border border-indigo-200/80 bg-indigo-50/80 px-3 py-2 text-[11px] text-[#1E3A8A] leading-relaxed">
                      <strong>Draw &amp; Fixture Tip:</strong> Standardizing clubs, states, regions, cities, plants, or zones in this dropdown helps the
                      <strong>Draw &amp; Fixture Engine</strong> automatically separate players from the same club, state, region, or city so they do not meet in early rounds.
                    </div>

                    <div class="flex flex-wrap gap-2">
                      <input
                        id="w-club-opt-input"
                        type="text"
                        [(ngModel)]="newClubOptionText"
                        (keyup.enter)="addClubOptionsFromInput()"
                        class="tos-input bg-white flex-1 min-w-[220px]"
                        placeholder="Add values (comma-separated, e.g. Indore Region, Bhopal Region, Ujjain, North Zone)"
                      />
                      <button
                        type="button"
                        class="tos-btn-primary !min-h-[36px] px-3.5 text-xs cursor-pointer"
                        (click)="addClubOptionsFromInput()"
                      >
                        + Add Dropdown Option(s)
                      </button>
                    </div>

                    @if (form.clubOptions.length > 0) {
                      <div class="flex flex-wrap gap-1.5">
                        @for (opt of form.clubOptions; track opt; let idx = $index) {
                          <span class="inline-flex items-center gap-1.5 rounded-full bg-white border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-[#0F172A] shadow-xs">
                            <span>{{ opt }}</span>
                            <button type="button" class="text-[10px] text-[#475569] hover:text-[#2563EB] cursor-pointer" [disabled]="idx === 0" (click)="moveClubOption(idx, -1)" title="Move Left">←</button>
                            <button type="button" class="text-[10px] text-[#475569] hover:text-[#2563EB] cursor-pointer" [disabled]="idx === form.clubOptions.length - 1" (click)="moveClubOption(idx, 1)" title="Move Right">→</button>
                            <button type="button" class="text-[11px] font-bold text-[#DC2626] hover:text-red-800 cursor-pointer" (click)="removeClubOption(idx)" title="Remove">✕</button>
                          </span>
                        }
                      </div>
                    }
                  </div>

                  <div class="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label for="w-level" class="block text-xs font-semibold text-[#334155] mb-1">Competition Level *</label>
                      <select
                        id="w-level"
                        class="tos-input"
                        [(ngModel)]="form.level"
                        (ngModelChange)="onLevelOrTypeChanged()"
                      >
                        <option value="CORPORATE">Corporate / Organization</option>
                        <option value="SCHOOL">School</option>
                        <option value="COLLEGE">College / University</option>
                        <option value="UNIVERSITY">University</option>
                        <option value="CLUB">Club</option>
                        <option value="DISTRICT">District</option>
                        <option value="STATE">State</option>
                        <option value="NATIONAL">National</option>
                      </select>
                      <p class="text-[11px] text-[#64748B] mt-1">
                        Determines participant ID fields (Employee ID, Admission No., Enrollment No., or City/Club).
                      </p>
                    </div>

                    <div>
                      <label for="w-type" class="block text-xs font-semibold text-[#334155] mb-1">Tournament Type *</label>
                      <select
                        id="w-type"
                        class="tos-input"
                        [(ngModel)]="form.tournamentType"
                        (ngModelChange)="onLevelOrTypeChanged()"
                      >
                        <option value="OPEN">Open Tournament</option>
                        <option value="INTERNAL_EVENT">Employee / Internal Event</option>
                        <option value="INTER_SCHOOL">Inter-School / Internal School Event</option>
                        <option value="INTER_COLLEGE">Inter-College / Internal College Event</option>
                        <option value="INTER_CLUB">Inter-Club League</option>
                        <option value="INVITATIONAL">Invitational</option>
                      </select>
                      <p class="text-[11px] text-[#64748B] mt-1">
                        Controls duplicate rules, default draw separation, and registration field defaults.
                      </p>
                    </div>
                  </div>

                  <div class="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="text-xs font-bold text-emerald-900">
                        ✨ Intelligent Registration Form Preview ({{ levelTemplateSummary().title }})
                      </p>
                      <app-tos-status-badge label="AUTO-CONFIGURED" tone="success" />
                    </div>
                    <p class="text-xs text-emerald-800">{{ levelTemplateSummary().description }}</p>
                    <div class="flex flex-wrap gap-1.5 pt-1">
                      @for (f of levelTemplateSummary().fieldLabels; track f) {
                        <span class="rounded-md bg-white border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-[#0F172A]">
                          {{ f }}
                        </span>
                      }
                    </div>
                  </div>

                  @if (pendingTemplateChangePrompt()) {
                    <div class="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 space-y-3">
                      <p class="text-xs font-bold text-amber-900">
                        You already have {{ existingFormFields().length }} custom registration field(s) configured.
                      </p>
                      <p class="text-xs text-amber-800">
                        When changing Competition Level or Tournament Type, how should ScoreBracket update your registration form?
                      </p>
                      <div class="flex flex-wrap gap-2">
                        <button type="button" class="tos-btn-primary text-xs px-3 py-1.5 cursor-pointer" (click)="applySuggestedForm('MERGE')">
                          Merge Suggested Fields (Keep Customizations)
                        </button>
                        <button type="button" class="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 cursor-pointer" (click)="applySuggestedForm('REPLACE')">
                          Replace with New Template
                        </button>
                        <button type="button" class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer" (click)="pendingTemplateChangePrompt.set(false)">
                          Keep Existing Form Unchanged
                        </button>
                      </div>
                    </div>
                  }
                </div>
              }

              @case (2) {
                <div class="space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 class="text-lg font-bold text-[#0F172A]">Step 3: Sports &amp; Competition Categories</h2>
                      <p class="text-xs text-[#64748B]">Badminton is active. Add at least 1 category (or use 1-Click Starter Categories).</p>
                    </div>
                    <div class="flex items-center gap-2">
                      <button type="button" class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer" (click)="addRecommendedStarterCategories()">
                        ✨ Add Starter Categories
                      </button>
                      <app-tos-status-badge [label]="categories().length + ' Categories'" [tone]="categories().length > 0 ? 'success' : 'warning'" />
                    </div>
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
                          <option value="WR">WR · Veterans Singles (Age &gt; 45)</option>
                          <option value="WRD">WRD · Veterans Doubles (Age &gt; 45)</option>
                          <option value="WRXD">WRXD · Veterans Mixed Doubles (Age &gt; 45)</option>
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
                        <button type="button" class="tos-btn-primary self-end cursor-pointer" (click)="addQuickCategory()">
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
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 class="text-lg font-bold text-[#0F172A]">Step 4: Tournament Rules &amp; Eligibility</h2>
                      <p class="text-xs text-[#64748B]">Choose a standard badminton scoring preset. Advanced custom tournament attributes are optional.</p>
                    </div>
                    <button
                      type="button"
                      class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer"
                      (click)="showAdvancedRules.set(!showAdvancedRules())"
                    >
                      {{ showAdvancedRules() ? 'Hide Advanced Configuration' : 'Show Advanced Configuration' }}
                    </button>
                  </div>

                  <div class="space-y-3">
                    @for (rs of ruleSets(); track rs.id) {
                      <label class="flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors"
                        [class]="form.ruleSetId === rs.id ? 'border-[#0755FF] bg-[#EFF6FF]/60' : 'border-[#E2E8F0]'">
                        <input type="radio" name="ruleSet" [value]="rs.id" [(ngModel)]="form.ruleSetId" (ngModelChange)="onDraftFieldChange()" class="mt-1" />
                        <div>
                          <p class="text-sm font-bold text-[#0F172A]">{{ rs.name }}</p>
                          <p class="text-xs font-mono text-[#64748B]">{{ rs.code }} · v{{ rs.version }}</p>
                        </div>
                      </label>
                    }
                  </div>

                  @if (showAdvancedRules()) {
                    <div class="pt-2">
                      <app-custom-fields-editor
                        title="Custom Tournament Configuration Fields (Optional Advanced)"
                        idPrefix="wiz_tcf"
                        [jsonValue]="form.customFieldsJson"
                        (jsonValueChange)="form.customFieldsJson = $event; onDraftFieldChange()"
                      />
                    </div>
                  }
                </div>
              }

              @case (4) {
                <div class="space-y-4">
                  <div>
                    <h2 class="text-lg font-bold text-[#0F172A]">Step 5: Player Registration Configuration</h2>
                    <p class="text-xs text-[#64748B]">
                      Drag &amp; drop fields from the ready-made library to design your registration form for <strong>{{ form.level }}</strong> / <strong>{{ form.tournamentType }}</strong>, set mandatory &amp; validation rules, and configure capacity policies.
                    </p>
                  </div>

                  @if (tournamentId(); as tid) {
                    <app-ma-drag-drop-form-studio
                      [orgId]="auth.activeOrganization()?.id ?? ''"
                      [tournamentId]="tid"
                      [level]="form.level"
                      [tournamentType]="form.tournamentType"
                      [fields]="existingFormFields()"
                      (fieldsChange)="existingFormFields.set($event)"
                    />
                  } @else if (suggestedTemplate(); as st) {
                    <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3">
                      <p class="text-xs font-bold text-[#0F172A]">Suggested Registration Fields Preview ({{ st.suggestedFields.length }} fields)</p>
                      <div class="grid gap-2 sm:grid-cols-2">
                        @for (sf of st.suggestedFields; track sf.fieldKey) {
                          <div class="rounded-lg bg-white border border-dashed border-[#CBD5E1] px-3 py-2 flex items-center justify-between text-xs">
                            <span class="font-semibold text-[#0F172A]">{{ sf.label }}</span>
                            <span class="text-[10px] font-mono text-[#0755FF]">{{ sf.fieldType }}{{ sf.required ? ' · REQ' : '' }}</span>
                          </div>
                        }
                      </div>
                    </div>
                  }

                  <!-- Club / Organization / Unit / Region Dropdown Options Builder -->
                  <div class="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50 p-4 space-y-3">
                    <div class="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p class="text-xs font-bold text-[#0F172A]">
                          Club / Organization / Unit / Region Dropdown ({{ form.clubOptions.length }} options)
                        </p>
                        <p class="text-[11px] text-[#475569]">
                          Create the dropdown choices players select when registering instead of typing free text.
                        </p>
                      </div>
                      @if (form.clubOptions.length > 0) {
                        <span class="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                          DROPDOWN ACTIVE
                        </span>
                      } @else {
                        <span class="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                          FREE TEXT (DEFAULT)
                        </span>
                      }
                    </div>

                    <div class="rounded-lg border border-indigo-200/80 bg-indigo-50/80 px-3 py-2 text-[11px] text-[#1E3A8A] leading-relaxed">
                      <strong>Draw &amp; Fixture Tip:</strong> Standardizing clubs, states, regions, cities, plants, or zones in this dropdown helps the
                      <strong>Draw &amp; Fixture Engine</strong> automatically separate players from the same club, state, region, or city so they do not meet in early rounds.
                    </div>

                    <div class="flex flex-wrap gap-2">
                      <input
                        id="w-club-opt-input"
                        type="text"
                        [(ngModel)]="newClubOptionText"
                        (keyup.enter)="addClubOptionsFromInput()"
                        class="tos-input bg-white flex-1 min-w-[220px]"
                        placeholder="Add values (comma-separated, e.g. Indore Region, Bhopal Region, Ujjain, North Zone)"
                      />
                      <button
                        type="button"
                        class="tos-btn-primary !min-h-[36px] px-3.5 text-xs cursor-pointer"
                        (click)="addClubOptionsFromInput()"
                      >
                        + Add Dropdown Option(s)
                      </button>
                    </div>

                    @if (form.clubOptions.length > 0) {
                      <div class="flex flex-wrap gap-1.5">
                        @for (opt of form.clubOptions; track opt; let idx = $index) {
                          <span class="inline-flex items-center gap-1.5 rounded-full bg-white border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-[#0F172A] shadow-xs">
                            <span>{{ opt }}</span>
                            <button type="button" class="text-[10px] text-[#475569] hover:text-[#2563EB] cursor-pointer" [disabled]="idx === 0" (click)="moveClubOption(idx, -1)" title="Move Left">←</button>
                            <button type="button" class="text-[10px] text-[#475569] hover:text-[#2563EB] cursor-pointer" [disabled]="idx === form.clubOptions.length - 1" (click)="moveClubOption(idx, 1)" title="Move Right">→</button>
                            <button type="button" class="text-[11px] font-bold text-[#DC2626] hover:text-red-800 cursor-pointer" (click)="removeClubOption(idx)" title="Remove">✕</button>
                          </span>
                        }
                      </div>
                    }
                  </div>

                  <div class="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label for="w-maxp" class="block text-xs font-semibold text-[#334155] mb-1">Overall Max Players (optional)</label>
                      <input id="w-maxp" type="number" min="2" class="tos-input" [(ngModel)]="form.maxPlayers" (ngModelChange)="onDraftFieldChange()" placeholder="256" />
                    </div>
                    <div>
                      <label for="w-duprule" class="block text-xs font-semibold text-[#334155] mb-1">Duplicate Submission Policy</label>
                      <select id="w-duprule" class="tos-input" [(ngModel)]="form.duplicateRule" (ngModelChange)="onDraftFieldChange()">
                        <option value="PLAYER_CATEGORY">1 Entry per Player per Category (Default)</option>
                        <option value="EMAIL_CATEGORY">1 Entry per Email per Category</option>
                        <option value="EMAIL_TOURNAMENT">1 Entry per Email per Tournament</option>
                        <option value="ALLOW_MULTIPLE">Allow Multiple Entries</option>
                      </select>
                    </div>
                    <div class="sm:col-span-2 flex flex-col gap-2 pt-1">
                      <label class="inline-flex items-center gap-2 text-sm text-[#334155]">
                        <input type="checkbox" [(ngModel)]="form.allowWaitlist" (ngModelChange)="onDraftFieldChange()" />
                        <span>Enable FIFO waitlist when a category fills up</span>
                      </label>
                      <label class="inline-flex items-center gap-2 text-sm text-[#334155]">
                        <input type="checkbox" [(ngModel)]="form.publicTournament" (ngModelChange)="onDraftFieldChange()" />
                        <span>List on public ScoreBracket directory when published</span>
                      </label>
                      <label class="inline-flex items-center gap-2 text-sm text-[#334155]">
                        <input type="checkbox" [(ngModel)]="form.checkInEnabled" (ngModelChange)="onDraftFieldChange()" />
                        <span>Enable optional QR Code Player Check-In for venue attendance</span>
                      </label>
                    </div>
                  </div>

                  <!-- Configurable Unique Player Identity & Max Categories Per Player -->
                  <div class="rounded-xl border border-[#CBD5E1] bg-white p-4 space-y-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p class="text-xs font-bold text-[#0F172A]">Unique Player Identification &amp; Category Participation Rules</p>
                        <p class="text-[11px] text-[#64748B]">
                          Prevent duplicate athletes using Simple or Composite IDs and cap how many categories each player can enter.
                        </p>
                      </div>
                      <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#0755FF] cursor-pointer">
                        <input type="checkbox" [(ngModel)]="ruleDraft.uniqueEnabled" />
                        <span>Enable Custom Identity Rule</span>
                      </label>
                    </div>

                    @if (ruleDraft.uniqueEnabled) {
                      <div class="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-3 text-xs">
                        <div class="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label for="wz-id-mode" class="block font-semibold text-[#334155] mb-1">Identification Method</label>
                            <select id="wz-id-mode" class="tos-input" [(ngModel)]="ruleDraft.uniqueMode" (ngModelChange)="onRuleModeChanged($event)">
                              <option value="SIMPLE">Simple (Single Field)</option>
                              <option value="COMPOSITE">Composite (2+ Combined Fields)</option>
                            </select>
                          </div>
                          <div>
                            <label for="wz-id-scope" class="block font-semibold text-[#334155] mb-1">Uniqueness Scope</label>
                            <select id="wz-id-scope" class="tos-input" [(ngModel)]="ruleDraft.uniqueScope">
                              <option value="TOURNAMENT">Per Tournament (Default)</option>
                              <option value="CATEGORY">Per Category</option>
                              <option value="ORGANIZATION">Across Organization</option>
                            </select>
                          </div>
                          <div class="flex items-end pb-1.5">
                            <label class="inline-flex items-center gap-2 font-medium text-[#334155] cursor-pointer">
                              <input type="checkbox" [(ngModel)]="ruleDraft.mandatoryEnforcement" />
                              <span>Require non-empty fields</span>
                            </label>
                          </div>
                        </div>

                        <div>
                          <p class="font-semibold text-[#334155] mb-1.5">
                            {{ ruleDraft.uniqueMode === 'SIMPLE' ? 'Select Unique Attribute *' : 'Select 2 or More Composite Attributes *' }}
                          </p>
                          <div class="flex flex-wrap gap-1.5">
                            @for (attr of availableIdentityAttributes(); track attr.key) {
                              <button
                                type="button"
                                class="rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer"
                                [class]="isRuleAttrSelected(attr.key) ? 'bg-[#0755FF] text-white border-[#0755FF]' : 'bg-white text-[#334155] border-[#CBD5E1]'"
                                (click)="toggleRuleAttr(attr.key)"
                              >
                                {{ isRuleAttrSelected(attr.key) ? '✓ ' : '' }}{{ attr.label }}
                              </button>
                            }
                          </div>
                        </div>

                        <p class="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1.5 text-[11px] text-[#1E40AF]">
                          <strong>Rule Preview:</strong> {{ wizardUniqueRulePreview() }}
                        </p>
                      </div>
                    }

                    <div class="grid gap-3 sm:grid-cols-2 pt-1 text-xs border-t border-[#F1F5F9]">
                      <div>
                        <label for="wz-max-cats" class="block font-semibold text-[#334155] mb-1">Default Max Categories Per Player (0 = Unlimited)</label>
                        <select id="wz-max-cats" class="tos-input" [(ngModel)]="ruleDraft.maxCategoriesPerPlayer">
                          <option [ngValue]="null">Unlimited (All eligible categories)</option>
                          <option [ngValue]="1">Maximum 1 Category per player</option>
                          <option [ngValue]="2">Maximum 2 Categories per player</option>
                          <option [ngValue]="3">Maximum 3 Categories per player</option>
                          <option [ngValue]="4">Maximum 4 Categories per player</option>
                        </select>
                      </div>
                      <div class="flex items-end pb-1">
                        <p class="text-[11px] text-[#64748B]">
                          Default cap for standard players. Use <strong>Special Participation Exceptions</strong> below to allow more categories for Female or Veterans (45+) athletes.
                        </p>
                      </div>
                    </div>

                    <!-- Special Category / Player Segment Exceptions (Female, Veterans 45+, Custom) -->
                    <div class="rounded-xl border border-teal-200 bg-gradient-to-br from-teal-50/60 via-white to-slate-50 p-3.5 space-y-3 text-xs">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p class="font-bold text-[#0F172A]">Special Participation Rules (Female, Veterans 45+ &amp; Custom Segments)</p>
                          <p class="text-[11px] text-[#475569]">
                            Override the default category limit for specific player segments (e.g. normal players max 2, Female max 3, Veterans 45+ max 3).
                          </p>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            class="rounded-full bg-white border border-teal-300 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-teal-50 cursor-pointer"
                            (click)="addPresetOverride('FEMALE')"
                          >
                            + Female Players (Max 3)
                          </button>
                          <button
                            type="button"
                            class="rounded-full bg-white border border-amber-300 px-2.5 py-1 text-[11px] font-semibold text-[#B45309] hover:bg-amber-50 cursor-pointer"
                            (click)="addPresetOverride('VETERANS')"
                          >
                            + Veterans &gt; 45 (Max 3)
                          </button>
                        </div>
                      </div>

                      <div class="grid gap-2 sm:grid-cols-5 items-end bg-white rounded-lg border border-[#E2E8F0] p-2.5">
                        <div class="sm:col-span-2">
                          <label for="wz-ov-label" class="block text-[11px] font-semibold text-[#334155] mb-1">Rule Label</label>
                          <input id="wz-ov-label" type="text" class="tos-input" [(ngModel)]="overrideDraft.label" placeholder="e.g. Female Bonus / Veterans 45+" />
                        </div>
                        <div>
                          <label for="wz-ov-gender" class="block text-[11px] font-semibold text-[#334155] mb-1">Gender</label>
                          <select id="wz-ov-gender" class="tos-input" [(ngModel)]="overrideDraft.gender">
                            <option value="ANY">Any Gender</option>
                            <option value="FEMALE">Female Only</option>
                            <option value="MALE">Male Only</option>
                          </select>
                        </div>
                        <div>
                          <label for="wz-ov-age" class="block text-[11px] font-semibold text-[#334155] mb-1">Min Age (Optional)</label>
                          <input id="wz-ov-age" type="number" min="10" max="90" class="tos-input" [(ngModel)]="overrideDraft.minAge" placeholder="e.g. 46" />
                        </div>
                        <div>
                          <label for="wz-ov-max" class="block text-[11px] font-semibold text-[#334155] mb-1">Allowed Categories</label>
                          <select id="wz-ov-max" class="tos-input" [(ngModel)]="overrideDraft.maxMode">
                            <option value="3">Up to 3 Categories</option>
                            <option value="4">Up to 4 Categories</option>
                            <option value="5">Up to 5 Categories</option>
                            <option value="UNLIMITED">Unlimited Categories</option>
                          </select>
                        </div>
                        <div class="sm:col-span-5 flex flex-wrap items-center justify-between gap-2 pt-1">
                          <label class="inline-flex items-center gap-2 text-[11px] font-medium text-[#334155] cursor-pointer">
                            <input type="checkbox" [(ngModel)]="overrideDraft.matchVeteranCategory" />
                            <span>Match Veterans (Age &gt; 45) / Weight-Runner categories</span>
                          </label>
                          <button type="button" class="tos-btn-secondary !min-h-[32px] px-3 text-xs cursor-pointer" (click)="addCustomOverride()">
                            + Add Exception Rule
                          </button>
                        </div>
                      </div>

                      @if (ruleDraft.segmentOverrides.length > 0) {
                        <ul class="space-y-1.5">
                          @for (ov of ruleDraft.segmentOverrides; track ov.id; let idx = $index) {
                            <li class="rounded-lg bg-white border border-teal-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                              <div class="space-y-0.5">
                                <p class="font-bold text-[#0F172A]">{{ ov.label }}</p>
                                <p class="text-[11px] text-[#475569]">
                                  Applies to: <strong>{{ ov.gender === 'ANY' ? 'All Genders' : ov.gender }}</strong>
                                  @if (ov.minAge) { · <strong>Age {{ ov.minAge }}+</strong> }
                                  @if (ov.matchVeteranCategory) { · <strong>Veterans (45+)</strong> }
                                  → Allowed: <strong class="text-[#0F766E]">{{ ov.allowUnlimited ? 'Unlimited Categories' : 'Max ' + ov.maxCategoriesPerPlayer + ' Categories' }}</strong>
                                </p>
                              </div>
                              <button type="button" class="text-red-600 font-bold hover:underline cursor-pointer" (click)="removeOverrideRule(idx)">Remove</button>
                            </li>
                          }
                        </ul>
                      }
                    </div>

                    <!-- Category-Level Exception Rules (e.g. Mixed Doubles Open: No Age Limit · 1M + 1F Only) -->
                    <div class="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50 p-3.5 space-y-3 text-xs">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p class="font-bold text-[#0F172A]">Category Exception Rules (Open Pairing / Mixed Doubles Open)</p>
                          <p class="text-[11px] text-[#475569]">
                            Allow any player to team up in an Open category regardless of age (bypasses 45+ / min-age checks; enforces only 1 Male + 1 Female for Mixed Doubles), and optionally exempt it from the max-categories limit.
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

                      @if (categories().length > 0) {
                        <div class="grid gap-2 sm:grid-cols-4 items-end bg-white rounded-lg border border-[#E2E8F0] p-2.5">
                          <div>
                            <label for="wz-ce-cat" class="block text-[11px] font-semibold text-[#334155] mb-1">Target Category</label>
                            <select id="wz-ce-cat" class="tos-input" [(ngModel)]="catExceptionDraft.categoryId">
                              <option value="">Select category…</option>
                              @for (c of categories(); track c.id) {
                                <option [value]="c.id">{{ c.name }}</option>
                              }
                            </select>
                          </div>
                          <div>
                            <label for="wz-ce-label" class="block text-[11px] font-semibold text-[#334155] mb-1">Exception Label</label>
                            <input id="wz-ce-label" type="text" class="tos-input" [(ngModel)]="catExceptionDraft.label" placeholder="e.g. Mixed Doubles Open Pairing" />
                          </div>
                          <div class="space-y-1">
                            <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#334155] cursor-pointer">
                              <input type="checkbox" [(ngModel)]="catExceptionDraft.bypassAgeCriteria" />
                              <span>Ignore Age / 45+ Criteria</span>
                            </label>
                            <label class="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#334155] cursor-pointer">
                              <input type="checkbox" [(ngModel)]="catExceptionDraft.exemptFromMaxLimit" />
                              <span>Exempt from Max Category Cap</span>
                            </label>
                          </div>
                          <button type="button" class="tos-btn-secondary !min-h-[34px] px-3 text-xs cursor-pointer" (click)="addCustomCategoryException()">
                            + Add Category Exception
                          </button>
                        </div>
                      }

                      @if (ruleDraft.categoryExceptions.length > 0) {
                        <ul class="space-y-1.5">
                          @for (ce of ruleDraft.categoryExceptions; track ce.id; let ceIdx = $index) {
                            <li class="rounded-lg bg-white border border-indigo-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p class="font-bold text-[#0F172A]">{{ ce.label }} · <span class="text-[#2563EB]">{{ categoryNameById(ce.categoryId) }}</span></p>
                                <p class="text-[11px] text-[#475569]">
                                  @if (ce.bypassAgeCriteria) { <span class="font-semibold text-[#0F766E]">No Age / 45+ Limit</span> }
                                  @if (ce.bypassAgeCriteria && ce.exemptFromMaxLimit) { · }
                                  @if (ce.exemptFromMaxLimit) { <span class="font-semibold text-[#1D4ED8]">Bonus Slot (Exempt from Max Limit)</span> }
                                </p>
                              </div>
                              <button type="button" class="text-red-600 font-bold hover:underline cursor-pointer" (click)="removeCategoryException(ceIdx)">Remove</button>
                            </li>
                          }
                        </ul>
                      }
                    </div>

                    <!-- Player Self-Edit Deadline Window -->
                    <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 space-y-2.5 text-xs">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p class="font-bold text-[#0F172A]">Post-Registration Player Self-Edit Window</p>
                          <p class="text-[11px] text-[#475569]">
                            Allow registered athletes to log into the Player Portal via Email OTP and fix form/partner mistakes until your chosen deadline.
                          </p>
                        </div>
                        <label class="inline-flex items-center gap-2 font-semibold text-[#0F172A] cursor-pointer">
                          <input type="checkbox" [(ngModel)]="form.playerSelfEditEnabled" (ngModelChange)="onDraftFieldChange()" />
                          <span>Enable Player Self-Edit</span>
                        </label>
                      </div>
                      @if (form.playerSelfEditEnabled) {
                        <div class="grid gap-3 sm:grid-cols-2 items-center">
                          <div>
                            <label for="wz-edit-deadline" class="block text-[11px] font-semibold text-[#334155] mb-1">Allow Editing Until (Optional Deadline)</label>
                            <input
                              id="wz-edit-deadline"
                              type="datetime-local"
                              class="tos-input"
                              [(ngModel)]="form.playerEditDeadlineLocal"
                              (ngModelChange)="onDraftFieldChange()"
                            />
                          </div>
                          <p class="text-[11px] text-[#64748B]">
                            If left blank, players can edit until the tournament registration closes (and partner changes automatically lock once draws are published).
                          </p>
                        </div>
                      }
                    </div>
                  </div>
                </div>
              }

              @case (5) {
                <div class="space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 class="text-lg font-bold text-[#0F172A]">Step 6: Venue, Courts &amp; Scheduling Preferences</h2>
                      <p class="text-xs text-[#64748B]">Set tournament dates and venue details. Assign optional staff coordinators if needed.</p>
                    </div>
                    <button
                      type="button"
                      class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer"
                      (click)="showStaffPanel.set(!showStaffPanel())"
                    >
                      {{ showStaffPanel() ? 'Hide Staff Assignment' : '+ Assign Tournament Staff (Optional)' }}
                    </button>
                  </div>

                  <!-- Club / Organization / Unit / Region Dropdown Options Builder -->
                  <div class="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50 p-4 space-y-3">
                    <div class="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p class="text-xs font-bold text-[#0F172A]">
                          Club / Organization / Unit / Region Dropdown ({{ form.clubOptions.length }} options)
                        </p>
                        <p class="text-[11px] text-[#475569]">
                          Create the dropdown choices players select when registering instead of typing free text.
                        </p>
                      </div>
                      @if (form.clubOptions.length > 0) {
                        <span class="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                          DROPDOWN ACTIVE
                        </span>
                      } @else {
                        <span class="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                          FREE TEXT (DEFAULT)
                        </span>
                      }
                    </div>

                    <div class="rounded-lg border border-indigo-200/80 bg-indigo-50/80 px-3 py-2 text-[11px] text-[#1E3A8A] leading-relaxed">
                      <strong>Draw &amp; Fixture Tip:</strong> Standardizing clubs, states, regions, cities, plants, or zones in this dropdown helps the
                      <strong>Draw &amp; Fixture Engine</strong> automatically separate players from the same club, state, region, or city so they do not meet in early rounds.
                    </div>

                    <div class="flex flex-wrap gap-2">
                      <input
                        id="w-club-opt-input"
                        type="text"
                        [(ngModel)]="newClubOptionText"
                        (keyup.enter)="addClubOptionsFromInput()"
                        class="tos-input bg-white flex-1 min-w-[220px]"
                        placeholder="Add values (comma-separated, e.g. Indore Region, Bhopal Region, Ujjain, North Zone)"
                      />
                      <button
                        type="button"
                        class="tos-btn-primary !min-h-[36px] px-3.5 text-xs cursor-pointer"
                        (click)="addClubOptionsFromInput()"
                      >
                        + Add Dropdown Option(s)
                      </button>
                    </div>

                    @if (form.clubOptions.length > 0) {
                      <div class="flex flex-wrap gap-1.5">
                        @for (opt of form.clubOptions; track opt; let idx = $index) {
                          <span class="inline-flex items-center gap-1.5 rounded-full bg-white border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-[#0F172A] shadow-xs">
                            <span>{{ opt }}</span>
                            <button type="button" class="text-[10px] text-[#475569] hover:text-[#2563EB] cursor-pointer" [disabled]="idx === 0" (click)="moveClubOption(idx, -1)" title="Move Left">←</button>
                            <button type="button" class="text-[10px] text-[#475569] hover:text-[#2563EB] cursor-pointer" [disabled]="idx === form.clubOptions.length - 1" (click)="moveClubOption(idx, 1)" title="Move Right">→</button>
                            <button type="button" class="text-[11px] font-bold text-[#DC2626] hover:text-red-800 cursor-pointer" (click)="removeClubOption(idx)" title="Remove">✕</button>
                          </span>
                        }
                      </div>
                    }
                  </div>

                  <div class="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label for="w-venue" class="block text-xs font-semibold text-[#334155] mb-1">Primary Venue Name *</label>
                      <input id="w-venue" type="text" class="tos-input" [(ngModel)]="form.venueName" (ngModelChange)="onDraftFieldChange()" placeholder="Shiv Chhatrapati Sports Complex" />
                    </div>
                    <div>
                      <label for="w-city" class="block text-xs font-semibold text-[#334155] mb-1">City</label>
                      <input id="w-city" type="text" class="tos-input" [(ngModel)]="form.city" (ngModelChange)="onDraftFieldChange()" placeholder="Pune" />
                    </div>
                    <div>
                      <label for="w-country" class="block text-xs font-semibold text-[#334155] mb-1">Country</label>
                      <input id="w-country" type="text" class="tos-input" [(ngModel)]="form.country" (ngModelChange)="onDraftFieldChange()" />
                    </div>
                    <div>
                      <label for="w-tz" class="block text-xs font-semibold text-[#334155] mb-1">Timezone</label>
                      <select id="w-tz" class="tos-input" [(ngModel)]="form.timezone" (ngModelChange)="onDraftFieldChange()">
                        <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                        <option value="Asia/Singapore">Asia/Singapore</option>
                        <option value="UTC">UTC</option>
                      </select>
                    </div>
                    <div>
                      <label for="w-start" class="block text-xs font-semibold text-[#334155] mb-1">Start Date *</label>
                      <input id="w-start" type="date" class="tos-input" [(ngModel)]="form.startDate" (ngModelChange)="onDraftFieldChange()" />
                    </div>
                    <div>
                      <label for="w-end" class="block text-xs font-semibold text-[#334155] mb-1">End Date *</label>
                      <input id="w-end" type="date" class="tos-input" [(ngModel)]="form.endDate" (ngModelChange)="onDraftFieldChange()" />
                    </div>
                  </div>

                  @if (showStaffPanel()) {
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                      <p class="text-xs font-bold text-[#0F172A]">Assign Tournament Operations Staff</p>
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
                        <button type="button" class="tos-btn-primary cursor-pointer" (click)="assignStaffMember()">Assign Staff</button>
                      </div>
                      @if (detail()?.staff?.length) {
                        <ul class="divide-y divide-[#E2E8F0] bg-white border border-[#E2E8F0] rounded-lg">
                          @for (s of detail()?.staff ?? []; track s.id) {
                            <li class="px-3 py-2 flex items-center justify-between text-xs">
                              <span><strong>{{ s.fullName }}</strong> · {{ s.staffRole }}</span>
                              <span class="text-[#64748B]">{{ s.email }}</span>
                            </li>
                          }
                        </ul>
                      }
                    </div>
                  }
                </div>
              }

              @case (6) {
                <div class="space-y-4">
                  <div>
                    <h2 class="text-lg font-bold text-[#0F172A]">Step 7: Draw &amp; Competition Format</h2>
                    <p class="text-xs text-[#64748B]">
                      Choose how ScoreBracket generates draws automatically after registrations close. You always retain full manual drag-and-drop override.
                    </p>
                  </div>

                  <div class="grid gap-3 sm:grid-cols-3">
                    <label class="rounded-xl border p-4 cursor-pointer space-y-1 transition-colors"
                      [class]="form.defaultDrawFormat === 'KNOCKOUT' ? 'border-[#0755FF] bg-[#EFF6FF]/60' : 'border-[#E2E8F0]'">
                      <input type="radio" name="defFmt" value="KNOCKOUT" [(ngModel)]="form.defaultDrawFormat" (ngModelChange)="onDraftFieldChange()" />
                      <span class="ml-2 text-sm font-bold text-[#0F172A]">Knockout</span>
                      <p class="text-xs text-[#64748B]">Elimination bracket with automatic BYEs and optional Plate bracket.</p>
                    </label>
                    <label class="rounded-xl border p-4 cursor-pointer space-y-1 transition-colors"
                      [class]="form.defaultDrawFormat === 'ROUND_ROBIN' ? 'border-[#0755FF] bg-[#EFF6FF]/60' : 'border-[#E2E8F0]'">
                      <input type="radio" name="defFmt" value="ROUND_ROBIN" [(ngModel)]="form.defaultDrawFormat" (ngModelChange)="onDraftFieldChange()" />
                      <span class="ml-2 text-sm font-bold text-[#0F172A]">Round Robin</span>
                      <p class="text-xs text-[#64748B]">Every player/team plays everyone else in the pool.</p>
                    </label>
                    <label class="rounded-xl border p-4 cursor-pointer space-y-1 transition-colors"
                      [class]="form.defaultDrawFormat === 'GROUP_TO_KNOCKOUT' ? 'border-[#0755FF] bg-[#EFF6FF]/60' : 'border-[#E2E8F0]'">
                      <input type="radio" name="defFmt" value="GROUP_TO_KNOCKOUT" [(ngModel)]="form.defaultDrawFormat" (ngModelChange)="onDraftFieldChange()" />
                      <span class="ml-2 text-sm font-bold text-[#0F172A]">Group + Knockout</span>
                      <p class="text-xs text-[#64748B]">Balanced round-robin groups advancing top finishers to knockout.</p>
                    </label>
                  </div>

                  <div class="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label for="w-sep" class="block text-xs font-semibold text-[#334155] mb-1">Participant Draw Separation Policy</label>
                      <select id="w-sep" class="tos-input" [(ngModel)]="form.defaultSeparationMode" (ngModelChange)="onDraftFieldChange()">
                        <option value="FIRST_ROUND">Separate matching attribute in Round 1 / Groups (Recommended)</option>
                        <option value="NONE">No separation constraint</option>
                      </select>
                    </div>
                    <div>
                      <label for="w-sep-attr" class="block text-xs font-semibold text-[#334155] mb-1">Separation Attribute (Club, City, Dept, Region…)</label>
                      <select id="w-sep-attr" class="tos-input" [(ngModel)]="separationAttributeKey" (ngModelChange)="syncSeparationConfigJson()">
                        <option value="">Default Club / Academy Name</option>
                        <option value="city">City</option>
                        @for (attr of availableIdentityAttributes(); track attr.key) {
                          <option [value]="attr.key">{{ attr.label }} ({{ attr.key }})</option>
                        }
                      </select>
                    </div>
                  </div>

                  @if (form.defaultSeparationMode !== 'NONE') {
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5 text-xs">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p class="font-bold text-[#0F172A]">Optional Attribute Value → Group Mapping (for Group Stage)</p>
                          <p class="text-[11px] text-[#64748B]">Example: Map Region <strong>Indore → Group A</strong> and <strong>Ujjain → Group B</strong>.</p>
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center gap-2">
                        <input type="text" class="tos-input !w-auto min-w-[160px]" [(ngModel)]="newSepVal" placeholder="Value (e.g. Indore)" />
                        <span class="font-bold text-[#64748B]">→</span>
                        <select class="tos-input !w-28" [(ngModel)]="newSepGroup">
                          <option value="A">Group A</option>
                          <option value="B">Group B</option>
                          <option value="C">Group C</option>
                          <option value="D">Group D</option>
                        </select>
                        <button type="button" class="tos-btn-secondary !min-h-[34px] px-3 text-xs cursor-pointer" (click)="addSeparationMapping()">
                          + Add Rule
                        </button>
                      </div>
                      @if (form.clubOptions.length > 0) {
                        <div class="flex flex-wrap items-center gap-1.5 pt-1">
                          <span class="text-[11px] font-semibold text-[#475569]">Quick pick from Club / Region dropdown:</span>
                          @for (opt of form.clubOptions; track opt) {
                            <button type="button" class="rounded-full bg-white border border-indigo-200 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB] hover:bg-indigo-50 cursor-pointer" (click)="newSepVal = opt">
                              {{ opt }}
                            </button>
                          }
                        </div>
                      }
                      @if (separationMappingsList().length > 0) {
                        <div class="flex flex-wrap gap-1.5">
                          @for (m of separationMappingsList(); track m.val) {
                            <span class="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF]">
                              {{ m.val }} → Group {{ m.group }}
                              <button type="button" class="font-bold hover:text-red-600 cursor-pointer" (click)="removeSeparationMapping(m.val)">✕</button>
                            </span>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              }

              @case (7) {
                <div class="space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 class="text-lg font-bold text-[#0F172A]">
                        {{ isAlreadyPublished() ? 'Step 8: Review & Save Changes' : 'Step 8: Review & Publish' }}
                      </h2>
                      <p class="text-xs text-[#64748B]">
                        @if (isAlreadyPublished()) {
                          This tournament is already active ({{ detail()?.status }}). Saving applies your updates without altering its lifecycle status.
                        } @else {
                          Review your tournament setup and resolve any highlighted items before going live.
                        }
                      </p>
                    </div>
                    @if (isAlreadyPublished()) {
                      <app-tos-status-badge [label]="detail()?.status ?? 'ACTIVE'" tone="success" />
                    }
                  </div>

                  <div class="grid gap-3 sm:grid-cols-2 text-xs">
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1">
                      <p class="font-bold text-[#0F172A]">Identity &amp; Context</p>
                      <p>Name: <strong>{{ form.name || 'Missing' }}</strong></p>
                      <p>Level / Type: <strong>{{ form.level }}</strong> · <strong>{{ form.tournamentType }}</strong></p>
                      <p>Registration Form: <strong>{{ existingFormFields().length || levelTemplateSummary().fieldLabels.length }} fields prepared</strong></p>
                    </div>
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1">
                      <p class="font-bold text-[#0F172A]">Venue, Categories &amp; Draws</p>
                      <p>Venue: <strong>{{ form.venueName || 'Missing' }}</strong>{{ form.city ? ', ' + form.city : '' }}</p>
                      <p>Dates: <strong>{{ form.startDate || 'TBA' }} – {{ form.endDate || 'TBA' }}</strong></p>
                      <p>Categories: <strong>{{ categories().length }}</strong> · Draw Format: <strong>{{ form.defaultDrawFormat }}</strong></p>
                    </div>
                  </div>

                  <div class="rounded-xl border p-4 space-y-2"
                    [class]="detail()?.readiness?.publishReady ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70'">
                    <p class="text-sm font-bold text-[#0F172A]">{{ isAlreadyPublished() ? 'Configuration Status' : 'Publish Readiness' }}</p>
                    @if (detail()?.readiness?.publishReady) {
                      <p class="text-sm text-[#15803D] font-semibold">
                        {{ isAlreadyPublished() ? '✓ All required tournament fields and categories are complete.' : '✓ All required fields and categories are complete. Ready to publish!' }}
                      </p>
                    } @else {
                      <p class="text-sm text-[#B45309] font-semibold">Missing required items:</p>
                      <ul class="space-y-1 text-xs text-[#B45309]">
                        @for (m of detail()?.readiness?.missingItems ?? ['Save draft to validate']; track m) {
                          <li class="flex items-center justify-between">
                            <span>• {{ m }}</span>
                            <button type="button" class="font-bold text-[#0755FF] hover:underline cursor-pointer" (click)="jumpToMissingItem(m)">
                              Fix now →
                            </button>
                          </li>
                        }
                      </ul>
                    }
                  </div>

                  <div class="flex flex-wrap gap-3">
                    @if (isAlreadyPublished()) {
                      <button
                        type="button"
                        class="tos-btn-primary cursor-pointer"
                        [disabled]="saving()"
                        (click)="saveAndReturnToOverview()"
                      >
                        {{ saving() ? 'Saving Changes…' : 'Save Changes & Return to Overview' }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="tos-btn-primary cursor-pointer"
                        [disabled]="saving() || !(detail()?.readiness?.publishReady)"
                        (click)="publishNow()"
                      >
                        {{ saving() ? 'Publishing…' : 'Publish Tournament' }}
                      </button>
                    }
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
              <button type="button" class="tos-btn-secondary cursor-pointer" [disabled]="stepIndex() === 0" (click)="prevStep()">
                ← Back
              </button>
              <span class="text-xs text-[#64748B]">Step {{ stepIndex() + 1 }} of 8</span>
              @if (stepIndex() < 7) {
                <button type="button" class="tos-btn-primary cursor-pointer" [disabled]="saving()" (click)="saveCurrentStep(true)">
                  Save &amp; Next →
                </button>
              } @else {
                <a [routerLink]="tournamentId() ? ['/app/tournaments', tournamentId(), 'overview'] : ['/app/tournaments']" class="tos-btn-secondary">
                  Finish
                </a>
              }
            </div>
          </section>

          <aside class="min-w-0 lg:col-span-4 space-y-4">
            <div class="tos-card p-5 space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="text-sm font-bold text-[#0F172A]">Live Tournament Preview</h2>
                <app-tos-status-badge [label]="detail()?.status ?? 'DRAFT'" [tone]="isAlreadyPublished() ? 'success' : 'warning'" />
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
                  <span class="rounded bg-[#EFF6FF] text-[#0755FF] px-2 py-0.5 font-semibold">{{ form.tournamentType }}</span>
                </div>
                <p>📅 {{ form.startDate || 'Start TBA' }} – {{ form.endDate || 'End TBA' }}</p>
                <p>📍 {{ form.venueName || 'Venue TBA' }}{{ form.city ? ', ' + form.city : '' }}</p>
                <p>📋 Form Template: <strong>{{ levelTemplateSummary().title }}</strong></p>
                <p>🎯 Default Format: <strong>{{ form.defaultDrawFormat }}</strong></p>
                @if (form.description) {
                  <p class="text-[#64748B] leading-relaxed">{{ form.description }}</p>
                }
              </div>
            </div>

            <div class="tos-card p-4 bg-amber-50/70 border-amber-200 space-y-1">
              <p class="text-xs font-bold text-[#0F172A]">💡 Guided Next Step</p>
              <p class="text-xs text-[#64748B]">{{ nextStepHint() }}</p>
            </div>
          </aside>
        </div>
      </div>
    </app-admin-layout>
  `,
})
export class TournamentWizardPage implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(TournamentApiService);
  private readonly regApi = inject(PlayerRegistrationService);
  private readonly tenant = inject(TenantService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly tournamentId = signal<string | null>(null);
  protected readonly detail = signal<TournamentDetailDto | null>(null);
  protected readonly ruleSets = signal<SportRuleSetDto[]>([]);
  protected readonly orgMembers = signal<OrgMemberView[]>([]);
  protected readonly existingFormFields = signal<DynamicFormFieldDto[]>([]);
  protected readonly suggestedTemplate = signal<TemplateSuggestionDto | null>(null);
  protected readonly stepIndex = signal(0);
  protected readonly saving = signal(false);
  protected readonly autoSaveStatus = signal('');
  protected readonly restoredLocalDraft = signal(false);

  protected readonly showAdvancedBasic = signal(false);
  protected readonly showAdvancedRules = signal(false);
  protected readonly showStaffPanel = signal(false);
  protected readonly pendingTemplateChangePrompt = signal(false);
  private readonly formVersion = signal(0);

  private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private formAutoSeedAttempted = false;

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
    checkInEnabled: true,
    ruleSetId: '' as string,
    customFieldsJson: null as string | null,
    duplicateRule: 'PLAYER_CATEGORY',
    defaultDrawFormat: 'KNOCKOUT',
    defaultSeparationMode: 'FIRST_ROUND',
    separationConfigJson: null as string | null,
    clubOptions: [] as string[],
    playerSelfEditEnabled: true,
    playerEditDeadlineLocal: '',
  };

  protected newClubOptionText = '';

  protected separationAttributeKey = '';
  protected separationMappings: Record<string, string> = {};
  protected newSepVal = '';
  protected newSepGroup = 'A';

  protected ruleDraft = {
    uniqueEnabled: false,
    uniqueMode: 'SIMPLE' as 'SIMPLE' | 'COMPOSITE',
    uniqueAttributes: ['email'] as string[],
    uniqueScope: 'TOURNAMENT' as 'TOURNAMENT' | 'CATEGORY' | 'ORGANIZATION',
    mandatoryEnforcement: true,
    maxCategoriesPerPlayer: null as number | null,
    segmentOverrides: [] as ParticipationOverrideRuleConfig[],
    categoryExceptions: [] as CategoryExceptionRuleConfig[],
  };

  protected catExceptionDraft = {
    categoryId: '',
    label: '',
    bypassAgeCriteria: true,
    exemptFromMaxLimit: false,
  };

  protected existingLimitMeta: CategoryLimitRuleConfig | null = null;

  protected overrideDraft = {
    label: '',
    gender: 'FEMALE' as 'ANY' | 'FEMALE' | 'MALE',
    minAge: null as number | null,
    matchVeteranCategory: false,
    maxMode: '3' as '3' | '4' | '5' | 'UNLIMITED',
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

  protected readonly isAlreadyPublished = computed(() => {
    const status = this.detail()?.status;
    return !!status && status !== 'DRAFT';
  });

  protected readonly wizardSteps = computed<StepItem[]>(() => {
    this.formVersion();
    return [
      { id: 'basic', label: 'Basic Info', completed: !!this.form.name.trim() && this.stepIndex() > 0 },
      { id: 'level', label: 'Level & Type', completed: this.stepIndex() > 1 },
      { id: 'cats', label: 'Categories', completed: this.categories().length > 0 && this.stepIndex() > 2 },
      { id: 'rules', label: 'Rules', completed: this.stepIndex() > 3 },
      { id: 'reg', label: 'Registration', completed: this.stepIndex() > 4 },
      { id: 'venue', label: 'Venue & Dates', completed: !!this.form.venueName.trim() && !!this.form.startDate && !!this.form.endDate && this.stepIndex() > 5 },
      { id: 'draws', label: 'Draw Format', completed: this.stepIndex() > 6 },
      { id: 'review', label: this.isAlreadyPublished() ? 'Review & Save' : 'Review & Publish', completed: false },
    ];
  });

  protected readonly completedStepCount = computed(() => this.wizardSteps().filter((s) => s.completed).length);
  protected readonly remainingStepsCount = computed(() => Math.max(0, 7 - this.stepIndex()));

  protected readonly levelTemplateSummary = computed(() => {
    this.formVersion();
    const lvl = (this.form.level || '').toUpperCase();
    const typ = (this.form.tournamentType || '').toUpperCase();
    if (lvl === 'CORPORATE' || typ === 'INTERNAL_EVENT') {
      return {
        title: 'Corporate / Employee Event Pack',
        description: 'Auto-collects Employee Number, Department Name, Designation, Place of Posting & Player Photo.',
        fieldLabels: ['Employee Name', 'Employee Number / ID', 'Department Name', 'Designation', 'Place of Posting', 'Mobile Number', 'Email Address', 'Date of Birth', 'Gender', 'Player Photograph'],
      };
    }
    if (lvl === 'SCHOOL' || typ === 'INTER_SCHOOL') {
      return {
        title: 'School Competition Pack',
        description: 'Auto-collects Student Admission No., Class, Section, School Name & Guardian Contact.',
        fieldLabels: ['Student Name', 'Admission Number', 'Class', 'Section', 'School Name', 'Date of Birth', 'Gender', 'Parent / Guardian Contact', 'Player Photograph'],
      };
    }
    if (lvl === 'COLLEGE' || lvl === 'UNIVERSITY' || typ === 'INTER_COLLEGE') {
      return {
        title: 'College / University Competition Pack',
        description: 'Auto-collects Enrollment Number, Course, Year / Semester, Department & College Name.',
        fieldLabels: ['Student Name', 'Enrollment Number', 'Course', 'Year / Semester', 'Department', 'College / University Name', 'Mobile Number', 'Email Address', 'Date of Birth', 'Gender', 'Player Photograph'],
      };
    }
    return {
      title: 'Open / Club Tournament Pack',
      description: 'Collects standard player registration info including City, State, Club affiliation & Photo.',
      fieldLabels: ['Player Name', 'Date of Birth', 'Gender', 'Mobile Number', 'Email Address', 'City', 'State', 'Player Photograph'],
    };
  });

  protected readonly nextStepHint = computed(() => {
    switch (this.stepIndex()) {
      case 0:
        return 'Step 1: Enter tournament name and short summary, then choose Competition Level & Type.';
      case 1:
        return 'Step 2: Picking Level & Type auto-prepares your registration form fields without manual setup.';
      case 2:
        return 'Step 3: Add at least 1 competition category (or click Add Starter Categories).';
      case 3:
        return 'Step 4: Select a badminton scoring rules preset (BWF Standard 3×21 is selected by default).';
      case 4:
        return 'Step 5: Verify the auto-generated registration form fields and duplicate/waitlist settings.';
      case 5:
        return 'Step 6: Set venue location and tournament start/end dates required to publish.';
      case 6:
        return 'Step 7: Pick your default automatic draw format and club/department separation rule.';
      default:
        return this.isAlreadyPublished()
          ? 'Step 8: Review your edits and click Save Changes & Return to Overview.'
          : 'Step 8: Review all checks and click Publish Tournament when ready.';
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
      const navState = (typeof history !== 'undefined' ? history.state : null) as {
        preloadedDetail?: TournamentDetailDto;
        stepIndex?: number;
      } | null;
      if (navState?.preloadedDetail?.id === paramId) {
        this.applyDetail(navState.preloadedDetail, navState.stepIndex);
        this.loadFormContext(orgId, paramId);
      } else {
        this.api.getTournament(orgId, paramId).subscribe((d) => {
          this.applyDetail(d);
          this.loadFormContext(orgId, paramId);
        });
      }
    } else if (orgId) {
      this.tryRestoreLocalDraft(orgId);
    }
  }

  ngOnDestroy(): void {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
    }
  }

  protected onDraftFieldChange(): void {
    this.formVersion.update((v) => v + 1);
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.saveLocalDraftCache(orgId);
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => {
      this.autoSaveStatus.set('Saved locally');
      if (this.tournamentId() && this.form.name.trim()) {
        this.silentBackendSave();
      }
    }, 900);
  }

  protected onLevelOrTypeChanged(): void {
    if (this.form.level === 'CORPORATE' && this.form.tournamentType === 'OPEN') {
      this.form.tournamentType = 'INTERNAL_EVENT';
    } else if (this.form.level === 'SCHOOL' && this.form.tournamentType === 'OPEN') {
      this.form.tournamentType = 'INTER_SCHOOL';
    } else if ((this.form.level === 'COLLEGE' || this.form.level === 'UNIVERSITY') && this.form.tournamentType === 'OPEN') {
      this.form.tournamentType = 'INTER_COLLEGE';
    }
    this.onDraftFieldChange();

    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournamentId();
    if (!orgId || !tid) return;

    if (this.existingFormFields().length > 0) {
      this.pendingTemplateChangePrompt.set(true);
    }
    this.regApi.suggestFormTemplate(orgId, tid, this.form.level, this.form.tournamentType).subscribe((s) => {
      this.suggestedTemplate.set(s);
    });
  }

  protected applySuggestedForm(mode: 'MERGE' | 'REPLACE'): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournamentId();
    if (!orgId || !tid) return;
    this.regApi
      .applyFormTemplate(orgId, tid, { level: this.form.level, tournamentType: this.form.tournamentType, mode })
      .subscribe({
        next: (res) => {
          this.existingFormFields.set(res.fields);
          this.pendingTemplateChangePrompt.set(false);
          this.toast.show({
            title: `Applied ${res.templateCode} form (${res.addedCount} added, ${res.preservedCount} preserved).`,
            tone: 'success',
          });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Could not update form template.', tone: 'error' }),
      });
  }

  protected goToStep(idx: number): void {
    if (idx === this.stepIndex()) return;
    if (!this.tournamentId() && idx > 0) {
      if (!this.form.name.trim()) {
        this.toast.show({ title: 'Enter a Tournament Name first so your draft can be saved.', tone: 'warning' });
        return;
      }
      this.saveCurrentStep(false, idx);
      return;
    }
    this.stepIndex.set(idx);
    if (this.tournamentId() && this.form.name.trim()) {
      this.silentBackendSave(idx + 1);
    }
  }

  protected jumpToMissingItem(missing: string): void {
    const lower = missing.toLowerCase();
    if (lower.includes('name')) this.stepIndex.set(0);
    else if (lower.includes('category')) this.stepIndex.set(2);
    else if (lower.includes('date') || lower.includes('venue')) this.stepIndex.set(5);
  }

  protected addRecommendedStarterCategories(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.tournamentId();
    if (!orgId || !id) {
      this.toast.show({ title: 'Save Step 1 first to initialize your draft.', tone: 'warning' });
      return;
    }
    const existingDiscs = new Set(this.categories().map((c) => c.discipline.toUpperCase()));
    const starters = [
      { name: "Men's Singles", discipline: 'MS', matchFormat: 'SINGLES', gender: 'MALE', ageGroup: 'OPEN', maxEntries: 32, entryFeeMinor: 0 },
      { name: "Women's Singles", discipline: 'WS', matchFormat: 'SINGLES', gender: 'FEMALE', ageGroup: 'OPEN', maxEntries: 32, entryFeeMinor: 0 },
      { name: "Men's Doubles", discipline: 'MD', matchFormat: 'DOUBLES', gender: 'MALE', ageGroup: 'OPEN', maxEntries: 32, entryFeeMinor: 0 },
    ].filter((s) => !existingDiscs.has(s.discipline));

    if (starters.length === 0) {
      this.toast.show({ title: 'Starter categories are already added.', tone: 'info' });
      return;
    }

    let left = starters.length;
    for (const s of starters) {
      this.api.createCategory(orgId, id, s).subscribe({
        next: () => {
          left--;
          if (left === 0) {
            this.toast.show({ title: `Added ${starters.length} starter categories.`, tone: 'success' });
            this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
          }
        },
        error: () => {
          left--;
          if (left === 0) this.api.getTournament(orgId, id).subscribe((d) => this.detail.set(d));
        },
      });
    }
  }

  protected syncQuickFormat(disc: string): void {
    if (disc === 'WR') {
      this.quickCategory.matchFormat = 'SINGLES';
      this.quickCategory.gender = 'MIXED';
      this.quickCategory.ageGroup = 'WEIGHT_RUNNER';
      this.quickCategory.name = 'Veterans Singles (Age 45+)';
      return;
    }
    if (disc === 'WRD') {
      this.quickCategory.matchFormat = 'DOUBLES';
      this.quickCategory.gender = 'MIXED';
      this.quickCategory.ageGroup = 'WEIGHT_RUNNER';
      this.quickCategory.name = 'Veterans Doubles (Age 45+)';
      return;
    }
    if (disc === 'WRXD') {
      this.quickCategory.matchFormat = 'DOUBLES';
      this.quickCategory.gender = 'MIXED';
      this.quickCategory.ageGroup = 'WEIGHT_RUNNER';
      this.quickCategory.name = 'Veterans Mixed Doubles (Age 45+)';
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

  protected availableIdentityAttributes(): { key: string; label: string }[] {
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
    ];
    const seen = new Set(base.map((b) => b.key));
    for (const f of this.existingFormFields()) {
      const k = f.fieldKey.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        base.push({ key: f.fieldKey, label: f.label });
      }
    }
    return base;
  }

  protected onRuleModeChanged(mode: 'SIMPLE' | 'COMPOSITE'): void {
    if (mode === 'SIMPLE' && this.ruleDraft.uniqueAttributes.length > 1) {
      this.ruleDraft.uniqueAttributes = [this.ruleDraft.uniqueAttributes[0]];
    } else if (mode === 'COMPOSITE' && this.ruleDraft.uniqueAttributes.length < 2) {
      const extra = this.ruleDraft.uniqueAttributes.includes('full_name') ? 'date_of_birth' : 'full_name';
      this.ruleDraft.uniqueAttributes = [...new Set([...this.ruleDraft.uniqueAttributes, extra, 'date_of_birth'])].slice(0, 2);
    }
  }

  protected isRuleAttrSelected(key: string): boolean {
    return this.ruleDraft.uniqueAttributes.some((a) => a.toLowerCase() === key.toLowerCase());
  }

  protected toggleRuleAttr(key: string): void {
    if (this.ruleDraft.uniqueMode === 'SIMPLE') {
      this.ruleDraft.uniqueAttributes = [key];
      return;
    }
    const exists = this.isRuleAttrSelected(key);
    this.ruleDraft.uniqueAttributes = exists
      ? this.ruleDraft.uniqueAttributes.filter((a) => a.toLowerCase() !== key.toLowerCase())
      : [...this.ruleDraft.uniqueAttributes, key];
  }

  protected wizardUniqueRulePreview(): string {
    if (!this.ruleDraft.uniqueEnabled || this.ruleDraft.uniqueAttributes.length === 0) {
      return `Standard policy (${this.form.duplicateRule})`;
    }
    const attrs = this.ruleDraft.uniqueAttributes.join(' + ');
    return `${this.ruleDraft.uniqueMode === 'COMPOSITE' ? 'Composite' : 'Simple'} uniqueness by [${attrs}] scoped per ${this.ruleDraft.uniqueScope}.`;
  }

  protected addPresetOverride(preset: 'FEMALE' | 'VETERANS'): void {
    if (preset === 'FEMALE') {
      const exists = this.ruleDraft.segmentOverrides.some((o) => o.gender === 'FEMALE' && !o.minAge);
      if (exists) {
        this.toast.show({ title: 'Female Players exception rule is already added.', tone: 'info' });
        return;
      }
      this.ruleDraft.segmentOverrides = [
        ...this.ruleDraft.segmentOverrides,
        {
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
        },
      ];
      return;
    }
    const vetExists = this.ruleDraft.segmentOverrides.some((o) => o.matchVeteranCategory || (o.minAge ?? 0) >= 45);
    if (vetExists) {
      this.toast.show({ title: 'Veterans (45+) exception rule is already added.', tone: 'info' });
      return;
    }
    this.ruleDraft.segmentOverrides = [
      ...this.ruleDraft.segmentOverrides,
      {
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
      },
    ];
  }

  protected addCustomOverride(): void {
    const unlimited = this.overrideDraft.maxMode === 'UNLIMITED';
    const maxVal = unlimited ? null : Number(this.overrideDraft.maxMode);
    const label =
      this.overrideDraft.label.trim() ||
      `${this.overrideDraft.gender === 'ANY' ? 'All' : this.overrideDraft.gender}${this.overrideDraft.minAge ? ' Age ' + this.overrideDraft.minAge + '+' : ''} Exception`;
    this.ruleDraft.segmentOverrides = [
      ...this.ruleDraft.segmentOverrides,
      {
        id: 'ov_' + Date.now(),
        label,
        gender: this.overrideDraft.gender,
        minAge: this.overrideDraft.minAge ? Number(this.overrideDraft.minAge) : null,
        maxAge: null,
        matchVeteranCategory: this.overrideDraft.matchVeteranCategory,
        customFieldKey: null,
        customFieldValue: null,
        maxCategoriesPerPlayer: maxVal,
        allowUnlimited: unlimited,
        allowedCategoryIds: [],
      },
    ];
    this.overrideDraft.label = '';
  }

  protected removeOverrideRule(idx: number): void {
    this.ruleDraft.segmentOverrides = this.ruleDraft.segmentOverrides.filter((_, i) => i !== idx);
  }

  protected categoryNameById(cid: string): string {
    return this.categories().find((c) => c.id === cid)?.name ?? cid;
  }

  protected addMixedOpenExceptionPreset(): void {
    const xdCat = this.categories().find(
      (c) =>
        c.matchFormat === 'DOUBLES' &&
        (c.discipline === 'XD' ||
          (c.name.toLowerCase().includes('mixed') && c.discipline !== 'WRXD' && !c.ageGroup.includes('WEIGHT') && !c.ageGroup.includes('45'))),
    );
    if (!xdCat) {
      this.toast.show({
        title: 'Add a Mixed Doubles (Open) category in Step 3 first (or select any category below).',
        tone: 'info',
      });
      return;
    }
    if (this.ruleDraft.categoryExceptions.some((e) => e.categoryId === xdCat.id)) {
      this.toast.show({ title: `${xdCat.name} exception rule is already configured.`, tone: 'info' });
      return;
    }
    this.ruleDraft.categoryExceptions = [
      ...this.ruleDraft.categoryExceptions,
      {
        id: 'ce_xd_' + Date.now(),
        categoryId: xdCat.id,
        label: 'Mixed Doubles Open (Any Age · 1 Male + 1 Female)',
        bypassAgeCriteria: true,
        exemptFromMaxLimit: false,
      },
    ];
  }

  protected addCustomCategoryException(): void {
    if (!this.catExceptionDraft.categoryId) {
      this.toast.show({ title: 'Select a target category for the exception rule.', tone: 'warning' });
      return;
    }
    const existingIdx = this.ruleDraft.categoryExceptions.findIndex((e) => e.categoryId === this.catExceptionDraft.categoryId);
    const catName = this.categoryNameById(this.catExceptionDraft.categoryId);
    const next: CategoryExceptionRuleConfig = {
      id: existingIdx >= 0 ? this.ruleDraft.categoryExceptions[existingIdx].id : 'ce_' + Date.now(),
      categoryId: this.catExceptionDraft.categoryId,
      label: this.catExceptionDraft.label.trim() || `${catName} Open Exception`,
      bypassAgeCriteria: this.catExceptionDraft.bypassAgeCriteria,
      exemptFromMaxLimit: this.catExceptionDraft.exemptFromMaxLimit,
    };
    if (existingIdx >= 0) {
      this.ruleDraft.categoryExceptions = this.ruleDraft.categoryExceptions.map((e, i) => (i === existingIdx ? next : e));
    } else {
      this.ruleDraft.categoryExceptions = [...this.ruleDraft.categoryExceptions, next];
    }
    this.catExceptionDraft.label = '';
  }

  protected removeCategoryException(idx: number): void {
    this.ruleDraft.categoryExceptions = this.ruleDraft.categoryExceptions.filter((_, i) => i !== idx);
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

  protected saveCurrentStep(advance: boolean, targetStepOverride?: number): void {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    if (!this.form.name.trim()) {
      this.toast.show({ title: 'Tournament name is required.', tone: 'warning' });
      return;
    }

    this.saving.set(true);
    const id = this.tournamentId();
    const nextIdx = targetStepOverride ?? (advance ? Math.min(7, this.stepIndex() + 1) : this.stepIndex());
    const payload = this.buildPayload(nextIdx + 1);

    const obs = id
      ? this.api.updateTournament(orgId, id, payload)
      : this.api.createTournament(orgId, payload);

    obs.subscribe({
      next: (saved) => {
        const prevStep = this.stepIndex();
        this.applyDetail(saved, nextIdx);
        this.persistWizardRegistrationRules(orgId, saved.id, prevStep === 4);
        this.saving.set(false);
        this.autoSaveStatus.set('Draft saved');
        this.clearLocalDraftCache();
        this.toast.show({
          title: id ? (this.isAlreadyPublished() ? 'Tournament changes saved.' : 'Draft step saved.') : 'Tournament draft created.',
          tone: 'success',
        });
        if (!id) {
          this.tournamentId.set(saved.id);
          void this.router.navigate(['/app/tournaments', saved.id, 'wizard'], {
            replaceUrl: true,
            state: { preloadedDetail: saved, stepIndex: nextIdx },
          });
        } else if (prevStep === 1 || nextIdx >= 2) {
          this.ensureSuggestedFormInitialized(orgId, saved.id);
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
    const targetName = this.quickCategory.name.trim().toLowerCase();
    const targetSub = this.quickCategory.subcategory.trim().toUpperCase();
    const dup = this.categories().find((c) => {
      if (c.status === 'INACTIVE' || c.status === 'ARCHIVED') return false;
      if (c.name.trim().toLowerCase() === targetName) return true;
      if (discipline !== 'CUSTOM' && discipline !== 'OTHER') {
        return c.discipline === discipline && c.matchFormat === this.quickCategory.matchFormat
          && c.gender === this.quickCategory.gender && c.ageGroup === this.quickCategory.ageGroup
          && (c.subcategory ?? '').trim().toUpperCase() === targetSub
          && c.entryFeeMinor === this.quickCategory.entryFeeMinor;
      }
      return false;
    });
    if (dup) {
      this.toast.show({ title: `Duplicate category prevented: '${dup.name}' is already added.`, tone: 'warning' });
      return;
    }
    this.api
      .createCategory(orgId, id, {
        ...this.quickCategory,
        discipline,
        subcategory: this.quickCategory.subcategory.trim() || null,
        drawFormat: this.form.defaultDrawFormat,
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
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.tournamentId();
    if (!orgId || !id) return;
    if (this.isAlreadyPublished()) {
      this.saveAndReturnToOverview();
      return;
    }
    if (!this.form.name.trim()) {
      this.toast.show({ title: 'Tournament name is required.', tone: 'warning' });
      return;
    }
    this.saving.set(true);
    this.api
      .updateTournament(orgId, id, this.buildPayload(8))
      .pipe(switchMap(() => this.api.transitionTournament(orgId, id, 'PUBLISHED', 'Wizard completed')))
      .subscribe({
        next: (d) => {
          this.detail.set(d);
          this.saving.set(false);
          this.clearLocalDraftCache();
          this.toast.show({ title: 'Tournament published!', tone: 'success' });
          void this.router.navigate(['/app/tournaments', id, 'overview']);
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Publish failed.', tone: 'error' });
        },
      });
  }

  protected saveAndReturnToOverview(): void {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.tournamentId();
    if (!orgId || !id) return;
    if (!this.form.name.trim()) {
      this.toast.show({ title: 'Tournament name is required.', tone: 'warning' });
      return;
    }
    this.saving.set(true);
    this.api.updateTournament(orgId, id, this.buildPayload(8)).subscribe({
      next: (saved) => {
        this.applyDetail(saved, 7);
        this.saving.set(false);
        this.autoSaveStatus.set('Changes saved');
        this.clearLocalDraftCache();
        this.toast.show({ title: 'Tournament changes saved.', tone: 'success' });
        void this.router.navigate(['/app/tournaments', id, 'overview']);
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Unable to save tournament.', tone: 'error' });
      },
    });
  }

  protected clearLocalDraftCache(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    try {
      localStorage.removeItem(this.localDraftKey(orgId));
    } catch {
      // ignore storage errors
    }
    this.restoredLocalDraft.set(false);
  }

  private buildPayload(wizardStep1Based: number): Record<string, unknown> {
    return {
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
      checkInEnabled: this.form.checkInEnabled,
      ruleSetId: this.form.ruleSetId || null,
      customFieldsJson: this.form.customFieldsJson,
      duplicateRule: this.form.duplicateRule,
      defaultDrawFormat: this.form.defaultDrawFormat,
      defaultSeparationMode: this.form.defaultSeparationMode,
      separationConfigJson: this.form.separationConfigJson,
      clubOptions: this.form.clubOptions,
      playerSelfEditEnabled: this.form.playerSelfEditEnabled,
      playerEditDeadline: this.toIsoFromLocalDatetime(this.form.playerEditDeadlineLocal),
      currentWizardStep: wizardStep1Based,
    };
  }

  private toIsoFromLocalDatetime(localVal: string): string | null {
    const trimmed = (localVal ?? '').trim();
    if (!trimmed) return null;
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  private toLocalDatetimeInput(iso: string | null | undefined): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  protected addClubOptionsFromInput(): void {
    const raw = this.newClubOptionText.trim();
    if (!raw) return;
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const existingLower = new Set(this.form.clubOptions.map((x) => x.toLowerCase()));
    const next = [...this.form.clubOptions];
    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        existingLower.add(part.toLowerCase());
        next.push(part);
      }
    }
    this.form.clubOptions = next;
    this.newClubOptionText = '';
    this.onDraftFieldChange();
  }

  protected removeClubOption(idx: number): void {
    this.form.clubOptions = this.form.clubOptions.filter((_, i) => i !== idx);
    this.onDraftFieldChange();
  }

  protected moveClubOption(idx: number, delta: number): void {
    const target = idx + delta;
    if (target < 0 || target >= this.form.clubOptions.length) return;
    const arr = [...this.form.clubOptions];
    const [item] = arr.splice(idx, 1);
    arr.splice(target, 0, item);
    this.form.clubOptions = arr;
    this.onDraftFieldChange();
  }

  protected separationMappingsList(): { val: string; group: string }[] {
    return Object.entries(this.separationMappings).map(([val, group]) => ({ val, group }));
  }

  protected addSeparationMapping(): void {
    const val = this.newSepVal.trim();
    if (!val) return;
    this.separationMappings = { ...this.separationMappings, [val]: this.newSepGroup };
    this.newSepVal = '';
    this.syncSeparationConfigJson();
  }

  protected removeSeparationMapping(val: string): void {
    const copy = { ...this.separationMappings };
    delete copy[val];
    this.separationMappings = copy;
    this.syncSeparationConfigJson();
  }

  protected syncSeparationConfigJson(): void {
    if (!this.separationAttributeKey && Object.keys(this.separationMappings).length === 0) {
      this.form.separationConfigJson = null;
    } else {
      this.form.separationConfigJson = JSON.stringify({
        attributeKey: this.separationAttributeKey || null,
        groupMappings: this.separationMappings,
      });
    }
    this.onDraftFieldChange();
  }

  private silentBackendSave(step1Based = this.stepIndex() + 1): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.tournamentId();
    if (this.saving() || !orgId || !id) return;
    this.api.updateTournament(orgId, id, this.buildPayload(step1Based)).subscribe({
      next: (saved) => {
        this.detail.set(saved);
        this.autoSaveStatus.set('Auto-saved');
      },
      error: () => {},
    });
  }

  private loadFormContext(orgId: string, tid: string): void {
    this.regApi.listFormFields(orgId, tid, '', true).subscribe((fields) => {
      this.existingFormFields.set(fields);
      if (fields.length === 0 && !this.formAutoSeedAttempted && this.stepIndex() >= 2) {
        this.ensureSuggestedFormInitialized(orgId, tid);
      }
    });
    this.regApi.suggestFormTemplate(orgId, tid, this.form.level, this.form.tournamentType).subscribe((s) => {
      this.suggestedTemplate.set(s);
    });
    this.regApi.getTournamentRulesOverview(orgId, tid).subscribe({
      next: (ov) => {
        const sc = ov.uniqueIdentityRule.scope;
        this.existingLimitMeta = ov.categoryLimitRule;
        this.ruleDraft = {
          uniqueEnabled: ov.uniqueIdentityRule.enabled,
          uniqueMode: ov.uniqueIdentityRule.mode === 'COMPOSITE' ? 'COMPOSITE' : 'SIMPLE',
          uniqueAttributes: ov.uniqueIdentityRule.attributeKeys.length ? [...ov.uniqueIdentityRule.attributeKeys] : ['email'],
          uniqueScope: sc === 'CATEGORY' || sc === 'ORGANIZATION' ? sc : 'TOURNAMENT',
          mandatoryEnforcement: ov.uniqueIdentityRule.mandatoryOnRegistration,
          maxCategoriesPerPlayer: ov.categoryLimitRule.maxCategoriesPerPlayer ?? null,
          segmentOverrides: (ov.categoryLimitRule.segmentOverrides ?? []).map((o) => ({ ...o })),
          categoryExceptions: (ov.categoryLimitRule.categoryExceptions ?? []).map((ce) => ({ ...ce })),
        };
      },
      error: () => {},
    });
  }

  private persistWizardRegistrationRules(orgId: string, tid: string, forceApply: boolean): void {
    const hasRuleSettings =
      this.ruleDraft.uniqueEnabled ||
      (this.ruleDraft.maxCategoriesPerPlayer !== null && this.ruleDraft.maxCategoriesPerPlayer > 0) ||
      this.ruleDraft.segmentOverrides.length > 0 ||
      this.ruleDraft.categoryExceptions.length > 0;
    if (!forceApply && !hasRuleSettings) return;
    if (this.ruleDraft.uniqueEnabled && this.ruleDraft.uniqueMode === 'COMPOSITE' && this.ruleDraft.uniqueAttributes.length < 2) {
      return;
    }
    const uniqueConfig: UniqueIdentityRuleConfig = {
      enabled: this.ruleDraft.uniqueEnabled,
      mode: this.ruleDraft.uniqueEnabled ? this.ruleDraft.uniqueMode : 'LEGACY',
      attributeKeys: this.ruleDraft.uniqueAttributes,
      scope: this.ruleDraft.uniqueScope,
      mandatoryOnRegistration: this.ruleDraft.mandatoryEnforcement,
      legacyDuplicateRule: this.form.duplicateRule || 'PLAYER_CATEGORY',
    };
    const limitConfig: CategoryLimitRuleConfig = {
      enabled:
        (this.ruleDraft.maxCategoriesPerPlayer !== null && this.ruleDraft.maxCategoriesPerPlayer > 0) ||
        this.ruleDraft.segmentOverrides.length > 0 ||
        this.ruleDraft.categoryExceptions.length > 0 ||
        !!this.existingLimitMeta?.enabled,
      maxCategoriesPerPlayer: this.ruleDraft.maxCategoriesPerPlayer,
      limitScope: this.existingLimitMeta?.limitScope ?? 'TOURNAMENT',
      groupMaxLimits: this.existingLimitMeta?.groupMaxLimits ?? {},
      eligibleCategoryIds: this.existingLimitMeta?.eligibleCategoryIds ?? [],
      restrictedCombinations: this.existingLimitMeta?.restrictedCombinations ?? [],
      perCategoryRules: this.existingLimitMeta?.perCategoryRules ?? [],
      segmentOverrides: this.ruleDraft.segmentOverrides,
      categoryExceptions: this.ruleDraft.categoryExceptions,
    };
    this.regApi
      .updateTournamentRules(orgId, tid, {
        uniqueIdentityRule: uniqueConfig,
        categoryLimitRule: limitConfig,
        resolutionPolicy: 'FUTURE_ONLY',
        confirmApply: true,
        reason: 'Configured via Tournament Creation Wizard Step 5',
      })
      .subscribe({ error: () => {} });
  }

  private ensureSuggestedFormInitialized(orgId: string, tid: string): void {
    if (this.formAutoSeedAttempted) return;
    this.regApi.listFormFields(orgId, tid, '', true).subscribe((fields) => {
      if (fields.length === 0) {
        this.formAutoSeedAttempted = true;
        this.regApi
          .applyFormTemplate(orgId, tid, { level: this.form.level, tournamentType: this.form.tournamentType, mode: 'MERGE' })
          .subscribe({
            next: (res) => this.existingFormFields.set(res.fields),
            error: () => {},
          });
      } else {
        this.existingFormFields.set(fields);
      }
    });
  }

  private localDraftKey(orgId: string): string {
    return `tos_wizard_draft_${orgId}_${this.tournamentId() ?? 'new'}`;
  }

  private saveLocalDraftCache(orgId: string): void {
    try {
      localStorage.setItem(this.localDraftKey(orgId), JSON.stringify({ step: this.stepIndex(), form: this.form }));
    } catch {
      // ignore storage errors
    }
  }

  private tryRestoreLocalDraft(orgId: string): void {
    try {
      const raw = localStorage.getItem(this.localDraftKey(orgId));
      if (!raw) return;
      const parsed = JSON.parse(raw) as { step?: number; form?: Partial<TournamentWizardPage['form']> };
      if (parsed.form && parsed.form.name) {
        this.form = { ...this.form, ...parsed.form };
        if (typeof parsed.step === 'number' && parsed.step >= 0 && parsed.step <= 7) {
          this.stepIndex.set(parsed.step);
        }
        this.restoredLocalDraft.set(true);
      }
    } catch {
      // ignore malformed draft cache
    }
  }

  private applyDetail(d: TournamentDetailDto, overrideIdx?: number): void {
    this.detail.set(d);
    if (typeof overrideIdx === 'number') {
      this.stepIndex.set(overrideIdx);
    } else if (d.currentWizardStep >= 1 && d.currentWizardStep <= 8) {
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
      checkInEnabled: d.checkInEnabled !== false,
      ruleSetId: d.ruleSetId ?? this.form.ruleSetId,
      customFieldsJson: d.customFieldsJson ?? null,
      duplicateRule: d.duplicateRule ?? 'PLAYER_CATEGORY',
      defaultDrawFormat: d.defaultDrawFormat ?? 'KNOCKOUT',
      defaultSeparationMode: d.defaultSeparationMode ?? 'FIRST_ROUND',
      separationConfigJson: d.separationConfigJson ?? null,
      clubOptions: Array.isArray(d.clubOptions) ? [...d.clubOptions] : [],
      playerSelfEditEnabled: d.playerSelfEditEnabled !== false,
      playerEditDeadlineLocal: this.toLocalDatetimeInput(d.playerEditDeadline),
    };
    if (d.separationConfigJson) {
      try {
        const parsed = JSON.parse(d.separationConfigJson) as { attributeKey?: string; groupMappings?: Record<string, string> };
        this.separationAttributeKey = parsed.attributeKey ?? '';
        this.separationMappings = parsed.groupMappings ? { ...parsed.groupMappings } : {};
      } catch {
        this.separationAttributeKey = '';
        this.separationMappings = {};
      }
    }
    this.formVersion.update((v) => v + 1);
  }
}
