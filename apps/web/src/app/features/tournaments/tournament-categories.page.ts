import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ViewportService } from '../../core/layout/viewport.service';
import { CategoryDto, TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { CustomFieldsEditorComponent } from '../../shared/ui/custom-fields-editor.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-categories-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    CustomFieldsEditorComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Competition Categories"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        @if (tournament(); as t) {
          <div class="rounded-2xl bg-gradient-to-r from-[#06182F] to-[#0B346D] text-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-xs text-[#00DCE5] font-semibold">{{ t.name }}</p>
              <h1 class="text-2xl font-bold">Competition Categories</h1>
              <p class="text-xs text-slate-300">Manage badminton event categories, age groups, entry fees, and capacities.</p>
            </div>
            <div class="flex items-center gap-2.5">
              <a [routerLink]="['/app/tournaments', t.id, 'form-builder']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white">
                Form Builder →
              </a>
              <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white">
                ← Tournament Overview
              </a>
            </div>
          </div>

          <!-- KPI Strip matching 009-competition-categories.png (DB computed) -->
          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <app-tos-kpi-card label="Total Categories" [value]="categories().length" tone="blue"><span kpiIcon>📚</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Active" [value]="activeCount()" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Draft" [value]="draftCount()" tone="amber"><span kpiIcon>🕒</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Closed" [value]="closedCount()" tone="red"><span kpiIcon>✕</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Singles" [value]="singlesCount()" tone="cyan"><span kpiIcon>🏸</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Doubles" [value]="doublesCount()" tone="purple"><span kpiIcon>👥</span></app-tos-kpi-card>
          </section>

          <div class="grid gap-5 lg:grid-cols-12 items-start">
            <!-- Left List (8 cols) -->
            <section class="min-w-0 lg:col-span-8 tos-card p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex gap-2">
                  @for (f of ['ALL', 'SINGLES', 'DOUBLES']; track f) {
                    <button
                      type="button"
                      class="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      [class]="formatFilter() === f ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#475569]'"
                      (click)="formatFilter.set(f)"
                    >
                      {{ f }}
                    </button>
                  }
                </div>
                <input
                  type="search"
                  class="tos-input w-full sm:w-56"
                  placeholder="Search category (e.g. U19, MS)..."
                  [(ngModel)]="searchText"
                />
              </div>

              @if (viewport.isBelowMd()) {
                <!-- Mobile Category Cards (< md) -->
                <div class="divide-y divide-[#F1F5F9]">
                @for (cat of visibleCategories(); track cat.id) {
                  <div class="py-3.5 space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <p class="font-bold text-sm text-[#0F172A]">{{ cat.name }}</p>
                        <p class="text-[11px] text-[#64748B]">
                          <span class="font-mono font-semibold text-[#0755FF]">{{ cat.discipline }}</span> · {{ cat.matchFormat }} · {{ cat.gender }} · {{ cat.ageGroup }}
                        </p>
                      </div>
                      <app-tos-status-badge [label]="cat.status" [tone]="cat.status === 'ACTIVE' ? 'success' : 'warning'" />
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span class="font-semibold tabular-nums">
                        {{ cat.entryFeeMinor === 0 ? 'FREE' : cat.currency + ' ' + (cat.entryFeeMinor / 100).toFixed(0) }} · {{ cat.registeredCount }} / {{ cat.maxEntries }} filled
                      </span>
                      <div class="flex flex-wrap gap-2">
                        @if (cat.status === 'CLOSED') {
                          <button type="button" class="tos-btn-secondary !min-h-[44px] px-3 text-xs text-emerald-700 cursor-pointer" (click)="reopenCategory(cat)">
                            Reopen
                          </button>
                        }
                        <button type="button" class="tos-btn-secondary !min-h-[44px] px-3 text-xs text-[#0755FF] cursor-pointer" (click)="editCategory(cat)">
                          Edit
                        </button>
                        @if (cat.status !== 'ARCHIVED') {
                          <button type="button" class="tos-btn-secondary !min-h-[44px] px-3 text-xs text-amber-700 cursor-pointer" (click)="deactivateCategory(cat)">
                            Archive
                          </button>
                        }
                        <button type="button" class="tos-btn-secondary !min-h-[44px] px-3 text-xs text-[#DC2626] cursor-pointer" (click)="deleteCategory(cat.id)">
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                }
                </div>
              } @else {
                <!-- Tablet & Desktop Table (>= md) -->
                <div class="overflow-x-auto">
                  <table class="w-full text-sm text-left">
                  <thead class="text-xs uppercase text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th class="py-2.5 pr-3">Category</th>
                      <th class="py-2.5 px-2">Disc</th>
                      <th class="py-2.5 px-2">Format</th>
                      <th class="py-2.5 px-2">Fee</th>
                      <th class="py-2.5 px-2">Max</th>
                      <th class="py-2.5 px-2">Status</th>
                      <th class="py-2.5 pl-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[#F1F5F9]">
                    @for (cat of visibleCategories(); track cat.id) {
                      <tr class="hover:bg-[#F8FAFC]">
                        <td class="py-3 pr-3">
                          <p class="font-semibold text-[#0F172A]">{{ cat.name }}</p>
                          <p class="text-[11px] text-[#64748B]">
                            {{ cat.gender }} · {{ cat.ageGroup }}
                            @if (cat.subcategory) {
                              · <span class="text-[#0755FF] font-semibold">{{ cat.subcategory }}</span>
                            }
                            · Best of {{ cat.rules.bestOfGames }}×{{ cat.rules.pointsToWin }}
                          </p>
                        </td>
                        <td class="py-3 px-2 font-mono text-xs text-[#0755FF] font-semibold">{{ cat.discipline }}</td>
                        <td class="py-3 px-2 text-xs text-[#334155]">{{ cat.matchFormat }}</td>
                        <td class="py-3 px-2 text-xs font-semibold tabular-nums">
                          @if (cat.entryFeeMinor === 0) {
                            <span class="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">FREE</span>
                          } @else {
                            {{ cat.currency }} {{ (cat.entryFeeMinor / 100).toFixed(0) }}
                          }
                        </td>
                        <td class="py-3 px-2 text-xs tabular-nums">{{ cat.registeredCount }} / {{ cat.maxEntries }}</td>
                        <td class="py-3 px-2">
                          <app-tos-status-badge [label]="cat.status" [tone]="cat.status === 'ACTIVE' ? 'success' : 'warning'" />
                        </td>
                        <td class="py-3 pl-2 text-right space-x-2">
                          @if (cat.status === 'CLOSED') {
                            <button type="button" class="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer" (click)="reopenCategory(cat)">
                              Reopen
                            </button>
                          }
                          <button type="button" class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer" (click)="editCategory(cat)">
                            Edit
                          </button>
                          @if (cat.status !== 'ARCHIVED') {
                            <button type="button" class="text-xs font-semibold text-amber-700 hover:underline cursor-pointer" (click)="deactivateCategory(cat)">
                              Archive
                            </button>
                          }
                          <button type="button" class="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer" (click)="deleteCategory(cat.id)">
                            Delete
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              }
            </section>

            <!-- Right Add / Edit Drawer Panel matching 009 (4 cols) -->
            <section class="min-w-0 lg:col-span-4 tos-card p-5 space-y-4">
              <h2 class="text-base font-bold text-[#0F172A]">{{ editingId() ? 'Edit Category' : 'Add Category' }}</h2>

              <form [formGroup]="editorForm" (ngSubmit)="saveCategory()" class="space-y-3">
                <div>
                  <label for="cat-name" class="block text-xs font-semibold text-[#334155] mb-1">Category Name *</label>
                  <input id="cat-name" type="text" class="tos-input" formControlName="name" placeholder="Men's Singles (U19)" />
                </div>
                <div>
                  <label for="cat-subcat" class="block text-xs font-semibold text-[#334155] mb-1">Subcategory / Division (optional)</label>
                  <input id="cat-subcat" type="text" class="tos-input" formControlName="subcategory" placeholder="e.g. Engineering Dept, Tier-1, Div A" />
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label for="cat-disc" class="block text-xs font-semibold text-[#334155] mb-1">Discipline *</label>
                    <select id="cat-disc" class="tos-input" formControlName="discipline" (change)="onDiscChange()">
                      <option value="MS">MS</option>
                      <option value="WS">WS</option>
                      <option value="MD">MD</option>
                      <option value="WD">WD</option>
                      <option value="XD">XD</option>
                      <option value="BS">BS (Boys Singles)</option>
                      <option value="GS">GS (Girls Singles)</option>
                      <option value="WR">WR (Veterans 45+ Singles)</option>
                      <option value="WRD">WRD (Veterans Doubles 45+)</option>
                      <option value="WRXD">WRXD (Veterans Mixed Doubles 45+)</option>
                      <option value="CUSTOM">Custom / Org-Specific…</option>
                    </select>
                    @if (editorForm.controls.discipline.value === 'CUSTOM') {
                      <input type="text" class="tos-input mt-1.5 font-mono" [(ngModel)]="customDisciplineCode" [ngModelOptions]="{ standalone: true }" placeholder="e.g. EMP_SINGLES" aria-label="Custom Discipline Code" />
                    }
                  </div>
                  <div>
                    <label for="cat-fmt" class="block text-xs font-semibold text-[#334155] mb-1">Match Format</label>
                    <select id="cat-fmt" class="tos-input" formControlName="matchFormat">
                      <option value="SINGLES">Singles</option>
                      <option value="DOUBLES">Doubles</option>
                    </select>
                  </div>
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label for="cat-gender" class="block text-xs font-semibold text-[#334155] mb-1">Gender</label>
                    <select id="cat-gender" class="tos-input" formControlName="gender">
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="MIXED">Mixed</option>
                      <option value="OPEN">Open (Any)</option>
                    </select>
                  </div>
                  <div>
                    <label for="cat-age" class="block text-xs font-semibold text-[#334155] mb-1">Age Group / Cohort</label>
                    <select id="cat-age" class="tos-input" formControlName="ageGroup">
                      <option value="OPEN">Open (18+)</option>
                      <option value="WEIGHT_RUNNER">Veterans (Age &gt; 45)</option>
                      <option value="U19">Under 19</option>
                      <option value="U17">Under 17</option>
                      <option value="U15">Under 15</option>
                      <option value="U13">Under 13</option>
                      <option value="CUSTOM">Custom Criteria…</option>
                    </select>
                    @if (editorForm.controls.ageGroup.value === 'CUSTOM') {
                      <input type="text" class="tos-input mt-1.5" [(ngModel)]="customAgeGroupText" [ngModelOptions]="{ standalone: true }" placeholder="e.g. Employee 35+ / Dept" aria-label="Custom Age Group" />
                    }
                  </div>
                </div>

                <!-- Custom Eligibility Criteria -->
                <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs">
                  <p class="font-bold text-[#0F172A]">Custom Eligibility Criteria (optional)</p>
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label for="cat-min-age" class="block text-[11px] font-semibold text-[#475569] mb-0.5">Min Age</label>
                      <input id="cat-min-age" type="number" min="0" class="tos-input" [(ngModel)]="eligMinAge" [ngModelOptions]="{ standalone: true }" placeholder="Any" />
                    </div>
                    <div>
                      <label for="cat-max-age" class="block text-[11px] font-semibold text-[#475569] mb-0.5">Max Age</label>
                      <input id="cat-max-age" type="number" min="0" class="tos-input" [(ngModel)]="eligMaxAge" [ngModelOptions]="{ standalone: true }" placeholder="Any" />
                    </div>
                  </div>
                  <div>
                    <label for="cat-elig-note" class="block text-[11px] font-semibold text-[#475569] mb-0.5">Eligibility Note / Custom Rule</label>
                    <input id="cat-elig-note" type="text" class="tos-input" [(ngModel)]="eligNote" [ngModelOptions]="{ standalone: true }" placeholder="e.g. Full-time employees only" />
                  </div>
                </div>

                <app-custom-fields-editor
                  title="Category Custom Fields"
                  idPrefix="cat_cf"
                  [jsonValue]="categoryCustomFieldsJson"
                  (jsonValueChange)="categoryCustomFieldsJson = $event"
                />
                <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 flex items-center justify-between gap-2">
                  <label for="cat-free" class="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                    <input id="cat-free" type="checkbox" [checked]="editorForm.controls.feeInr.value === 0" (change)="toggleFreeEntry($event)" />
                    <span>Free Match / No Entry Fee (&#8377;0)</span>
                  </label>
                  @if (editorForm.controls.feeInr.value === 0) {
                    <span class="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">FREE</span>
                  }
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label for="cat-fee" class="block text-xs font-semibold text-[#334155] mb-1">Entry Fee (INR)</label>
                    <input id="cat-fee" type="number" min="0" class="tos-input" formControlName="feeInr" />
                  </div>
                  <div>
                    <label for="cat-max" class="block text-xs font-semibold text-[#334155] mb-1">Max Entries *</label>
                    <input id="cat-max" type="number" min="2" class="tos-input" formControlName="maxEntries" />
                  </div>
                </div>
                <div>
                  <label for="cat-status" class="block text-xs font-semibold text-[#334155] mb-1">Status</label>
                  <select id="cat-status" class="tos-input" formControlName="status">
                    <option value="ACTIVE">Active</option>
                    <option value="DRAFT">Draft</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </div>

                <div class="flex gap-2 pt-2">
                  @if (editingId()) {
                    <button type="button" class="tos-btn-secondary flex-1 justify-center" (click)="resetEditor()">Cancel</button>
                  }
                  <button type="submit" class="tos-btn-primary flex-1 justify-center" [disabled]="editorForm.invalid">
                    Save Category
                  </button>
                </div>
              </form>
            </section>
          </div>
        }
      </div>
    </app-admin-layout>
  `,
})
export class TournamentCategoriesPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly viewport = inject(ViewportService);
  private readonly api = inject(TournamentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly tournament = signal<TournamentDetailDto | null>(null);
  protected readonly categories = computed(() => this.tournament()?.categories ?? []);
  protected readonly formatFilter = signal<string>('ALL');
  protected readonly editingId = signal<string | null>(null);
  protected searchText = '';
  protected customDisciplineCode = '';
  protected customAgeGroupText = '';
  protected eligMinAge: number | null = null;
  protected eligMaxAge: number | null = null;
  protected eligNote = '';
  protected categoryCustomFieldsJson: string | null = null;

  protected readonly editorForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(140)]],
    subcategory: [''],
    discipline: ['MS', Validators.required],
    matchFormat: ['SINGLES', Validators.required],
    gender: ['MALE', Validators.required],
    ageGroup: ['OPEN', Validators.required],
    drawFormat: ['KNOCKOUT', Validators.required],
    maxEntries: [32, [Validators.required, Validators.min(2)]],
    feeInr: [499, [Validators.required, Validators.min(0)]],
    status: ['ACTIVE', Validators.required],
  });

  protected readonly activeCount = computed(() => this.categories().filter((c) => c.status === 'ACTIVE').length);
  protected readonly draftCount = computed(() => this.categories().filter((c) => c.status === 'DRAFT').length);
  protected readonly closedCount = computed(() => this.categories().filter((c) => c.status === 'CLOSED').length);
  protected readonly singlesCount = computed(() => this.categories().filter((c) => c.matchFormat === 'SINGLES').length);
  protected readonly doublesCount = computed(() => this.categories().filter((c) => c.matchFormat === 'DOUBLES').length);

  protected readonly visibleCategories = computed(() => {
    const f = this.formatFilter();
    const q = this.searchText.trim().toLowerCase();
    return this.categories().filter((c) => {
      const matchFmt = f === 'ALL' || c.matchFormat === f;
      const matchQ = !q || c.name.toLowerCase().includes(q) || c.discipline.toLowerCase().includes(q);
      return matchFmt && matchQ;
    });
  });

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.route.snapshot.paramMap.get('id');
    if (orgId && id) {
      this.api.getTournament(orgId, id).subscribe((t) => this.tournament.set(t));
    }
  }

  protected onDiscChange(): void {
    const disc = this.editorForm.controls.discipline.value;
    if (disc === 'WR') {
      this.editorForm.patchValue({
        matchFormat: 'SINGLES',
        gender: 'MIXED',
        ageGroup: 'WEIGHT_RUNNER',
      });
      return;
    }
    if (disc === 'WRD') {
      this.editorForm.patchValue({
        matchFormat: 'DOUBLES',
        gender: 'OPEN',
        ageGroup: 'WEIGHT_RUNNER',
      });
      return;
    }
    if (disc === 'WRXD') {
      this.editorForm.patchValue({
        matchFormat: 'DOUBLES',
        gender: 'MIXED',
        ageGroup: 'WEIGHT_RUNNER',
      });
      return;
    }
    this.editorForm.patchValue({
      matchFormat: disc === 'MD' || disc === 'WD' || disc === 'XD' ? 'DOUBLES' : 'SINGLES',
      gender: disc.startsWith('W') || disc.startsWith('G') ? 'FEMALE' : disc === 'XD' ? 'MIXED' : 'MALE',
    });
  }

  protected toggleFreeEntry(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.editorForm.patchValue({ feeInr: checked ? 0 : 499 });
  }

  protected editCategory(cat: CategoryDto): void {
    this.editingId.set(cat.id);
    const knownDiscs = ['MS', 'WS', 'MD', 'WD', 'XD', 'BS', 'GS', 'WR', 'WRD', 'WRXD'];
    const isCustomDisc = !knownDiscs.includes(cat.discipline);
    this.customDisciplineCode = isCustomDisc ? cat.discipline : '';
    const knownAges = ['OPEN', 'WEIGHT_RUNNER', 'U19', 'U17', 'U15', 'U13'];
    const isCustomAge = !knownAges.includes(cat.ageGroup);
    this.customAgeGroupText = isCustomAge ? cat.ageGroup : '';
    this.categoryCustomFieldsJson = cat.customFieldsJson ?? null;
    this.parseEligibilityRules(cat.eligibilityRulesJson ?? null);

    this.editorForm.patchValue({
      name: cat.name,
      subcategory: cat.subcategory ?? '',
      discipline: isCustomDisc ? 'CUSTOM' : cat.discipline,
      matchFormat: cat.matchFormat,
      gender: cat.gender,
      ageGroup: isCustomAge ? 'CUSTOM' : cat.ageGroup,
      drawFormat: cat.drawFormat,
      maxEntries: cat.maxEntries,
      feeInr: Math.round(cat.entryFeeMinor / 100),
      status: cat.status,
    });
  }

  protected resetEditor(): void {
    this.editingId.set(null);
    this.customDisciplineCode = '';
    this.customAgeGroupText = '';
    this.eligMinAge = null;
    this.eligMaxAge = null;
    this.eligNote = '';
    this.categoryCustomFieldsJson = null;
    this.editorForm.reset({
      name: '',
      subcategory: '',
      discipline: 'MS',
      matchFormat: 'SINGLES',
      gender: 'MALE',
      ageGroup: 'OPEN',
      drawFormat: 'KNOCKOUT',
      maxEntries: 32,
      feeInr: 499,
      status: 'ACTIVE',
    });
  }

  protected saveCategory(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tournamentId = this.tournament()?.id;
    if (!orgId || !tournamentId || this.editorForm.invalid) {
      return;
    }
    const v = this.editorForm.getRawValue();
    const discipline = v.discipline === 'CUSTOM'
      ? (this.customDisciplineCode.trim().toUpperCase() || 'CUSTOM')
      : v.discipline;
    const ageGroup = v.ageGroup === 'CUSTOM'
      ? (this.customAgeGroupText.trim().toUpperCase() || 'OPEN')
      : v.ageGroup;
    const payload = {
      name: v.name.trim(),
      subcategory: v.subcategory.trim() || null,
      discipline,
      matchFormat: v.matchFormat,
      gender: v.gender,
      ageGroup,
      eligibilityRulesJson: this.buildEligibilityJson(),
      customFieldsJson: this.categoryCustomFieldsJson,
      drawFormat: v.drawFormat,
      maxEntries: v.maxEntries,
      status: v.status,
      entryFeeMinor: Math.max(0, Math.round((v.feeInr || 0) * 100)),
      currency: 'INR',
    };
    const editId = this.editingId();
    const targetName = v.name.trim().toLowerCase();
    const targetSub = (v.subcategory ?? '').trim().toUpperCase();
    const targetFee = Math.max(0, Math.round((v.feeInr || 0) * 100));
    const dup = this.categories().find((c) => {
      if (editId && c.id === editId) return false;
      if (c.status === 'INACTIVE' || c.status === 'ARCHIVED') return false;
      if (c.name.trim().toLowerCase() === targetName) return true;
      if (discipline !== 'CUSTOM' && discipline !== 'OTHER') {
        return c.discipline === discipline && c.matchFormat === v.matchFormat
          && c.gender === v.gender && c.ageGroup === ageGroup
          && (c.subcategory ?? '').trim().toUpperCase() === targetSub
          && c.entryFeeMinor === targetFee;
      }
      return false;
    });
    if (dup) {
      this.toast.show({
        title: `Duplicate category prevented: '${dup.name}' already exists in this tournament.`,
        tone: 'warning',
      });
      return;
    }

    const obs = editId
      ? this.api.updateCategory(orgId, tournamentId, editId, payload)
      : this.api.createCategory(orgId, tournamentId, payload);
    obs.subscribe({
      next: () => {
        this.toast.show({ title: editId ? 'Category updated.' : 'Category created.', tone: 'success' });
        this.resetEditor();
        this.reload();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to save category.', tone: 'error' }),
    });
  }

  protected reopenCategory(cat: CategoryDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tournamentId = this.tournament()?.id;
    if (!orgId || !tournamentId) return;
    this.api
      .updateCategory(orgId, tournamentId, cat.id, {
        name: cat.name,
        discipline: cat.discipline,
        matchFormat: cat.matchFormat,
        gender: cat.gender,
        ageGroup: cat.ageGroup,
        drawFormat: cat.drawFormat,
        maxEntries: cat.maxEntries,
        entryFeeMinor: cat.entryFeeMinor,
        currency: cat.currency,
        status: 'ACTIVE',
      })
      .subscribe({
        next: () => {
          this.toast.show({ title: `${cat.name} reopened for registration.`, tone: 'success' });
          this.reload();
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to reopen category.', tone: 'error' }),
      });
  }

  protected deactivateCategory(cat: CategoryDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tournamentId = this.tournament()?.id;
    if (!orgId || !tournamentId) return;
    this.api.deactivateCategory(orgId, tournamentId, cat.id).subscribe({
      next: () => {
        this.toast.show({ title: `${cat.name} archived safely (existing records preserved).`, tone: 'info' });
        this.reload();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to archive category.', tone: 'error' }),
    });
  }

  protected deleteCategory(categoryId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tournamentId = this.tournament()?.id;
    if (!orgId || !tournamentId) return;
    this.api.deleteCategory(orgId, tournamentId, categoryId).subscribe({
      next: () => {
        this.toast.show({ title: 'Category deleted.', tone: 'success' });
        this.reload();
      },
      error: (err) =>
        this.toast.show({
          title: err?.error?.detail ?? 'Category has operational data and cannot be deleted. Use Archive instead.',
          tone: 'warning',
        }),
    });
  }

  private buildEligibilityJson(): string | null {
    const obj: Record<string, unknown> = {};
    if (this.eligMinAge !== null && !Number.isNaN(Number(this.eligMinAge))) {
      obj['minAge'] = Number(this.eligMinAge);
    }
    if (this.eligMaxAge !== null && !Number.isNaN(Number(this.eligMaxAge))) {
      obj['maxAge'] = Number(this.eligMaxAge);
    }
    if (this.eligNote.trim()) {
      obj['customNote'] = this.eligNote.trim();
    }
    return Object.keys(obj).length > 0 ? JSON.stringify(obj) : null;
  }

  private parseEligibilityRules(raw: string | null): void {
    this.eligMinAge = null;
    this.eligMaxAge = null;
    this.eligNote = '';
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (typeof parsed['minAge'] === 'number') this.eligMinAge = parsed['minAge'];
      if (typeof parsed['maxAge'] === 'number') this.eligMaxAge = parsed['maxAge'];
      if (typeof parsed['customNote'] === 'string') this.eligNote = parsed['customNote'];
    } catch {
      // Ignore malformed legacy JSON
    }
  }
}
