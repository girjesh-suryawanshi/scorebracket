import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DynamicFieldType } from '../../core/players/player-registration.service';

export interface CustomSchemaFieldItem {
  key: string;
  label: string;
  type: DynamicFieldType;
  required: boolean;
  options: string[];
  validationRule?: string;
}

@Component({
  selector: 'app-custom-fields-editor',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <p class="text-xs font-bold text-[#0F172A]">{{ title }}</p>
          <p class="text-[11px] text-[#64748B]">Add, edit, remove &amp; reorder custom fields ({{ fields().length }} configured).</p>
        </div>
        <button
          type="button"
          class="tos-btn-secondary text-[11px] px-2.5 py-1 cursor-pointer"
          (click)="openNew()"
        >
          + Add Custom Field
        </button>
      </div>

      @if (fields().length > 0) {
        <ul class="space-y-1.5">
          @for (f of fields(); track f.key + '_' + $index; let idx = $index) {
            <li class="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p class="font-semibold text-[#0F172A]">
                  {{ f.label }}
                  @if (f.required) {
                    <span class="text-[#DC2626]">*</span>
                  }
                </p>
                <p class="text-[10px] font-mono text-[#64748B]">
                  {{ f.type }} · key: {{ f.key }}
                  @if (f.options.length > 0) {
                    · options: {{ f.options.join(', ') }}
                  }
                </p>
              </div>
              <div class="flex items-center gap-1.5">
                <button type="button" class="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-bold cursor-pointer" [disabled]="idx === 0" (click)="move(idx, -1)" title="Move up">↑</button>
                <button type="button" class="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-bold cursor-pointer" [disabled]="idx === fields().length - 1" (click)="move(idx, 1)" title="Move down">↓</button>
                <button type="button" class="text-[11px] font-semibold text-[#0755FF] hover:underline cursor-pointer px-1" (click)="startEdit(idx)">Edit</button>
                <button type="button" class="text-[11px] font-semibold text-[#DC2626] hover:underline cursor-pointer px-1" (click)="remove(idx)">Remove</button>
              </div>
            </li>
          }
        </ul>
      }

      @if (editingIdx() !== null) {
        <div class="rounded-lg border border-[#0755FF]/40 bg-white p-3 space-y-2.5 text-xs">
          <div class="grid gap-2 sm:grid-cols-2">
            <div>
              <label [for]="idPrefix + '-label'" class="block font-semibold text-[#334155] mb-1">Field Label *</label>
              <input [id]="idPrefix + '-label'" type="text" [(ngModel)]="draftLabel" class="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5" placeholder="e.g. Employee Department" />
            </div>
            <div>
              <label [for]="idPrefix + '-type'" class="block font-semibold text-[#334155] mb-1">Field Type</label>
              <select [id]="idPrefix + '-type'" [(ngModel)]="draftType" class="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5">
                <option value="TEXT">Text input</option>
                <option value="NUMBER">Number input</option>
                <option value="DROPDOWN">Dropdown / Select</option>
                <option value="RADIO">Radio buttons</option>
                <option value="CHECKBOX">Checkbox</option>
                <option value="DATE">Date picker</option>
                <option value="TEXTAREA">Text area</option>
                <option value="FILE">File / Image upload</option>
              </select>
            </div>
          </div>

          @if (draftType === 'DROPDOWN' || draftType === 'RADIO') {
            <div>
              <label [for]="idPrefix + '-opts'" class="block font-semibold text-[#334155] mb-1">Options (comma-separated)</label>
              <input [id]="idPrefix + '-opts'" type="text" [(ngModel)]="draftOptions" class="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5" placeholder="Engineering, HR, Operations" />
            </div>
          }

          <div class="grid gap-2 sm:grid-cols-2 items-center">
            <label class="inline-flex items-center gap-2 font-semibold text-[#0F172A] cursor-pointer">
              <input type="checkbox" [(ngModel)]="draftRequired" />
              <span>Mandatory field</span>
            </label>
            <input type="text" [(ngModel)]="draftValidation" class="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5" placeholder="Validation note or regex (optional)" />
          </div>

          <div class="flex justify-end gap-2">
            <button type="button" class="tos-btn-secondary text-[11px] px-3 py-1 cursor-pointer" (click)="editingIdx.set(null)">Cancel</button>
            <button type="button" class="tos-btn-primary text-[11px] px-3 py-1 cursor-pointer" (click)="commitEdit()">Save Field</button>
          </div>
        </div>
      }
    </div>
  `,
})
export class CustomFieldsEditorComponent implements OnChanges {
  @Input() title = 'Custom Fields';
  @Input() idPrefix = 'cfe';
  @Input() jsonValue: string | null = null;
  @Output() jsonValueChange = new EventEmitter<string | null>();

  protected readonly fields = signal<CustomSchemaFieldItem[]>([]);
  protected readonly editingIdx = signal<number | null>(null);

  protected draftLabel = '';
  protected draftType: DynamicFieldType = 'TEXT';
  protected draftRequired = false;
  protected draftOptions = '';
  protected draftValidation = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['jsonValue']) {
      this.fields.set(this.parseJson(this.jsonValue));
    }
  }

  protected openNew(): void {
    this.draftLabel = '';
    this.draftType = 'TEXT';
    this.draftRequired = false;
    this.draftOptions = '';
    this.draftValidation = '';
    this.editingIdx.set(-1);
  }

  protected startEdit(idx: number): void {
    const f = this.fields()[idx];
    if (!f) return;
    this.draftLabel = f.label;
    this.draftType = f.type;
    this.draftRequired = f.required;
    this.draftOptions = f.options.join(', ');
    this.draftValidation = f.validationRule ?? '';
    this.editingIdx.set(idx);
  }

  protected commitEdit(): void {
    const label = this.draftLabel.trim();
    if (!label) return;
    const key = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'custom_field';
    const options =
      this.draftType === 'DROPDOWN' || this.draftType === 'RADIO'
        ? this.draftOptions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    const item: CustomSchemaFieldItem = {
      key,
      label,
      type: this.draftType,
      required: this.draftRequired,
      options,
      validationRule: this.draftValidation.trim() || undefined,
    };
    const idx = this.editingIdx();
    const next = [...this.fields()];
    if (idx === -1) {
      next.push(item);
    } else if (idx !== null && idx >= 0 && idx < next.length) {
      next[idx] = { ...item, key: next[idx].key || key };
    }
    this.fields.set(next);
    this.editingIdx.set(null);
    this.emit(next);
  }

  protected move(idx: number, delta: -1 | 1): void {
    const next = [...this.fields()];
    const swapIdx = idx + delta;
    if (swapIdx < 0 || swapIdx >= next.length) return;
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    this.fields.set(next);
    this.emit(next);
  }

  protected remove(idx: number): void {
    const next = this.fields().filter((_, i) => i !== idx);
    this.fields.set(next);
    this.emit(next);
  }

  private emit(list: CustomSchemaFieldItem[]): void {
    this.jsonValueChange.emit(list.length > 0 ? JSON.stringify(list) : null);
  }

  private parseJson(raw: string | null): CustomSchemaFieldItem[] {
    if (!raw || !raw.trim()) return [];
    try {
      const arr = JSON.parse(raw) as unknown[];
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x, i) => ({
          key: typeof x['key'] === 'string' && x['key'] ? x['key'] : `field_${i}`,
          label: typeof x['label'] === 'string' ? x['label'] : `Field ${i + 1}`,
          type: (typeof x['type'] === 'string' ? x['type'].toUpperCase() : 'TEXT') as DynamicFieldType,
          required: Boolean(x['required']),
          options: Array.isArray(x['options']) ? x['options'].map((o) => String(o)) : [],
          validationRule: typeof x['validationRule'] === 'string' ? x['validationRule'] : undefined,
        }));
    } catch {
      return [];
    }
  }
}
