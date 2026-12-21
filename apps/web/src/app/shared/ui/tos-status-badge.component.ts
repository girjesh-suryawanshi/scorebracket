import { Component, computed, input } from '@angular/core';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'live';

@Component({
  selector: 'app-tos-status-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap"
      [class]="classes()"
    >
      @if (tone() === 'live') {
        <span class="h-1.5 w-1.5 rounded-full bg-[#DC2626] animate-pulse" aria-hidden="true"></span>
      } @else if (dot()) {
        <span class="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true"></span>
      }
      <span>{{ label() }}</span>
    </span>
  `,
})
export class TosStatusBadgeComponent {
  readonly label = input.required<string>();
  readonly tone = input<StatusTone>('neutral');
  readonly dot = input<boolean>(false);

  protected readonly classes = computed(() => {
    switch (this.tone()) {
      case 'success':
        return 'bg-emerald-50 text-[#15803D] border border-emerald-200';
      case 'warning':
        return 'bg-amber-50 text-[#B45309] border border-amber-200';
      case 'danger':
        return 'bg-red-50 text-[#B91C1C] border border-red-200';
      case 'live':
        return 'bg-red-50 text-[#B91C1C] border border-red-200';
      case 'info':
        return 'bg-blue-50 text-[#0755FF] border border-blue-200';
      default:
        return 'bg-slate-100 text-[#475569] border border-slate-200';
    }
  });
}
