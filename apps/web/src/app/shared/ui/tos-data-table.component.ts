import { Component, computed, inject, input, output, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ViewportService } from '../../core/layout/viewport.service';
import { TosStatePanelComponent } from './tos-state-panel.component';

export interface TableColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  cellTemplate?: TemplateRef<{ $implicit: T; row: T }>;
}

@Component({
  selector: 'app-tos-data-table',
  standalone: true,
  imports: [NgTemplateOutlet, TosStatePanelComponent],
  template: `
    @if (loading()) {
      <app-tos-state-panel kind="loading" title="Loading records" />
    } @else if (error()) {
      <app-tos-state-panel
        kind="error"
        title="Unable to load data"
        [description]="error() ?? 'Please try again.'"
        actionLabel="Retry"
        (action)="retry.emit()"
      />
    } @else if (rows().length === 0) {
      <app-tos-state-panel
        kind="empty"
        [title]="emptyTitle()"
        [description]="emptyDescription()"
      />
    } @else {
      <div class="tos-card overflow-hidden">
        @if (viewport.isBelowMd()) {
          <!-- Mobile Stacked Card View -->
          <div class="divide-y divide-[#E2E8F0]">
            @for (row of rows(); track trackByKey(row, $index)) {
              <div class="p-4 space-y-2 text-xs bg-white">
                @for (col of columns(); track col.key) {
                  <div class="flex items-start justify-between gap-3">
                    <span class="font-semibold text-[#64748B] shrink-0">{{ col.label }}</span>
                    <div class="text-right text-[#0F172A] min-w-0 break-words">
                      @if (col.cellTemplate) {
                        <ng-container *ngTemplateOutlet="col.cellTemplate; context: { $implicit: row, row: row }" />
                      } @else {
                        {{ readCell(row, col.key) }}
                      }
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        } @else {
          <!-- Tablet & Desktop Full Data Table -->
          <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                @for (col of columns(); track col.key) {
                  <th
                    scope="col"
                    class="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#64748B] whitespace-nowrap"
                    [class.text-center]="col.align === 'center'"
                    [class.text-right]="col.align === 'right'"
                  >
                    @if (col.sortable) {
                      <button
                        type="button"
                        class="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer"
                        (click)="toggleSort(col.key)"
                      >
                        <span>{{ col.label }}</span>
                        @if (sortKey() === col.key) {
                          <span aria-hidden="true">{{ sortDir() === 'asc' ? '↑' : '↓' }}</span>
                        }
                      </button>
                    } @else {
                      {{ col.label }}
                    }
                  </th>
                }
              </tr>
            </thead>
            <tbody class="divide-y divide-[#E2E8F0] text-sm">
              @for (row of rows(); track trackByKey(row, $index)) {
                <tr class="hover:bg-[#F8FAFC] transition-colors">
                  @for (col of columns(); track col.key) {
                    <td
                      class="px-4 py-3 text-[#0F172A] whitespace-nowrap"
                      [class.text-center]="col.align === 'center'"
                      [class.text-right]="col.align === 'right'"
                    >
                      @if (col.cellTemplate) {
                        <ng-container *ngTemplateOutlet="col.cellTemplate; context: { $implicit: row, row: row }" />
                      } @else {
                        {{ readCell(row, col.key) }}
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
          </div>
        }

        @if (totalItems() > pageSize()) {
          <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[#E2E8F0] bg-white text-xs text-[#64748B]">
            <span>Showing page {{ page() }} of {{ totalPages() }} ({{ totalItems() }} total)</span>
            <div class="inline-flex items-center gap-1.5">
              <button
                type="button"
                class="tos-btn-secondary !min-h-[32px] !px-2.5 !py-1 text-xs"
                [disabled]="page() <= 1"
                (click)="pageChange.emit(page() - 1)"
              >
                Prev
              </button>
              <button
                type="button"
                class="tos-btn-secondary !min-h-[32px] !px-2.5 !py-1 text-xs"
                [disabled]="page() >= totalPages()"
                (click)="pageChange.emit(page() + 1)"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class TosDataTableComponent<T extends Record<string, unknown>> {
  protected readonly viewport = inject(ViewportService);
  readonly columns = input.required<TableColumn<T>[]>();
  readonly rows = input.required<T[]>();
  readonly loading = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly emptyTitle = input<string>('No records found');
  readonly emptyDescription = input<string>('Adjust filters or create a new item.');
  readonly page = input<number>(1);
  readonly pageSize = input<number>(10);
  readonly totalItems = input<number>(0);
  readonly sortKey = input<string | null>(null);
  readonly sortDir = input<'asc' | 'desc'>('asc');

  readonly sortChange = output<{ key: string; dir: 'asc' | 'desc' }>();
  readonly pageChange = output<number>();
  readonly retry = output<void>();

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(Math.max(this.totalItems(), this.rows().length) / this.pageSize())),
  );

  protected toggleSort(key: string): void {
    const nextDir: 'asc' | 'desc' = this.sortKey() === key && this.sortDir() === 'asc' ? 'desc' : 'asc';
    this.sortChange.emit({ key, dir: nextDir });
  }

  protected readCell(row: T, key: string): string {
    const val = row[key];
    return val === null || val === undefined ? '—' : String(val);
  }

  protected trackByKey(row: T, index: number): unknown {
    return row['id'] ?? index;
  }
}
