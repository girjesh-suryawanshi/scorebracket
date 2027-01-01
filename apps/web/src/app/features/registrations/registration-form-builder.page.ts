import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  CustomValueInput,
  DynamicFieldType,
  DynamicFormFieldDto,
  PlayerRegistrationService,
} from '../../core/players/player-registration.service';
import { CategoryDto, TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { DynamicFormFieldsRendererComponent } from '../../shared/ui/dynamic-form-fields-renderer.component';
import { MaDragDropFormStudioComponent } from '../../shared/ui/ma-drag-drop-form-studio.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-registration-form-builder-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    DynamicFormFieldsRendererComponent,
    MaDragDropFormStudioComponent,
    TosStatusBadgeComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Registration Form Builder"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (tournament(); as t) {
        <div class="max-w-7xl mx-auto space-y-5">
          <div class="rounded-2xl bg-gradient-to-r from-[#06182F] to-[#0B346D] text-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-xs text-[#00DCE5] font-semibold">{{ t.name }}</p>
              <h1 class="text-2xl font-bold">Dynamic Player Registration Form Builder</h1>
              <p class="text-xs text-slate-300">Add, edit, remove, reorder &amp; preview custom fields per tournament or category.</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="rounded-lg bg-[#00DCE5] text-[#06182F] px-3.5 py-2 text-xs font-bold cursor-pointer"
                (click)="previewMode.set(!previewMode())"
              >
                {{ previewMode() ? '← Back to Builder' : '👁 Live Form Preview' }}
              </button>
              <a [routerLink]="['/app/tournaments', t.id, 'registrations']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white">
                Registrations →
              </a>
              <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white">
                ← Overview
              </a>
            </div>
          </div>

          <div class="tos-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-3">
              <label for="fb-scope" class="text-xs font-bold text-[#334155]">Form Scope:</label>
              <select
                id="fb-scope"
                [(ngModel)]="scopeCategoryId"
                (ngModelChange)="loadFields()"
                class="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold"
              >
                <option value="">All Categories (Tournament Default)</option>
                @for (c of categories(); track c.id) {
                  <option [value]="c.id">{{ c.name }} ({{ c.discipline }})</option>
                }
              </select>
            </div>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer"
                (click)="applySuggestedTemplate('MERGE')"
                [disabled]="busy()"
              >
                ✨ Apply Suggested Pack ({{ tournament()?.level }} / {{ tournament()?.tournamentType }})
              </button>
              <button
                type="button"
                class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer"
                (click)="applyCorporateTemplate()"
                [disabled]="busy()"
              >
                + Load Employee Tournament Fields Pack
              </button>
            </div>
          </div>

          @if (!previewMode()) {
            <app-ma-drag-drop-form-studio
              [orgId]="t.organizationId"
              [tournamentId]="t.id"
              [categoryId]="scopeCategoryId || null"
              [level]="t.level"
              [tournamentType]="t.tournamentType"
              [fields]="fields()"
              [showPreviewToggle]="false"
              (fieldsChange)="loadFields()"
            />
          }

          @if (previewMode()) {
            <section class="tos-card p-6 max-w-2xl mx-auto space-y-4">
              <div class="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <div>
                  <h2 class="text-lg font-bold text-[#0F172A]">Form Preview</h2>
                  <p class="text-xs text-[#64748B]">How players see the form before publishing ({{ visiblePreviewFields().length }} custom fields).</p>
                </div>
                <app-tos-status-badge label="PREVIEW MODE" tone="info" />
              </div>

              <div class="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#475569]">
                Standard player identity fields (Full Name, Email, Mobile Number, Date of Birth, Gender, Club/Org) appear automatically above your custom fields.
              </div>

              @if (visiblePreviewFields().length === 0) {
                <p class="text-xs text-[#64748B]">No active custom fields configured yet for this scope.</p>
              } @else {
                <app-dynamic-form-fields-renderer
                  [fields]="visiblePreviewFields()"
                  [values]="previewValues"
                  (valuesChange)="previewValues = $event"
                  [previewOnly]="true"
                  idPrefix="prev_"
                />
              }
            </section>
          } @else {
            <div class="grid gap-5 lg:grid-cols-12 items-start">
              <!-- Left Configured Fields List (7 cols) -->
              <section class="min-w-0 lg:col-span-7 tos-card p-5 space-y-4">
                <div class="flex items-center justify-between">
                  <h2 class="text-base font-bold text-[#0F172A]">Configured Custom Fields ({{ fields().length }})</h2>
                  <button type="button" class="tos-btn-primary text-xs px-3 py-1.5 cursor-pointer" (click)="resetEditor()">
                    + New Field
                  </button>
                </div>

                @if (fields().length === 0) {
                  <div class="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center space-y-2">
                    <p class="text-sm font-semibold text-[#0F172A]">No custom registration fields yet</p>
                    <p class="text-xs text-[#64748B]">Create organization-specific fields like Employee Number, Department, Designation, Place of Posting, or Photo Upload.</p>
                  </div>
                } @else {
                  <ul class="space-y-2">
                    @for (f of fields(); track f.id; let idx = $index) {
                      <li class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div class="space-y-0.5 min-w-0">
                          <div class="flex flex-wrap items-center gap-2">
                            <span class="font-bold text-sm text-[#0F172A]">{{ f.label }}</span>
                            @if (f.required) {
                              <app-tos-status-badge label="REQUIRED" tone="warning" />
                            }
                            @if (!f.active) {
                              <app-tos-status-badge label="HIDDEN" tone="neutral" />
                            }
                            @if (f.categoryId) {
                              <app-tos-status-badge [label]="categoryName(f.categoryId)" tone="info" />
                            }
                          </div>
                          <p class="text-[11px] font-mono text-[#64748B]">
                            key: {{ f.fieldKey }} · type: {{ f.fieldType }}
                          </p>
                        </div>

                        <div class="flex items-center gap-1.5">
                          <button type="button" class="rounded bg-white border border-[#CBD5E1] px-2 py-1 text-xs font-bold cursor-pointer" [disabled]="idx === 0" (click)="moveField(idx, -1)" title="Move Up">↑</button>
                          <button type="button" class="rounded bg-white border border-[#CBD5E1] px-2 py-1 text-xs font-bold cursor-pointer" [disabled]="idx === fields().length - 1" (click)="moveField(idx, 1)" title="Move Down">↓</button>
                          <button type="button" class="tos-btn-secondary text-xs px-2.5 py-1 cursor-pointer" (click)="editField(f)">Edit</button>
                          <button type="button" class="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#B91C1C] cursor-pointer" (click)="removeField(f.id)">Delete</button>
                        </div>
                      </li>
                    }
                  </ul>
                }
              </section>

              <!-- Right Field Editor Panel (5 cols) -->
              <section class="min-w-0 lg:col-span-5 tos-card p-5 space-y-3.5">
                <h2 class="text-base font-bold text-[#0F172A]">{{ editingFieldId() ? 'Edit Field' : 'Add Registration Field' }}</h2>

                <div class="space-y-3 text-xs">
                  <div>
                    <label for="f-label" class="block font-semibold text-[#334155] mb-1">Field Label *</label>
                    <input id="f-label" type="text" [(ngModel)]="form.label" class="tos-input" placeholder="e.g. Employee Number" />
                  </div>
                  <div class="grid grid-cols-2 gap-3">
                    <div>
                      <label for="f-type" class="block font-semibold text-[#334155] mb-1">Field Type *</label>
                      <select id="f-type" [(ngModel)]="form.fieldType" class="tos-input">
                        <option value="TEXT">Text Input (e.g. Employee ID)</option>
                        <option value="NUMBER">Number Input (e.g. Jersey Size)</option>
                        <option value="EMAIL">Email Address (e.g. Work Email)</option>
                        <option value="PHONE">Mobile Number (e.g. +91 9876543210)</option>
                        <option value="DATE">Date Picker (e.g. Joining Date)</option>
                        <option value="DROPDOWN">Dropdown / Select (Choose 1)</option>
                        <option value="RADIO">Radio Buttons (Quick Options)</option>
                        <option value="CHECKBOX">Checkbox (Consent / Yes-No)</option>
                        <option value="TEXTAREA">Long Text Area (e.g. Medical Note)</option>
                        <option value="FILE">File Upload (PDF / Document)</option>
                        <option value="IMAGE">Image Upload (Player Photo / ID)</option>
                      </select>
                      <p class="text-[10px] text-[#64748B] mt-1">{{ fieldTypeHint(form.fieldType) }}</p>
                    </div>
                    <div>
                      <label for="f-key" class="block font-semibold text-[#334155] mb-1">Field Key (auto if empty)</label>
                      <input id="f-key" type="text" [(ngModel)]="form.fieldKey" class="tos-input font-mono" placeholder="employee_number" />
                    </div>
                  </div>
                  <div>
                    <label for="f-cat" class="block font-semibold text-[#334155] mb-1">Apply to Category (optional)</label>
                    <select id="f-cat" [(ngModel)]="form.categoryId" class="tos-input">
                      <option value="">All Categories (Tournament-Wide)</option>
                      @for (c of categories(); track c.id) {
                        <option [value]="c.id">{{ c.name }} Only</option>
                      }
                    </select>
                  </div>

                  @if (form.fieldType === 'DROPDOWN' || form.fieldType === 'RADIO') {
                    <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                      <div class="flex items-center justify-between gap-2">
                        <label for="f-new-opt" class="font-semibold text-[#334155]">Options List *</label>
                        <span class="text-[10px] text-[#64748B]">Players pick 1 option</span>
                      </div>
                      <div class="flex gap-1.5">
                        <input
                          id="f-new-opt"
                          type="text"
                          [(ngModel)]="newOptionText"
                          (keyup.enter)="addOptionItem()"
                          class="tos-input flex-1"
                          placeholder="Add option (e.g. Engineering)"
                        />
                        <button type="button" class="tos-btn-secondary !min-h-[34px] px-3 text-xs cursor-pointer" (click)="addOptionItem()">
                          + Add
                        </button>
                      </div>
                      @if (optionItems.length > 0) {
                        <ul class="space-y-1">
                          @for (opt of optionItems; track $index; let oi = $index) {
                            <li class="flex items-center gap-1.5 rounded bg-white border border-[#E2E8F0] px-2 py-1">
                              <input
                                type="text"
                                [ngModel]="opt"
                                (ngModelChange)="updateOptionItem(oi, $event)"
                                class="flex-1 text-xs border-0 bg-transparent focus:outline-none"
                                [attr.aria-label]="'Option ' + (oi + 1)"
                              />
                              <button type="button" class="text-[11px] px-1 text-[#475569] cursor-pointer" [disabled]="oi === 0" (click)="moveOptionItem(oi, -1)" title="Up">↑</button>
                              <button type="button" class="text-[11px] px-1 text-[#475569] cursor-pointer" [disabled]="oi === optionItems.length - 1" (click)="moveOptionItem(oi, 1)" title="Down">↓</button>
                              <button type="button" class="text-[11px] px-1 font-bold text-[#DC2626] cursor-pointer" (click)="removeOptionItem(oi)" title="Remove">✕</button>
                            </li>
                          }
                        </ul>
                      }
                      <input
                        id="f-opts"
                        type="text"
                        [(ngModel)]="form.optionsText"
                        (ngModelChange)="syncOptionItemsFromText()"
                        class="tos-input text-[11px]"
                        placeholder="Or quick comma-separated: Engineering, Operations, HR"
                      />
                    </div>
                  }

                  <div class="grid grid-cols-2 gap-3">
                    <div>
                      <label for="f-ph" class="block font-semibold text-[#334155] mb-1">Placeholder</label>
                      <input id="f-ph" type="text" [(ngModel)]="form.placeholder" class="tos-input" placeholder="Optional placeholder" />
                    </div>
                    <div>
                      <label for="f-help" class="block font-semibold text-[#334155] mb-1">Help Text</label>
                      <input id="f-help" type="text" [(ngModel)]="form.helpText" class="tos-input" placeholder="Optional hint" />
                    </div>
                  </div>

                  <!-- Validation Controls -->
                  <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                    <p class="font-bold text-[#0F172A]">Validation Rules (optional)</p>
                    @if (form.fieldType === 'NUMBER') {
                      <div class="grid grid-cols-2 gap-2">
                        <input type="number" [(ngModel)]="form.minVal" class="tos-input" placeholder="Min value" aria-label="Minimum value" />
                        <input type="number" [(ngModel)]="form.maxVal" class="tos-input" placeholder="Max value" aria-label="Maximum value" />
                      </div>
                    } @else if (form.fieldType === 'FILE' || form.fieldType === 'IMAGE') {
                      <div>
                        <label for="f-mb" class="block text-[11px] font-semibold text-[#475569] mb-1">Max File Size (MB, max 10)</label>
                        <input id="f-mb" type="number" min="1" max="10" [(ngModel)]="form.maxFileMb" class="tos-input" />
                      </div>
                    } @else if (form.fieldType === 'TEXT' || form.fieldType === 'TEXTAREA' || form.fieldType === 'EMAIL' || form.fieldType === 'PHONE') {
                      <div class="grid grid-cols-2 gap-2">
                        <input type="number" min="0" [(ngModel)]="form.minLength" class="tos-input" placeholder="Min length" aria-label="Minimum length" />
                        <input type="number" min="1" [(ngModel)]="form.maxLength" class="tos-input" placeholder="Max length" aria-label="Maximum length" />
                      </div>
                      <input type="text" [(ngModel)]="form.pattern" class="tos-input font-mono" placeholder="Regex pattern (e.g. ^EMP-[0-9]+$)" aria-label="Regex pattern" />
                      <input type="text" [(ngModel)]="form.patternMessage" class="tos-input" placeholder="Custom regex error message" aria-label="Regex error message" />
                    }
                  </div>

                  <div class="flex items-center justify-between pt-1">
                    <label class="inline-flex items-center gap-2 font-semibold text-[#0F172A] cursor-pointer">
                      <input type="checkbox" [(ngModel)]="form.required" />
                      <span>Mandatory field</span>
                    </label>
                    <label class="inline-flex items-center gap-2 font-semibold text-[#0F172A] cursor-pointer">
                      <input type="checkbox" [(ngModel)]="form.active" />
                      <span>Active on form</span>
                    </label>
                  </div>

                  <div class="flex gap-2 pt-2">
                    @if (editingFieldId()) {
                      <button type="button" class="tos-btn-secondary flex-1 justify-center cursor-pointer" (click)="resetEditor()">Cancel</button>
                    }
                    <button type="button" class="tos-btn-primary flex-1 justify-center cursor-pointer" (click)="saveField()" [disabled]="busy()">
                      {{ editingFieldId() ? 'Update Field' : 'Add Field' }}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          }
        </div>
      }
    </app-admin-layout>
  `,
})
export class RegistrationFormBuilderPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly regApi = inject(PlayerRegistrationService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(TosToastService);

  protected readonly tournament = signal<TournamentDetailDto | null>(null);
  protected readonly categories = computed<CategoryDto[]>(() => this.tournament()?.categories ?? []);
  protected readonly fields = signal<DynamicFormFieldDto[]>([]);
  protected readonly editingFieldId = signal<string | null>(null);
  protected readonly previewMode = signal(false);
  protected readonly busy = signal(false);

  protected scopeCategoryId = '';
  protected previewValues: Record<string, CustomValueInput> = {};
  protected newOptionText = '';
  protected optionItems: string[] = [];

  protected form = {
    categoryId: '',
    fieldKey: '',
    label: '',
    fieldType: 'TEXT' as DynamicFieldType,
    placeholder: '',
    helpText: '',
    optionsText: '',
    required: false,
    active: true,
    minVal: null as number | null,
    maxVal: null as number | null,
    minLength: null as number | null,
    maxLength: null as number | null,
    pattern: '',
    patternMessage: '',
    maxFileMb: 5 as number | null,
  };

  protected readonly visiblePreviewFields = computed(() =>
    this.fields().filter((f) => f.active),
  );

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.tourneyApi.getTournament(orgId, tid).subscribe((t) => this.tournament.set(t));
    this.loadFields();
  }

  protected loadFields(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (!orgId || !tid) return;
    this.regApi.listFormFields(orgId, tid, this.scopeCategoryId, true).subscribe((list) => {
      this.fields.set(list);
    });
  }

  protected categoryName(catId: string): string {
    return this.categories().find((c) => c.id === catId)?.name ?? 'Category';
  }

  protected editField(f: DynamicFormFieldDto): void {
    this.editingFieldId.set(f.id);
    const rules = this.parseRules(f.validationJson);
    const opts = this.parseOptions(f.optionsJson);
    this.optionItems = [...opts];
    this.newOptionText = '';
    this.form = {
      categoryId: f.categoryId ?? '',
      fieldKey: f.fieldKey,
      label: f.label,
      fieldType: (f.fieldType as DynamicFieldType) || 'TEXT',
      placeholder: f.placeholder ?? '',
      helpText: f.helpText ?? '',
      optionsText: opts.join(', '),
      required: f.required,
      active: f.active,
      minVal: typeof rules['min'] === 'number' ? rules['min'] : null,
      maxVal: typeof rules['max'] === 'number' ? rules['max'] : null,
      minLength: typeof rules['minLength'] === 'number' ? rules['minLength'] : null,
      maxLength: typeof rules['maxLength'] === 'number' ? rules['maxLength'] : null,
      pattern: typeof rules['pattern'] === 'string' ? rules['pattern'] : '',
      patternMessage: typeof rules['patternMessage'] === 'string' ? rules['patternMessage'] : '',
      maxFileMb: typeof rules['maxFileMb'] === 'number' ? rules['maxFileMb'] : 5,
    };
  }

  protected resetEditor(): void {
    this.editingFieldId.set(null);
    this.optionItems = [];
    this.newOptionText = '';
    this.form = {
      categoryId: this.scopeCategoryId,
      fieldKey: '',
      label: '',
      fieldType: 'TEXT',
      placeholder: '',
      helpText: '',
      optionsText: '',
      required: false,
      active: true,
      minVal: null,
      maxVal: null,
      minLength: null,
      maxLength: null,
      pattern: '',
      patternMessage: '',
      maxFileMb: 5,
    };
  }

  protected saveField(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid || !this.form.label.trim()) {
      this.toast.show({ title: 'Field label is required.', tone: 'warning' });
      return;
    }

    const options =
      this.form.fieldType === 'DROPDOWN' || this.form.fieldType === 'RADIO'
        ? (this.optionItems.length > 0
            ? this.optionItems.map((s) => s.trim()).filter(Boolean)
            : this.form.optionsText.split(',').map((s) => s.trim()).filter(Boolean))
        : [];
    if ((this.form.fieldType === 'DROPDOWN' || this.form.fieldType === 'RADIO') && options.length === 0) {
      this.toast.show({ title: 'Provide at least one option for this field.', tone: 'warning' });
      return;
    }

    const validation: Record<string, unknown> = {};
    if (this.form.fieldType === 'NUMBER') {
      if (this.form.minVal !== null) validation['min'] = Number(this.form.minVal);
      if (this.form.maxVal !== null) validation['max'] = Number(this.form.maxVal);
    } else if (this.form.fieldType === 'FILE' || this.form.fieldType === 'IMAGE') {
      if (this.form.maxFileMb !== null) validation['maxFileMb'] = Number(this.form.maxFileMb);
    } else if (this.form.fieldType === 'TEXT' || this.form.fieldType === 'TEXTAREA' || this.form.fieldType === 'EMAIL' || this.form.fieldType === 'PHONE') {
      if (this.form.minLength !== null) validation['minLength'] = Number(this.form.minLength);
      if (this.form.maxLength !== null) validation['maxLength'] = Number(this.form.maxLength);
      if (this.form.pattern.trim()) validation['pattern'] = this.form.pattern.trim();
      if (this.form.patternMessage.trim()) validation['patternMessage'] = this.form.patternMessage.trim();
    }

    const payload = {
      categoryId: this.form.categoryId || null,
      fieldKey: this.form.fieldKey.trim() || null,
      label: this.form.label.trim(),
      fieldType: this.form.fieldType,
      placeholder: this.form.placeholder.trim() || null,
      helpText: this.form.helpText.trim() || null,
      required: this.form.required,
      active: this.form.active,
      optionsJson: options.length > 0 ? JSON.stringify(options) : null,
      validationJson: Object.keys(validation).length > 0 ? JSON.stringify(validation) : null,
    };

    this.busy.set(true);
    const editId = this.editingFieldId();
    const obs = editId
      ? this.regApi.updateFormField(orgId, tid, editId, payload)
      : this.regApi.createFormField(orgId, tid, payload);
    obs.subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.show({ title: editId ? 'Field updated.' : 'Field added to form.', tone: 'success' });
        this.resetEditor();
        this.loadFields();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Could not save field.', tone: 'error' });
      },
    });
  }

  protected fieldTypeHint(type: string): string {
    switch (type) {
      case 'EMAIL': return 'Validates email syntax automatically (e.g. player@company.com).';
      case 'PHONE': return 'Collects mobile numbers (7-15 digits) with phone keypad on mobile.';
      case 'IMAGE': return 'Allows uploading PNG/JPG/WEBP images like Player Photo or ID Card.';
      case 'FILE': return 'Allows uploading PDF or document attachments.';
      case 'DROPDOWN': return 'Shows a single-select dropdown menu with your options.';
      case 'RADIO': return 'Displays clickable choice buttons side-by-side.';
      case 'CHECKBOX': return 'Adds a Yes/No consent or confirmation toggle.';
      case 'DATE': return 'Displays a calendar date picker.';
      case 'NUMBER': return 'Accepts numeric input with optional min/max range.';
      default: return 'Single-line or multi-line text with optional length/pattern rules.';
    }
  }

  protected addOptionItem(): void {
    const val = this.newOptionText.trim();
    if (!val) return;
    if (!this.optionItems.includes(val)) {
      this.optionItems = [...this.optionItems, val];
      this.form.optionsText = this.optionItems.join(', ');
    }
    this.newOptionText = '';
  }

  protected updateOptionItem(idx: number, nextVal: string): void {
    const copy = [...this.optionItems];
    copy[idx] = nextVal;
    this.optionItems = copy;
    this.form.optionsText = copy.map((s) => s.trim()).filter(Boolean).join(', ');
  }

  protected moveOptionItem(idx: number, delta: -1 | 1): void {
    const target = idx + delta;
    if (target < 0 || target >= this.optionItems.length) return;
    const copy = [...this.optionItems];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    this.optionItems = copy;
    this.form.optionsText = copy.join(', ');
  }

  protected removeOptionItem(idx: number): void {
    this.optionItems = this.optionItems.filter((_, i) => i !== idx);
    this.form.optionsText = this.optionItems.join(', ');
  }

  protected syncOptionItemsFromText(): void {
    this.optionItems = this.form.optionsText.split(',').map((s) => s.trim()).filter(Boolean);
  }

  protected moveField(idx: number, delta: -1 | 1): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    const list = [...this.fields()];
    const swapIdx = idx + delta;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
    this.fields.set(list);
    this.regApi
      .reorderFormFields(
        orgId,
        tid,
        list.map((f) => f.id),
        this.scopeCategoryId || null,
      )
      .subscribe({
        next: (reordered) => {
          this.fields.set(reordered);
          this.toast.show({ title: 'Field order updated.', tone: 'success' });
        },
      });
  }

  protected removeField(fieldId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.regApi.deleteFormField(orgId, tid, fieldId).subscribe({
      next: () => {
        this.toast.show({ title: 'Field deleted.', tone: 'success' });
        if (this.editingFieldId() === fieldId) this.resetEditor();
        this.loadFields();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Delete failed.', tone: 'error' }),
    });
  }

  protected applySuggestedTemplate(mode: 'MERGE' | 'REPLACE'): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.busy.set(true);
    this.regApi.applyFormTemplate(orgId, tid, { mode }).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.fields.set(res.fields);
        this.toast.show({
          title: `Applied ${res.templateCode} (${res.addedCount} added, ${res.preservedCount} preserved).`,
          tone: 'success',
        });
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Failed to apply suggested template.', tone: 'error' });
      },
    });
  }

  protected applyCorporateTemplate(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    const existingKeys = new Set(this.fields().map((f) => f.fieldKey.toLowerCase()));
    const starters = [
      { fieldKey: 'employee_number', label: 'Employee Number', fieldType: 'TEXT', required: true, placeholder: 'e.g. EMP-1042' },
      {
        fieldKey: 'department_name',
        label: 'Department Name',
        fieldType: 'DROPDOWN',
        required: true,
        optionsJson: JSON.stringify([
          'Operations', 'Engineering', 'Technical', 'Transmission & Distribution',
          'Finance & Accounts', 'Human Resources', 'Administration', 'Information Technology',
          'Sales & Marketing', 'Procurement & Supply Chain', 'Legal & Compliance',
          'Research & Development', 'Sports & Cultural', 'Other',
        ]),
      },
      {
        fieldKey: 'designation',
        label: 'Designation',
        fieldType: 'DROPDOWN',
        required: false,
        placeholder: 'Select Designation…',
        optionsJson: JSON.stringify([
          'Associate', 'Executive', 'Junior Officer', 'Officer', 'Junior Engineer',
          'Assistant Engineer', 'Engineer', 'Senior Engineer', 'Executive Engineer',
          'Assistant Manager', 'Manager', 'Senior Manager', 'Team Lead / Architect',
          'Assistant General Manager', 'Deputy General Manager', 'General Manager',
          'Vice President', 'Director', 'Faculty / Professor', 'Student', 'Coach', 'Other',
        ]),
      },
      { fieldKey: 'place_of_posting', label: 'Place of Posting', fieldType: 'TEXT', required: true, placeholder: 'e.g. Mumbai HQ' },
      { fieldKey: 'player_photograph', label: 'Player Photograph', fieldType: 'FILE', required: false, validationJson: JSON.stringify({ maxFileMb: 5 }) },
    ].filter((s) => !existingKeys.has(s.fieldKey));

    if (starters.length === 0) {
      this.toast.show({ title: 'Employee fields already present.', tone: 'info' });
      return;
    }

    this.busy.set(true);
    let remaining = starters.length;
    for (const s of starters) {
      this.regApi.createFormField(orgId, tid, { ...s, categoryId: this.scopeCategoryId || null, active: true }).subscribe({
        next: () => {
          remaining--;
          if (remaining === 0) {
            this.busy.set(false);
            this.loadFields();
            this.toast.show({ title: `Added ${starters.length} employee registration fields.`, tone: 'success' });
          }
        },
        error: () => {
          remaining--;
          if (remaining === 0) {
            this.busy.set(false);
            this.loadFields();
          }
        },
      });
    }
  }

  private parseRules(raw: string | null): Record<string, unknown> {
    if (!raw) return {};
    try {
      const p = JSON.parse(raw) as unknown;
      return typeof p === 'object' && p !== null ? (p as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  private parseOptions(raw: string | null): string[] {
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw) as unknown[];
      return Array.isArray(arr) ? arr.map((x) => String(x)) : [];
    } catch {
      return [];
    }
  }
}
