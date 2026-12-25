import { A11yModule } from '@angular/cdk/a11y';
import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-tos-modal-shell',
  standalone: true,
  imports: [A11yModule],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#06182F]/55 backdrop-blur-[1px] p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title()"
        (keydown.escape)="closed.emit()"
      >
        <div
          cdkTrapFocus
          cdkTrapFocusAutoCapture
          class="tos-card w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[90vh] rounded-b-none sm:rounded-b-[14px] rounded-t-2xl flex flex-col overflow-hidden shadow-2xl"
        >
          <header class="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-[#E2E8F0]">
            <div class="min-w-0">
              <h2 class="text-base font-bold text-[#0F172A] truncate">{{ title() }}</h2>
              @if (subtitle()) {
                <p class="text-xs text-[#64748B] mt-0.5 line-clamp-2">{{ subtitle() }}</p>
              }
            </div>
            <button
              type="button"
              class="h-11 w-11 sm:h-8 sm:w-8 shrink-0 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] cursor-pointer"
              aria-label="Close dialog"
              (click)="closed.emit()"
            >
              ✕
            </button>
          </header>

          <div class="p-4 sm:p-5 overflow-y-auto flex-1">
            <ng-content />
          </div>

          <footer class="px-4 py-3 sm:px-5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-end gap-2.5">
            <ng-content select="[modalActions]" />
          </footer>
        </div>
      </div>
    }
  `,
})
export class TosModalShellComponent {
  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly closed = output<void>();
}
