import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface FilterSelectOption {
  label: string;
  value: string;
}

export interface FilterDropdownConfig {
  key: string;
  label: string;
  value: string;
  options: FilterSelectOption[];
}

@Component({
  selector: 'app-tos-filter-bar',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="flex flex-wrap items-center gap-3">
      <div class="relative flex-1 min-w-[220px]">
        <input
          type="search"
          class="tos-input pl-9"
          [placeholder]="searchPlaceholder()"
          [ngModel]="search()"
          (ngModelChange)="searchChange.emit($event)"
          [attr.aria-label]="searchPlaceholder()"
        />
        <svg
          class="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      </div>

      @for (filter of filters(); track filter.key) {
        <select
          class="tos-input w-auto min-w-[140px]"
          [aria-label]="filter.label"
          [ngModel]="filter.value"
          (ngModelChange)="filterChange.emit({ key: filter.key, value: $event })"
        >
          @for (opt of filter.options; track opt.value) {
            <option [value]="opt.value">{{ opt.label }}</option>
          }
        </select>
      }

      @if (showReset()) {
        <button type="button" class="tos-btn-secondary" (click)="resetAll.emit()">
          Reset
        </button>
      }
    </div>
  `,
})
export class TosFilterBarComponent {
  readonly search = input<string>('');
  readonly searchPlaceholder = input<string>('Search...');
  readonly filters = input<FilterDropdownConfig[]>([]);
  readonly showReset = input<boolean>(true);

  readonly searchChange = output<string>();
  readonly filterChange = output<{ key: string; value: string }>();
  readonly resetAll = output<void>();
}
