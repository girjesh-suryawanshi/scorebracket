import { Component, input, output } from '@angular/core';

export interface StepItem {
  id: string;
  label: string;
  completed?: boolean;
}

@Component({
  selector: 'app-tos-stepper',
  standalone: true,
  template: `
    <nav aria-label="Progress steps" class="w-full overflow-x-auto py-2">
      <ol class="flex items-center min-w-max gap-2 sm:gap-4">
        @for (step of steps(); track step.id; let idx = $index; let last = $last) {
          <li class="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              (click)="onSelect(idx)"
              [disabled]="!allowStepClick() && idx > currentIndex()"
              class="group flex flex-col items-center gap-1.5 text-center disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
              [attr.aria-current]="idx === currentIndex() ? 'step' : null"
            >
              <span
                class="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold border transition-colors"
                [class.bg-[#0755FF]]="idx === currentIndex()"
                [class.border-[#0755FF]]="idx === currentIndex()"
                [class.text-white]="idx === currentIndex() || step.completed || idx < currentIndex()"
                [class.bg-[#16A34A]]="step.completed || idx < currentIndex()"
                [class.border-[#16A34A]]="step.completed || idx < currentIndex()"
                [class.bg-white]="idx > currentIndex() && !step.completed"
                [class.border-[#E2E8F0]]="idx > currentIndex() && !step.completed"
                [class.text-[#64748B]]="idx > currentIndex() && !step.completed"
              >
                @if (step.completed || idx < currentIndex()) {
                  ✓
                } @else {
                  {{ idx + 1 }}
                }
              </span>
              <span
                class="text-xs font-medium whitespace-nowrap"
                [class.text-[#0755FF]]="idx === currentIndex()"
                [class.font-semibold]="idx === currentIndex()"
                [class.text-[#0F172A]]="idx < currentIndex() || step.completed"
                [class.text-[#64748B]]="idx > currentIndex() && !step.completed"
              >
                {{ step.label }}
              </span>
            </button>
            @if (!last) {
              <div
                class="h-0.5 w-8 sm:w-12 rounded-full mb-5"
                [class.bg-[#16A34A]]="idx < currentIndex()"
                [class.bg-[#E2E8F0]]="idx >= currentIndex()"
                aria-hidden="true"
              ></div>
            }
          </li>
        }
      </ol>
    </nav>
  `,
})
export class TosStepperComponent {
  readonly steps = input.required<StepItem[]>();
  readonly currentIndex = input<number>(0);
  readonly allowStepClick = input<boolean>(false);
  readonly stepChange = output<number>();

  protected onSelect(index: number): void {
    if (this.allowStepClick() || index <= this.currentIndex()) {
      this.stepChange.emit(index);
    }
  }
}
