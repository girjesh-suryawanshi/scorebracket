import { Component, EventEmitter, Input, OnDestroy, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CustomValueInput, DynamicFormFieldDto } from '../../core/players/player-registration.service';

export interface DynamicFileSelection {
  fieldKey: string;
  file: File;
  maxFileMb?: number | null;
}

@Component({
  selector: 'app-dynamic-form-fields-renderer',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (fields.length > 0) {
      <div [class]="gridLayout ? 'grid gap-3.5 sm:grid-cols-2 pt-1' : 'space-y-3 pt-1'">
        @for (f of fields; track f.id || f.fieldKey) {
          <div [class]="gridLayout && isWideField(f) ? 'space-y-1 sm:col-span-2' : 'space-y-1'">
            @if (f.fieldType !== 'CHECKBOX') {
              <label [for]="idPrefix + f.fieldKey" class="block text-xs font-semibold text-[#334155]">
                {{ f.label }}
                @if (f.required) {
                  <span class="text-[#DC2626]">*</span>
                }
              </label>
            }

            @switch (f.fieldType) {
              @case ('TEXTAREA') {
                <textarea
                  [id]="idPrefix + f.fieldKey"
                  rows="2"
                  [placeholder]="f.placeholder || ''"
                  [ngModel]="getValue(f.fieldKey)"
                  (ngModelChange)="onValueChange(f.fieldKey, $event)"
                  class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
                ></textarea>
              }
              @case ('NUMBER') {
                <input
                  [id]="idPrefix + f.fieldKey"
                  type="number"
                  [placeholder]="f.placeholder || ''"
                  [ngModel]="getValue(f.fieldKey)"
                  (ngModelChange)="onValueChange(f.fieldKey, $event === null || $event === undefined ? '' : '' + $event)"
                  class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
                />
              }
              @case ('EMAIL') {
                <input
                  [id]="idPrefix + f.fieldKey"
                  type="email"
                  [placeholder]="f.placeholder || 'name@example.com'"
                  [ngModel]="getValue(f.fieldKey)"
                  (ngModelChange)="onValueChange(f.fieldKey, $event)"
                  class="w-full rounded-lg border px-3 py-2 text-sm bg-white"
                  [class.border-red-400]="isFieldFormatInvalid(f)"
                  [class.border-[#CBD5E1]]="!isFieldFormatInvalid(f)"
                />
                @if (isFieldFormatInvalid(f)) {
                  <p class="text-[11px] font-semibold text-[#DC2626]">Enter a valid email address (e.g. player&#64;company.com).</p>
                }
              }
              @case ('PHONE') {
                <input
                  [id]="idPrefix + f.fieldKey"
                  type="tel"
                  inputmode="tel"
                  [placeholder]="f.placeholder || '+91 9876543210'"
                  [ngModel]="getValue(f.fieldKey)"
                  (ngModelChange)="onValueChange(f.fieldKey, $event)"
                  class="w-full rounded-lg border px-3 py-2 text-sm bg-white"
                  [class.border-red-400]="isFieldFormatInvalid(f)"
                  [class.border-[#CBD5E1]]="!isFieldFormatInvalid(f)"
                />
                @if (isFieldFormatInvalid(f)) {
                  <p class="text-[11px] font-semibold text-[#DC2626]">Enter a valid 10-15 digit mobile number.</p>
                }
              }
              @case ('IMAGE') {
                <div class="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2">
                  <div class="flex items-center gap-3">
                    @if (previewUrl(f.fieldKey); as imgSrc) {
                      <img
                        [src]="imgSrc"
                        [alt]="f.label + ' preview'"
                        class="w-12 h-12 rounded-lg object-cover border border-[#CBD5E1] bg-white shrink-0"
                      />
                    }
                    <div class="min-w-0 flex-1 space-y-1">
                      <input
                        [id]="idPrefix + f.fieldKey"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        (change)="onFileInput($event, f)"
                        class="block w-full text-xs text-[#475569] file:mr-3 file:rounded-lg file:border-0 file:bg-[#0755FF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white cursor-pointer"
                      />
                      @if (uploadingFieldKey === f.fieldKey) {
                        <p class="text-[11px] font-semibold text-[#0755FF]">Uploading image…</p>
                      } @else if (getAssetId(f.fieldKey)) {
                        <p class="text-[11px] font-semibold text-[#16A34A]">Uploaded: {{ getValue(f.fieldKey) || 'Image attached' }}</p>
                      }
                    </div>
                  </div>
                </div>
              }
              @case ('DATE') {
                <input
                  [id]="idPrefix + f.fieldKey"
                  type="date"
                  [ngModel]="getValue(f.fieldKey)"
                  (ngModelChange)="onValueChange(f.fieldKey, $event)"
                  class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
                />
              }
              @case ('DROPDOWN') {
                <div class="space-y-1.5">
                  <select
                    [id]="idPrefix + f.fieldKey"
                    [ngModel]="dropdownSelection(f)"
                    (ngModelChange)="onDropdownSelect(f, $event)"
                    class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Select {{ f.label }}…</option>
                    @for (opt of parseOptions(f.optionsJson); track opt) {
                      <option [value]="opt">{{ opt }}</option>
                    }
                  </select>
                  @if (isOtherDropdownActive(f)) {
                    <input
                      [id]="idPrefix + f.fieldKey + '_other'"
                      type="text"
                      [placeholder]="'Specify ' + f.label + '…'"
                      [ngModel]="otherTextValue(f)"
                      (ngModelChange)="onOtherTextChange(f.fieldKey, $event)"
                      class="w-full rounded-lg border border-[#93C5FD] px-3 py-1.5 text-xs bg-white"
                    />
                  }
                </div>
              }
              @case ('RADIO') {
                <div [id]="idPrefix + f.fieldKey" class="flex flex-wrap gap-3 pt-1">
                  @for (opt of parseOptions(f.optionsJson); track opt; let idx = $index) {
                    <label [for]="idPrefix + f.fieldKey + '_' + idx" class="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] cursor-pointer">
                      <input
                        [id]="idPrefix + f.fieldKey + '_' + idx"
                        type="radio"
                        [name]="idPrefix + f.fieldKey"
                        [value]="opt"
                        [checked]="getValue(f.fieldKey) === opt"
                        (change)="onValueChange(f.fieldKey, opt)"
                      />
                      {{ opt }}
                    </label>
                  }
                </div>
              }
              @case ('CHECKBOX') {
                <label [for]="idPrefix + f.fieldKey" class="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer pt-1">
                  <input
                    [id]="idPrefix + f.fieldKey"
                    type="checkbox"
                    [checked]="getValue(f.fieldKey) === 'true'"
                    (change)="onValueChange(f.fieldKey, $any($event.target).checked ? 'true' : 'false')"
                  />
                  <span>
                    {{ f.label }}
                    @if (f.required) {
                      <span class="text-[#DC2626]">*</span>
                    }
                  </span>
                </label>
              }
              @case ('FILE') {
                <div class="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2">
                  <div class="flex items-center gap-3">
                    @if (previewUrl(f.fieldKey); as imgSrc) {
                      <img
                        [src]="imgSrc"
                        [alt]="f.label + ' preview'"
                        class="w-12 h-12 rounded-lg object-cover border border-[#CBD5E1] bg-white shrink-0"
                      />
                    }
                    <div class="min-w-0 flex-1 space-y-1">
                      <input
                        [id]="idPrefix + f.fieldKey"
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        (change)="onFileInput($event, f)"
                        class="block w-full text-xs text-[#475569] file:mr-3 file:rounded-lg file:border-0 file:bg-[#0755FF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white cursor-pointer"
                      />
                      @if (uploadingFieldKey === f.fieldKey) {
                        <p class="text-[11px] font-semibold text-[#0755FF]">Uploading file…</p>
                      } @else if (getAssetId(f.fieldKey)) {
                        <p class="text-[11px] font-semibold text-[#16A34A]">Uploaded: {{ getValue(f.fieldKey) || 'File attached' }}</p>
                      }
                    </div>
                  </div>
                </div>
              }
              @default {
                <input
                  [id]="idPrefix + f.fieldKey"
                  type="text"
                  [placeholder]="f.placeholder || ''"
                  [ngModel]="getValue(f.fieldKey)"
                  (ngModelChange)="onValueChange(f.fieldKey, $event)"
                  class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
                />
              }
            }

            @if (f.helpText) {
              <p class="text-[11px] text-[#64748B]">{{ f.helpText }}</p>
            }
          </div>
        }
      </div>
    }
  `,
})
export class DynamicFormFieldsRendererComponent implements OnDestroy {
  @Input() fields: DynamicFormFieldDto[] = [];
  @Input() values: Record<string, CustomValueInput> = {};
  @Input() idPrefix = 'dyn_';
  @Input() uploadingFieldKey: string | null = null;
  @Input() previewOnly = false;
  @Input() gridLayout = false;

  private readonly localPreviews = new Map<string, string>();

  ngOnDestroy(): void {
    for (const url of this.localPreviews.values()) {
      URL.revokeObjectURL(url);
    }
    this.localPreviews.clear();
  }

  protected previewUrl(fieldKey: string): string | null {
    return this.localPreviews.get(fieldKey) ?? null;
  }

  protected isWideField(f: DynamicFormFieldDto): boolean {
    return (
      f.fieldType === 'TEXTAREA' ||
      f.fieldType === 'FILE' ||
      f.fieldType === 'IMAGE' ||
      f.fieldType === 'RADIO' ||
      f.fieldType === 'CHECKBOX'
    );
  }

  @Output() valuesChange = new EventEmitter<Record<string, CustomValueInput>>();
  @Output() fileSelected = new EventEmitter<DynamicFileSelection>();

  protected getValue(fieldKey: string): string {
    return this.values[fieldKey]?.valueText ?? '';
  }

  protected getAssetId(fieldKey: string): string | null {
    return this.values[fieldKey]?.fileAssetId ?? null;
  }

  protected onValueChange(fieldKey: string, valueText: string): void {
    const prev = this.values[fieldKey] ?? { fieldKey };
    this.valuesChange.emit({
      ...this.values,
      [fieldKey]: { ...prev, fieldKey, valueText },
    });
  }

  protected isFieldFormatInvalid(f: DynamicFormFieldDto): boolean {
    const raw = this.getValue(f.fieldKey).trim();
    if (!raw) return false;
    if (f.fieldType === 'EMAIL') {
      return !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw);
    }
    if (f.fieldType === 'PHONE') {
      const digits = raw.replace(/\D+/g, '');
      return digits.length < 10 || digits.length > 15 || /^(\d)\1+$/.test(digits);
    }
    return false;
  }

  protected dropdownSelection(f: DynamicFormFieldDto): string {
    const val = this.getValue(f.fieldKey);
    if (!val) return '';
    if (val.toLowerCase().startsWith('other:')) {
      const otherOpt = this.parseOptions(f.optionsJson).find((o) => o.trim().toLowerCase() === 'other');
      return otherOpt ?? 'Other';
    }
    return val;
  }

  protected isOtherDropdownActive(f: DynamicFormFieldDto): boolean {
    const opts = this.parseOptions(f.optionsJson);
    if (!opts.some((o) => o.trim().toLowerCase() === 'other')) return false;
    const sel = this.dropdownSelection(f).trim().toLowerCase();
    return sel === 'other';
  }

  protected otherTextValue(f: DynamicFormFieldDto): string {
    const val = this.getValue(f.fieldKey);
    if (val.toLowerCase().startsWith('other:')) {
      return val.slice(6).trimStart();
    }
    return '';
  }

  protected onDropdownSelect(f: DynamicFormFieldDto, selected: string): void {
    if (selected.trim().toLowerCase() === 'other') {
      const existingOther = this.otherTextValue(f);
      this.onValueChange(f.fieldKey, existingOther ? `Other: ${existingOther}` : 'Other');
      return;
    }
    this.onValueChange(f.fieldKey, selected);
  }

  protected onOtherTextChange(fieldKey: string, text: string): void {
    const cleaned = text.trimStart();
    this.onValueChange(fieldKey, cleaned ? `Other: ${cleaned}` : 'Other');
  }

  protected onFileInput(event: Event, f: DynamicFormFieldDto): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if ((f.fieldType === 'IMAGE' || file.type.startsWith('image/')) && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const prevUrl = this.localPreviews.get(f.fieldKey);
      if (prevUrl) URL.revokeObjectURL(prevUrl);
      this.localPreviews.set(f.fieldKey, URL.createObjectURL(file));
    }
    if (this.previewOnly) {
      this.valuesChange.emit({
        ...this.values,
        [f.fieldKey]: { fieldKey: f.fieldKey, valueText: file.name, fileAssetId: 'preview-file' },
      });
      return;
    }
    const rules = this.parseRules(f.validationJson);
    const maxFileMb = typeof rules['maxFileMb'] === 'number' ? rules['maxFileMb'] : null;
    this.fileSelected.emit({ fieldKey: f.fieldKey, file, maxFileMb });
  }

  protected parseOptions(optionsJson: string | null): string[] {
    if (!optionsJson) return [];
    try {
      const arr = JSON.parse(optionsJson) as unknown[];
      if (!Array.isArray(arr)) return [];
      return arr
        .map((x) => (typeof x === 'string' ? x : typeof x === 'object' && x !== null && 'value' in x ? String((x as Record<string, unknown>)['value']) : ''))
        .filter((s) => s.length > 0);
    } catch {
      return [];
    }
  }

  private parseRules(validationJson: string | null): Record<string, unknown> {
    if (!validationJson) return {};
    try {
      const parsed = JSON.parse(validationJson) as unknown;
      return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
}
