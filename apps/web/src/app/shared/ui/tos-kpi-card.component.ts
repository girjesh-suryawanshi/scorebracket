import { Component, computed, input } from '@angular/core';

export type KpiTone = 'blue' | 'green' | 'purple' | 'amber' | 'red' | 'cyan';

@Component({
  selector: 'app-tos-kpi-card',
  standalone: true,
  template: `
    <div class="tos-card p-4 flex items-center gap-3.5 transition-shadow hover:shadow-md">
      <div
        class="h-11 w-11 shrink-0 rounded-xl flex items-center justify-center font-bold text-sm"
        [class]="iconBoxClasses()"
        aria-hidden="true"
      >
        <ng-content select="[kpiIcon]" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-medium text-[#64748B] truncate">{{ label() }}</p>
          @if (badge()) {
            <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
              {{ badge() }}
            </span>
          }
        </div>
        <div class="mt-0.5 flex items-baseline gap-2">
          <p class="text-xl font-bold text-[#0F172A] tabular-nums">{{ value() }}</p>
          @if (hint()) {
            <span class="text-xs text-[#64748B] truncate">{{ hint() }}</span>
          }
        </div>
      </div>
    </div>
  `,
})
export class TosKpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input<string>();
  readonly badge = input<string>();
  readonly tone = input<KpiTone>('blue');

  protected readonly iconBoxClasses = computed(() => {
    switch (this.tone()) {
      case 'green':
        return 'bg-emerald-50 text-[#16A34A]';
      case 'purple':
        return 'bg-indigo-50 text-[#4F20F5]';
      case 'amber':
        return 'bg-amber-50 text-[#D97706]';
      case 'red':
        return 'bg-red-50 text-[#DC2626]';
      case 'cyan':
        return 'bg-cyan-50 text-[#0891B2]';
      default:
        return 'bg-blue-50 text-[#0755FF]';
    }
  });
}
