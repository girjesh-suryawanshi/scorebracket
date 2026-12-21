import { Component, input } from '@angular/core';

@Component({
  selector: 'app-tos-brand-logo',
  standalone: true,
  template: `
    <div class="inline-flex items-center gap-2.5 select-none">
      <svg
        [attr.width]="size()"
        [attr.height]="size()"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="url(#tosLogoGrad)" />
        <path
          d="M11 25L24 12M14.5 11.5L24.5 21.5M18 9.5L26.5 18M9.5 18L18 26.5"
          stroke="#00DCE5"
          stroke-width="2"
          stroke-linecap="round"
        />
        <circle cx="11.5" cy="24.5" r="3.5" fill="#FFFFFF" />
        <defs>
          <linearGradient id="tosLogoGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop stop-color="#06182F" />
            <stop offset="1" stop-color="#0755FF" />
          </linearGradient>
        </defs>
      </svg>
      @if (showWordmark()) {
        <div class="leading-tight">
          <div
            class="text-base font-bold tracking-tight"
            [class.text-white]="theme() === 'dark'"
            [class.text-[#06182F]]="theme() === 'light'"
          >
            Tournament<span class="text-[#00DCE5]">OS</span>
          </div>
          @if (subtitle()) {
            <div
              class="text-[11px] font-medium"
              [class.text-slate-300]="theme() === 'dark'"
              [class.text-[#64748B]]="theme() === 'light'"
            >
              {{ subtitle() }}
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class TosBrandLogoComponent {
  readonly theme = input<'dark' | 'light'>('dark');
  readonly size = input<number>(34);
  readonly showWordmark = input<boolean>(true);
  readonly subtitle = input<string>('Sports Tournament Management');
}
