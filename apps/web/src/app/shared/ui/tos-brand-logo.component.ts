import { Component, input } from '@angular/core';

@Component({
  selector: 'app-tos-brand-logo',
  standalone: true,
  template: `
    <div class="inline-flex items-center gap-2.5 select-none">
      <svg
        [attr.width]="size()"
        [attr.height]="size()"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="maCrestBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop stop-color="#2563EB" />
            <stop offset="1" stop-color="#14B8A6" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11" fill="url(#maCrestBg)" />
        <!-- Clean geometric M-arena crest with subtle shuttlecock crown -->
        <path
          d="M9 28.5V14.5L15.5 22.5L20 15.5L24.5 22.5L31 14.5V28.5"
          stroke="#FFFFFF"
          stroke-width="2.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="20" cy="10" r="2.2" fill="#FFFFFF" />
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
  readonly size = input<number>(36);
  readonly showWordmark = input<boolean>(true);
  readonly subtitle = input<string>('Badminton Tournament Platform');
}
