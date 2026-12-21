import { Component, input, output } from '@angular/core';

export type PanelStateKind = 'empty' | 'loading' | 'error' | 'success' | 'warning';

@Component({
  selector: 'app-tos-state-panel',
  standalone: true,
  template: `
    @if (kind() === 'loading') {
      <div class="tos-card p-6 space-y-3" role="status" aria-live="polite">
        <div class="h-4 w-1/3 rounded bg-slate-200 animate-pulse"></div>
        <div class="h-3 w-2/3 rounded bg-slate-100 animate-pulse"></div>
        <div class="h-24 w-full rounded-lg bg-slate-100 animate-pulse"></div>
        <span class="sr-only">{{ title() }}</span>
      </div>
    } @else {
      <div class="tos-card p-8 text-center flex flex-col items-center justify-center gap-2.5">
        <div
          class="h-11 w-11 rounded-full flex items-center justify-center text-lg font-bold"
          [class.bg-red-50]="kind() === 'error'"
          [class.text-[#DC2626]]="kind() === 'error'"
          [class.bg-amber-50]="kind() === 'warning'"
          [class.text-[#D97706]]="kind() === 'warning'"
          [class.bg-emerald-50]="kind() === 'success'"
          [class.text-[#16A34A]]="kind() === 'success'"
          [class.bg-slate-100]="kind() === 'empty'"
          [class.text-[#64748B]]="kind() === 'empty'"
          aria-hidden="true"
        >
          @if (kind() === 'error' || kind() === 'warning') { ! } @else if (kind() === 'success') { ✓ } @else { ○ }
        </div>
        <h3 class="text-base font-semibold text-[#0F172A]">{{ title() }}</h3>
        @if (description()) {
          <p class="text-sm text-[#64748B] max-w-md">{{ description() }}</p>
        }
        @if (actionLabel()) {
          <button type="button" class="tos-btn-secondary mt-2" (click)="action.emit()">
            {{ actionLabel() }}
          </button>
        }
      </div>
    }
  `,
})
export class TosStatePanelComponent {
  readonly kind = input<PanelStateKind>('empty');
  readonly title = input.required<string>();
  readonly description = input<string>();
  readonly actionLabel = input<string>();
  readonly action = output<void>();
}
