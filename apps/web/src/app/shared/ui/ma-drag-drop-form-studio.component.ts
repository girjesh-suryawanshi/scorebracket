import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, computed, EventEmitter, inject, Input, OnChanges, Output, signal, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CustomValueInput,
  DynamicFieldType,
  DynamicFormFieldDto,
  LibraryFieldDto,
  PlayerRegistrationService,
} from '../../core/players/player-registration.service';
import { DynamicFormFieldsRendererComponent } from './dynamic-form-fields-renderer.component';
import { TosStatusBadgeComponent } from './tos-status-badge.component';
import { TosToastService } from './tos-toast.component';

@Component({
  selector: 'app-ma-drag-drop-form-studio',
  standalone: true,
  imports: [FormsModule, DragDropModule, DynamicFormFieldsRendererComponent, TosStatusBadgeComponent],
  template: `
    <div class="rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:p-5 space-y-4 shadow-sm">
      <!-- Studio Header -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
        <div>
          <div class="flex items-center gap-2">
            <span class="rounded-full bg-[#2563EB] text-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">Drag &amp; Drop Builder</span>
            <h3 class="text-sm font-bold text-[#0F172A]">Player Registration Form Designer</h3>
          </div>
          <p class="text-xs text-[#64748B] mt-0.5">
            Drag ready-made fields from the left library into your form on the right, reorder rows, and toggle Mandatory or Validation rules.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="tos-btn-secondary !min-h-[34px] text-xs px-3 py-1.5 cursor-pointer"
            [disabled]="busy()"
            (click)="syncSuggested()"
          >
            ✨ Sync Suggested Pack
          </button>
          @if (showPreviewToggle) {
            <button
              type="button"
              class="rounded-lg border border-[#0D9488] bg-teal-50 hover:bg-teal-100 text-[#0F766E] px-3 py-1.5 text-xs font-bold cursor-pointer"
              (click)="previewMode.set(!previewMode())"
            >
              {{ previewMode() ? '← Back to Drag & Drop' : '👁 Studio Preview' }}
            </button>
          }
        </div>
      </div>

      @if (previewMode()) {
        <div class="rounded-2xl border-2 border-[#93C5FD] bg-gradient-to-br from-[#EFF6FF]/90 via-white to-[#E0F2FE]/60 p-4 sm:p-5 space-y-4">
          <div class="flex items-center justify-between border-b border-blue-200 pb-2.5">
            <div>
              <p class="text-sm font-bold text-[#0F172A]">Player Registration Form Preview</p>
              <p class="text-[11px] text-[#475569]">Exact order &amp; 2-column layout players see when registering.</p>
            </div>
            <app-tos-status-badge label="PREVIEW" tone="info" />
          </div>

          <div class="rounded-xl bg-white/80 border border-blue-200 p-3 text-xs text-[#475569]">
            <strong class="text-[#0F172A]">Core Identity Fields (Always Included):</strong>
            Full Name *, Email Address *, Mobile Number *, Date of Birth, Gender *, Club / Unit
          </div>

          @if (activePreviewFields().length === 0) {
            <p class="text-xs text-[#64748B]">No extra fields added yet. Switch back to Drag &amp; Drop to add fields.</p>
          } @else {
            <app-dynamic-form-fields-renderer
              [fields]="activePreviewFields()"
              [values]="previewValues"
              (valuesChange)="previewValues = $event"
              [gridLayout]="true"
              [previewOnly]="true"
              idPrefix="studioprev_"
            />
          }
        </div>
      } @else {
        <div class="grid gap-4 lg:grid-cols-12 items-start">
          <!-- LEFT PANEL: READY-MADE FIELD LIBRARY -->
          <div class="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs font-bold uppercase tracking-wider text-[#14243A]">Field Library</p>
              <span class="text-[11px] text-[#64748B]">Drag or click + Add</span>
            </div>

            <input
              type="search"
              [(ngModel)]="librarySearch"
              placeholder="Search fields (e.g. Employee ID, Jersey...)"
              aria-label="Search field library"
              class="tos-input bg-white text-xs"
            />

            <div class="flex flex-wrap gap-1.5">
              @for (grp of libraryGroups; track grp.key) {
                <button
                  type="button"
                  class="rounded-full px-2.5 py-1 text-[11px] font-bold border transition-colors cursor-pointer"
                  [class]="activeGroup() === grp.key ? 'bg-[#14243A] text-white border-[#14243A]' : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#2563EB]'"
                  (click)="activeGroup.set(grp.key)"
                >
                  {{ grp.label }}
                </button>
              }
            </div>

            <div
              cdkDropList
              id="ma-field-palette"
              [cdkDropListData]="filteredLibrary()"
              [cdkDropListConnectedTo]="['ma-form-canvas']"
              [cdkDropListSortingDisabled]="true"
              class="space-y-2 max-h-[420px] overflow-y-auto pr-1"
            >
              @for (item of filteredLibrary(); track item.fieldKey) {
                <div
                  cdkDrag
                  [cdkDragData]="item"
                  [cdkDragDisabled]="isFieldAdded(item.fieldKey) || busy()"
                  class="rounded-xl border p-2.5 flex items-center justify-between gap-2 transition-colors text-xs"
                  [class]="isFieldAdded(item.fieldKey) ? 'border-emerald-200 bg-emerald-50/70 opacity-75' : 'border-[#CBD5E1] bg-white hover:border-[#2563EB] cursor-grab active:cursor-grabbing shadow-xs'"
                >
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="text-[#94A3B8] select-none font-bold" aria-hidden="true">⋮⋮</span>
                    <div class="min-w-0">
                      <p class="font-bold text-[#0F172A] truncate">{{ item.label }}</p>
                      <p class="text-[10px] text-[#64748B]">
                        <span class="font-mono text-[#2563EB]">{{ item.fieldType }}</span> · {{ item.groupLabel }}
                      </p>
                    </div>
                  </div>
                  @if (isFieldAdded(item.fieldKey)) {
                    <span class="shrink-0 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                      ✓ Added
                    </span>
                  } @else {
                    <button
                      type="button"
                      class="shrink-0 rounded-lg border border-[#2563EB] bg-[#EFF6FF] hover:bg-[#2563EB] text-[#2563EB] hover:text-white px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer"
                      [disabled]="busy()"
                      (click)="addFromLibrary(item)"
                    >
                      + Add
                    </button>
                  }
                </div>
              }
            </div>

            <!-- Quiet Optional Custom Field Drawer -->
            <div class="border-t border-[#E2E8F0] pt-2.5">
              <button
                type="button"
                class="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                (click)="customOpen.set(!customOpen())"
              >
                {{ customOpen() ? '− Hide Custom Field Option' : '+ Need another field? Add Custom Field' }}
              </button>

              @if (customOpen()) {
                <div class="mt-2.5 rounded-xl border border-[#CBD5E1] bg-white p-3 space-y-2.5 text-xs">
                  <div>
                    <label for="dd-clabel" class="block font-semibold text-[#334155] mb-1">Field Label *</label>
                    <input id="dd-clabel" type="text" [(ngModel)]="customDraft.label" class="tos-input" placeholder="e.g. Locker Number" />
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label for="dd-ctype" class="block font-semibold text-[#334155] mb-1">Field Type</label>
                      <select id="dd-ctype" [(ngModel)]="customDraft.fieldType" class="tos-input">
                        <option value="TEXT">Text Input</option>
                        <option value="NUMBER">Number Input</option>
                        <option value="EMAIL">Email</option>
                        <option value="PHONE">Mobile Number</option>
                        <option value="DATE">Date Picker</option>
                        <option value="DROPDOWN">Dropdown</option>
                        <option value="RADIO">Radio Buttons</option>
                        <option value="CHECKBOX">Checkbox</option>
                        <option value="TEXTAREA">Long Text</option>
                        <option value="FILE">File Upload</option>
                        <option value="IMAGE">Image Upload</option>
                      </select>
                    </div>
                    <div class="flex items-end pb-1.5">
                      <label class="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] cursor-pointer">
                        <input type="checkbox" [(ngModel)]="customDraft.required" />
                        <span>Mandatory</span>
                      </label>
                    </div>
                  </div>
                  @if (customDraft.fieldType === 'DROPDOWN' || customDraft.fieldType === 'RADIO') {
                    <div>
                      <label for="dd-copts" class="block font-semibold text-[#334155] mb-1">Options (comma separated)</label>
                      <input id="dd-copts" type="text" [(ngModel)]="customDraft.optionsText" class="tos-input" placeholder="Option A, Option B, Option C" />
                    </div>
                  }
                  <button
                    type="button"
                    class="tos-btn-primary w-full justify-center !min-h-[34px] text-xs cursor-pointer"
                    [disabled]="busy() || !customDraft.label.trim()"
                    (click)="createCustomField()"
                  >
                    Add Custom Field to Form
                  </button>
                </div>
              }
            </div>
          </div>

          <!-- RIGHT PANEL: ACTIVE TOURNAMENT FORM CANVAS (DROP ZONE + REORDER + RULES) -->
          <div class="lg:col-span-7 rounded-xl border-2 border-[#BFDBFE] bg-[#EFF6FF]/45 p-3.5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                  Active Tournament Form ({{ sortedFields().length }} fields)
                </p>
                <p class="text-[11px] text-[#475569]">Drag rows to arrange display order or toggle Mandatory &amp; Validation rules.</p>
              </div>
            </div>

            <!-- Standard Core Fields Indicator -->
            <div class="rounded-xl border border-blue-200 bg-white/90 px-3 py-2 text-[11px] text-[#334155] flex flex-wrap items-center gap-1.5">
              <span class="font-bold text-[#0F172A]">Always Included:</span>
              <span class="rounded bg-slate-100 px-2 py-0.5 font-medium">Full Name *</span>
              <span class="rounded bg-slate-100 px-2 py-0.5 font-medium">Email *</span>
              <span class="rounded bg-slate-100 px-2 py-0.5 font-medium">Mobile *</span>
              <span class="rounded bg-slate-100 px-2 py-0.5 font-medium">DOB</span>
              <span class="rounded bg-slate-100 px-2 py-0.5 font-medium">Gender *</span>
            </div>

            <div
              cdkDropList
              id="ma-form-canvas"
              [cdkDropListData]="sortedFields()"
              [cdkDropListConnectedTo]="['ma-field-palette']"
              (cdkDropListDropped)="onCanvasDrop($event)"
              class="min-h-[220px] rounded-xl border border-dashed border-[#93C5FD] bg-white/75 p-2.5 space-y-2"
            >
              @if (sortedFields().length === 0) {
                <div class="py-12 text-center space-y-1.5 text-xs text-[#64748B]">
                  <p class="font-bold text-[#0F172A]">Drop registration fields here</p>
                  <p>Drag fields from the left library or click <strong>Sync Suggested Pack</strong> above.</p>
                </div>
              } @else {
                @for (f of sortedFields(); track f.id; let idx = $index) {
                  <div
                    cdkDrag
                    [cdkDragData]="f"
                    class="rounded-xl border border-[#CBD5E1] bg-white p-3 space-y-2.5 shadow-xs hover:border-[#2563EB] transition-colors"
                  >
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        <span class="text-[#94A3B8] select-none font-bold cursor-grab" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
                        <div class="min-w-0">
                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="font-bold text-xs text-[#0F172A]">{{ f.label }}</span>
                            <span class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-[#475569]">{{ f.fieldType }}</span>
                          </div>
                          @if (ruleSummary(f); as rs) {
                            <p class="text-[10px] text-[#64748B]">{{ rs }}</p>
                          }
                        </div>
                      </div>

                      <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          class="rounded-full px-2.5 py-0.5 font-bold border cursor-pointer transition-colors"
                          [class]="f.required ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-slate-100 text-slate-600 border-slate-300'"
                          [disabled]="busy()"
                          (click)="toggleRequired(f)"
                          title="Click to toggle Mandatory vs Optional"
                        >
                          {{ f.required ? 'Mandatory *' : 'Optional' }}
                        </button>
                        <button
                          type="button"
                          class="rounded border border-[#CBD5E1] bg-white hover:bg-slate-50 px-1.5 py-0.5 font-bold cursor-pointer"
                          [disabled]="idx === 0 || busy()"
                          (click)="moveOrder(idx, -1)"
                          title="Move Up"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          class="rounded border border-[#CBD5E1] bg-white hover:bg-slate-50 px-1.5 py-0.5 font-bold cursor-pointer"
                          [disabled]="idx === sortedFields().length - 1 || busy()"
                          (click)="moveOrder(idx, 1)"
                          title="Move Down"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          class="rounded border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] px-2 py-0.5 font-semibold cursor-pointer"
                          (click)="toggleRuleEditor(f)"
                        >
                          {{ editingRuleId() === f.id ? 'Done' : '⚙ Rules' }}
                        </button>
                        <button
                          type="button"
                          class="rounded border border-red-200 bg-red-50 text-[#B91C1C] px-2 py-0.5 font-bold cursor-pointer"
                          [disabled]="busy()"
                          (click)="removeField(f)"
                          title="Remove from form"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    @if (editingRuleId() === f.id) {
                      <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5 text-xs">
                        <div class="grid gap-2 sm:grid-cols-2">
                          <div>
                            <label [for]="'sr-lbl-' + f.id" class="block text-[11px] font-semibold text-[#475569] mb-1">Display Label</label>
                            <input [id]="'sr-lbl-' + f.id" type="text" [(ngModel)]="ruleEdit.label" class="tos-input bg-white" />
                          </div>
                          <div>
                            <label [for]="'sr-ph-' + f.id" class="block text-[11px] font-semibold text-[#475569] mb-1">Placeholder</label>
                            <input [id]="'sr-ph-' + f.id" type="text" [(ngModel)]="ruleEdit.placeholder" class="tos-input bg-white" />
                          </div>
                        </div>

                        @if (f.fieldType === 'DROPDOWN' || f.fieldType === 'RADIO') {
                          <div>
                            <label [for]="'sr-opts-' + f.id" class="block text-[11px] font-semibold text-[#475569] mb-1">Options (comma separated)</label>
                            <input [id]="'sr-opts-' + f.id" type="text" [(ngModel)]="ruleEdit.optionsText" class="tos-input bg-white" />
                          </div>
                        } @else if (f.fieldType === 'NUMBER') {
                          <div class="grid grid-cols-2 gap-2">
                            <input type="number" [(ngModel)]="ruleEdit.minVal" class="tos-input bg-white" placeholder="Min number" />
                            <input type="number" [(ngModel)]="ruleEdit.maxVal" class="tos-input bg-white" placeholder="Max number" />
                          </div>
                        } @else if (f.fieldType === 'FILE' || f.fieldType === 'IMAGE') {
                          <div>
                            <label [for]="'sr-mb-' + f.id" class="block text-[11px] font-semibold text-[#475569] mb-1">Max Upload Size (MB, 1-10)</label>
                            <input [id]="'sr-mb-' + f.id" type="number" min="1" max="10" [(ngModel)]="ruleEdit.maxFileMb" class="tos-input bg-white" />
                          </div>
                        } @else if (f.fieldType === 'TEXT' || f.fieldType === 'TEXTAREA' || f.fieldType === 'EMAIL' || f.fieldType === 'PHONE') {
                          <div class="grid grid-cols-2 gap-2">
                            <input type="number" min="0" [(ngModel)]="ruleEdit.minLength" class="tos-input bg-white" placeholder="Min length" />
                            <input type="number" min="1" [(ngModel)]="ruleEdit.maxLength" class="tos-input bg-white" placeholder="Max length" />
                          </div>
                          <div class="grid sm:grid-cols-2 gap-2">
                            <input type="text" [(ngModel)]="ruleEdit.pattern" class="tos-input bg-white font-mono" placeholder="Regex pattern (optional)" />
                            <input type="text" [(ngModel)]="ruleEdit.patternMessage" class="tos-input bg-white" placeholder="Regex error message" />
                          </div>
                        }

                        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <label class="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] cursor-pointer">
                            <input type="checkbox" [(ngModel)]="ruleEdit.required" />
                            <span>Mandatory field</span>
                          </label>
                          <div class="flex gap-2">
                            <button type="button" class="tos-btn-secondary !min-h-[30px] px-2.5 text-xs cursor-pointer" (click)="editingRuleId.set(null)">
                              Cancel
                            </button>
                            <button type="button" class="tos-btn-primary !min-h-[30px] px-3 text-xs cursor-pointer" [disabled]="busy()" (click)="saveRuleEdit(f)">
                              Save Rules
                            </button>
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                }
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class MaDragDropFormStudioComponent implements OnChanges {
  private readonly regApi = inject(PlayerRegistrationService);
  private readonly toast = inject(TosToastService);

  @Input({ required: true }) orgId = '';
  @Input({ required: true }) tournamentId = '';
  @Input() level = 'OPEN';
  @Input() tournamentType = 'OPEN';
  @Input() showPreviewToggle = true;

  private readonly fieldsSignal = signal<DynamicFormFieldDto[]>([]);
  private readonly categoryIdSignal = signal<string | null>(null);

  @Input() set categoryId(value: string | null) {
    this.categoryIdSignal.set(value ?? null);
  }
  get categoryId(): string | null {
    return this.categoryIdSignal();
  }

  @Input() set fields(value: DynamicFormFieldDto[]) {
    this.fieldsSignal.set(value ?? []);
  }
  get fields(): DynamicFormFieldDto[] {
    return this.fieldsSignal();
  }

  @Output() fieldsChange = new EventEmitter<DynamicFormFieldDto[]>();

  protected readonly library = signal<LibraryFieldDto[]>([]);
  protected readonly busy = signal(false);
  protected readonly previewMode = signal(false);
  protected readonly customOpen = signal(false);
  protected readonly activeGroup = signal<string>('ALL');
  protected readonly editingRuleId = signal<string | null>(null);

  protected librarySearch = '';
  protected previewValues: Record<string, CustomValueInput> = {};

  protected readonly libraryGroups = [
    { key: 'ALL', label: 'All' },
    { key: 'CORPORATE', label: 'Corporate' },
    { key: 'ACADEMIC', label: 'School & College' },
    { key: 'SPORTS', label: 'Sports & ID' },
  ];

  protected customDraft: {
    label: string;
    fieldType: DynamicFieldType;
    required: boolean;
    optionsText: string;
  } = {
    label: '',
    fieldType: 'TEXT',
    required: false,
    optionsText: '',
  };

  protected ruleEdit = {
    label: '',
    placeholder: '',
    required: false,
    optionsText: '',
    minVal: null as number | null,
    maxVal: null as number | null,
    minLength: null as number | null,
    maxLength: null as number | null,
    maxFileMb: 5 as number | null,
    pattern: '',
    patternMessage: '',
  };

  protected readonly sortedFields = computed(() => {
    const scope = this.categoryIdSignal();
    return this.fieldsSignal()
      .filter((f) => (scope ? f.categoryId === scope : !f.categoryId))
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder);
  });

  protected readonly activePreviewFields = computed(() => {
    return this.sortedFields().filter((f) => f.active);
  });

  protected readonly filteredLibrary = computed(() => {
    const q = this.librarySearch.trim().toLowerCase();
    const grp = this.activeGroup();
    return this.library().filter((item) => {
      if (grp !== 'ALL' && item.group !== grp) return false;
      if (!q) return true;
      return item.label.toLowerCase().includes(q) || item.fieldKey.toLowerCase().includes(q);
    });
  });

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['orgId'] || changes['tournamentId']) && this.orgId && this.tournamentId && this.library().length === 0) {
      this.regApi.listFormFieldLibrary(this.orgId, this.tournamentId).subscribe({
        next: (items) => this.library.set(items),
        error: () => {},
      });
    }
  }

  protected isFieldAdded(fieldKey: string): boolean {
    const norm = fieldKey.toLowerCase();
    return this.sortedFields().some((f) => f.fieldKey.toLowerCase() === norm);
  }

  protected onCanvasDrop(event: CdkDragDrop<DynamicFormFieldDto[], LibraryFieldDto[] | DynamicFormFieldDto[]>): void {
    if (event.previousContainer === event.container) {
      if (event.previousIndex === event.currentIndex) return;
      const ordered = [...this.sortedFields()];
      moveItemInArray(ordered, event.previousIndex, event.currentIndex);
      this.persistOrder(ordered);
      return;
    }

    const dragged = event.item.data as LibraryFieldDto;
    if (!dragged || this.isFieldAdded(dragged.fieldKey)) return;
    this.addFromLibrary(dragged, event.currentIndex);
  }

  protected addFromLibrary(item: LibraryFieldDto, insertAtIndex?: number): void {
    if (!this.orgId || !this.tournamentId || this.isFieldAdded(item.fieldKey)) return;
    this.busy.set(true);
    const current = this.sortedFields();
    const sortOrder = (current.length + 1) * 10;
    this.regApi
      .createFormField(this.orgId, this.tournamentId, {
        categoryId: this.categoryId || null,
        fieldKey: item.fieldKey,
        label: item.label,
        fieldType: item.fieldType,
        placeholder: item.placeholder,
        helpText: item.helpText,
        required: item.defaultRequired,
        optionsJson: item.optionsJson,
        validationJson: item.validationJson,
        sortOrder,
        active: true,
      })
      .subscribe({
        next: (created) => {
          this.busy.set(false);
          if (typeof insertAtIndex === 'number' && insertAtIndex < current.length) {
            const reordered = [...current];
            reordered.splice(insertAtIndex, 0, created);
            this.persistOrder(reordered);
          } else {
            this.reloadAllFields();
          }
          this.toast.show({ title: `Added "${created.label}" to form.`, tone: 'success' });
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Could not add field.', tone: 'error' });
        },
      });
  }

  protected createCustomField(): void {
    const lbl = this.customDraft.label.trim();
    if (!lbl || !this.orgId || !this.tournamentId) return;
    const isChoices = this.customDraft.fieldType === 'DROPDOWN' || this.customDraft.fieldType === 'RADIO';
    const opts = isChoices
      ? this.customDraft.optionsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    if (isChoices && opts.length === 0) {
      this.toast.show({ title: 'Enter comma-separated options first.', tone: 'warning' });
      return;
    }
    this.busy.set(true);
    this.regApi
      .createFormField(this.orgId, this.tournamentId, {
        categoryId: this.categoryId || null,
        label: lbl,
        fieldType: this.customDraft.fieldType,
        required: this.customDraft.required,
        optionsJson: isChoices ? JSON.stringify(opts) : null,
        sortOrder: (this.sortedFields().length + 1) * 10,
        active: true,
      })
      .subscribe({
        next: (created) => {
          this.busy.set(false);
          this.customDraft = { label: '', fieldType: 'TEXT', required: false, optionsText: '' };
          this.customOpen.set(false);
          this.reloadAllFields();
          this.toast.show({ title: `Custom field "${created.label}" added.`, tone: 'success' });
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Could not create custom field.', tone: 'error' });
        },
      });
  }

  protected syncSuggested(): void {
    if (!this.orgId || !this.tournamentId) return;
    this.busy.set(true);
    this.regApi
      .applyFormTemplate(this.orgId, this.tournamentId, {
        level: this.level,
        tournamentType: this.tournamentType,
        mode: 'MERGE',
      })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          this.fieldsChange.emit(res.fields);
          this.toast.show({ title: `Synced ${res.addedCount} recommended field(s).`, tone: 'success' });
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Could not sync suggested fields.', tone: 'error' });
        },
      });
  }

  protected toggleRequired(f: DynamicFormFieldDto): void {
    this.busy.set(true);
    this.regApi
      .updateFormField(this.orgId, this.tournamentId, f.id, {
        categoryId: f.categoryId,
        fieldKey: f.fieldKey,
        label: f.label,
        fieldType: f.fieldType,
        placeholder: f.placeholder,
        helpText: f.helpText,
        required: !f.required,
        optionsJson: f.optionsJson,
        validationJson: f.validationJson,
        sortOrder: f.sortOrder,
        active: f.active,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.reloadAllFields();
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Could not update field.', tone: 'error' });
        },
      });
  }

  protected moveOrder(idx: number, delta: number): void {
    const ordered = [...this.sortedFields()];
    const target = idx + delta;
    if (target < 0 || target >= ordered.length) return;
    moveItemInArray(ordered, idx, target);
    this.persistOrder(ordered);
  }

  protected removeField(f: DynamicFormFieldDto): void {
    this.busy.set(true);
    this.regApi.deleteFormField(this.orgId, this.tournamentId, f.id).subscribe({
      next: () => {
        this.busy.set(false);
        if (this.editingRuleId() === f.id) this.editingRuleId.set(null);
        this.reloadAllFields();
        this.toast.show({ title: `Removed "${f.label}".`, tone: 'info' });
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Could not remove field.', tone: 'error' });
      },
    });
  }

  protected toggleRuleEditor(f: DynamicFormFieldDto): void {
    if (this.editingRuleId() === f.id) {
      this.editingRuleId.set(null);
      return;
    }
    const rules = this.parseJsonObject(f.validationJson);
    const opts = this.parseOptions(f.optionsJson);
    this.ruleEdit = {
      label: f.label,
      placeholder: f.placeholder ?? '',
      required: f.required,
      optionsText: opts.join(', '),
      minVal: typeof rules['min'] === 'number' ? rules['min'] : null,
      maxVal: typeof rules['max'] === 'number' ? rules['max'] : null,
      minLength: typeof rules['minLength'] === 'number' ? rules['minLength'] : null,
      maxLength: typeof rules['maxLength'] === 'number' ? rules['maxLength'] : null,
      maxFileMb: typeof rules['maxFileMb'] === 'number' ? rules['maxFileMb'] : 5,
      pattern: typeof rules['pattern'] === 'string' ? rules['pattern'] : '',
      patternMessage: typeof rules['patternMessage'] === 'string' ? rules['patternMessage'] : '',
    };
    this.editingRuleId.set(f.id);
  }

  protected saveRuleEdit(f: DynamicFormFieldDto): void {
    if (!this.ruleEdit.label.trim()) return;
    const isChoices = f.fieldType === 'DROPDOWN' || f.fieldType === 'RADIO';
    const opts = isChoices
      ? this.ruleEdit.optionsText.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    if (isChoices && opts.length === 0) {
      this.toast.show({ title: 'Options cannot be empty for dropdown/radio fields.', tone: 'warning' });
      return;
    }

    const validation: Record<string, unknown> = {};
    if (f.fieldType === 'NUMBER') {
      if (this.ruleEdit.minVal !== null) validation['min'] = this.ruleEdit.minVal;
      if (this.ruleEdit.maxVal !== null) validation['max'] = this.ruleEdit.maxVal;
    } else if (f.fieldType === 'FILE' || f.fieldType === 'IMAGE') {
      if (this.ruleEdit.maxFileMb !== null) validation['maxFileMb'] = this.ruleEdit.maxFileMb;
    } else {
      if (this.ruleEdit.minLength !== null) validation['minLength'] = this.ruleEdit.minLength;
      if (this.ruleEdit.maxLength !== null) validation['maxLength'] = this.ruleEdit.maxLength;
      if (this.ruleEdit.pattern.trim()) {
        validation['pattern'] = this.ruleEdit.pattern.trim();
        if (this.ruleEdit.patternMessage.trim()) validation['patternMessage'] = this.ruleEdit.patternMessage.trim();
      }
    }

    this.busy.set(true);
    this.regApi
      .updateFormField(this.orgId, this.tournamentId, f.id, {
        categoryId: f.categoryId,
        fieldKey: f.fieldKey,
        label: this.ruleEdit.label.trim(),
        fieldType: f.fieldType,
        placeholder: this.ruleEdit.placeholder.trim() || null,
        helpText: f.helpText,
        required: this.ruleEdit.required,
        optionsJson: isChoices ? JSON.stringify(opts) : f.optionsJson,
        validationJson: Object.keys(validation).length > 0 ? JSON.stringify(validation) : null,
        sortOrder: f.sortOrder,
        active: f.active,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.editingRuleId.set(null);
          this.reloadAllFields();
          this.toast.show({ title: 'Field rules updated.', tone: 'success' });
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Could not save field rules.', tone: 'error' });
        },
      });
  }

  protected ruleSummary(f: DynamicFormFieldDto): string {
    const parts: string[] = [];
    const rules = this.parseJsonObject(f.validationJson);
    if (typeof rules['minLength'] === 'number') parts.push(`min ${rules['minLength']} chars`);
    if (typeof rules['maxLength'] === 'number') parts.push(`max ${rules['maxLength']} chars`);
    if (typeof rules['min'] === 'number') parts.push(`min ${rules['min']}`);
    if (typeof rules['max'] === 'number') parts.push(`max ${rules['max']}`);
    if (typeof rules['maxFileMb'] === 'number') parts.push(`max ${rules['maxFileMb']} MB`);
    if (typeof rules['pattern'] === 'string' && rules['pattern']) parts.push('regex rule');
    const opts = this.parseOptions(f.optionsJson);
    if (opts.length > 0) parts.push(`${opts.length} options`);
    return parts.join(' · ');
  }

  private persistOrder(ordered: DynamicFormFieldDto[]): void {
    this.busy.set(true);
    this.regApi
      .reorderFormFields(
        this.orgId,
        this.tournamentId,
        ordered.map((x) => x.id),
        this.categoryId || null,
      )
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.reloadAllFields();
        },
        error: () => {
          this.busy.set(false);
          this.reloadAllFields();
        },
      });
  }

  private reloadAllFields(): void {
    this.regApi.listFormFields(this.orgId, this.tournamentId, '', true).subscribe({
      next: (all) => this.fieldsChange.emit(all),
      error: () => {},
    });
  }

  private parseOptions(json: string | null): string[] {
    if (!json) return [];
    try {
      const parsed = JSON.parse(json) as unknown[];
      return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  private parseJsonObject(json: string | null): Record<string, unknown> {
    if (!json) return {};
    try {
      const parsed = JSON.parse(json) as unknown;
      return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
}
