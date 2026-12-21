import { Component, inject, Injectable, signal } from '@angular/core';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'warning' | 'error' | 'info';
}

@Injectable({ providedIn: 'root' })
export class TosToastService {
  private readonly _toasts = signal<ToastMessage[]>([]);
  readonly toasts = this._toasts.asReadonly();

  show(toast: Omit<ToastMessage, 'id'>, durationMs = 4500): void {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this._toasts.update((list) => [...list.slice(-2), { ...toast, id }]);
    if (durationMs > 0 && typeof window !== 'undefined') {
      window.setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  dismiss(id: string): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }
}

@Component({
  selector: 'app-tos-toast-container',
  standalone: true,
  template: `
    <div
      class="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      aria-live="polite"
      aria-atomic="true"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="pointer-events-auto tos-card p-3.5 shadow-lg border-l-4 flex items-start justify-between gap-3"
          [class.border-l-[#16A34A]]="toast.tone === 'success'"
          [class.border-l-[#D97706]]="toast.tone === 'warning'"
          [class.border-l-[#DC2626]]="toast.tone === 'error'"
          [class.border-l-[#0755FF]]="toast.tone === 'info'"
          role="status"
        >
          <div class="min-w-0">
            <p class="text-sm font-semibold text-[#0F172A]">{{ toast.title }}</p>
            @if (toast.description) {
              <p class="text-xs text-[#64748B] mt-0.5">{{ toast.description }}</p>
            }
          </div>
          <button
            type="button"
            class="text-xs font-medium text-[#64748B] hover:text-[#0F172A] px-1.5 py-0.5 cursor-pointer"
            (click)="toastService.dismiss(toast.id)"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      }
    </div>
  `,
})
export class TosToastContainerComponent {
  protected readonly toastService = inject(TosToastService);
}
