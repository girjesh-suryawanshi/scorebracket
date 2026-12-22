import { Component, input } from '@angular/core';

@Component({
  selector: 'app-tos-brand-logo',
  standalone: true,
  template: `
    <div class="inline-flex items-center gap-2.5 select-none">
      <svg
        [attr.width]="size()"
        [attr.height]="size()"
        viewBox="0 0 38 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="38" height="38" rx="10" fill="url(#maLogoGrad)" />
        <!-- Court lines & feathered shuttle crest -->
        <rect x="6" y="7" width="26" height="24" rx="5" stroke="white" stroke-opacity="0.22" stroke-width="1.2" />
        <path
          d="M12 26L26 12M15.5 11.5L26.5 22.5M19 9.5L28 18.5M10 18.5L19 27.5"
          stroke="#14B8A6"
          stroke-width="2"
          stroke-linecap="round"
        />
        <circle cx="12.5" cy="25.5" r="3.5" fill="#FFFFFF" />
        <defs>
          <linearGradient id="maLogoGrad" x1="0" y1="0" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop stop-color="#14243A" />
            <stop offset="1" stop-color="#2563EB" />
          </linearGradient>
        </defs>
      </svg>
      @if (showWordmark()) {
        <div class="leading-tight">
          <div
            class="text-base font-extrabold tracking-tight"
            [class.text-white]="theme() === 'dark'"
            [class.text-[#14243A]]="theme() === 'light'"
          >
            Match<span class="text-[#14B8A6]">Arena</span>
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
  readonly subtitle = input<string>('Badminton Tournament Platform');
}
