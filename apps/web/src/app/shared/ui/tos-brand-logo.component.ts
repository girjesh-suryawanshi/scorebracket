import { Component, input } from '@angular/core';

@Component({
  selector: 'app-tos-brand-logo',
  standalone: true,
  template: `
    <div class="inline-flex items-center gap-2.5 select-none">
      <img
        src="/images/scorebracket-logo.svg"
        [attr.width]="size()"
        [attr.height]="size()"
        alt=""
        aria-hidden="true"
        class="shrink-0 object-contain drop-shadow-xs"
      />
      @if (showWordmark()) {
        <div class="leading-tight">
          <div
            class="text-base font-extrabold tracking-tight"
            [class.text-white]="theme() === 'dark'"
            [class.text-[#14243A]]="theme() === 'light'"
          >
            Score<span class="text-[#14B8A6]">Bracket</span>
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
