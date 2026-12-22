import { Component, computed, input } from '@angular/core';
import { getActiveSportProfile } from '../../core/sports/sport-profile';

@Component({
  selector: 'app-ma-sport-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide border"
      [class]="
        variant() === 'dark'
          ? 'bg-[#14B8A6]/15 text-[#5EEAD4] border-[#14B8A6]/35'
          : 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]'
      "
    >
      <span aria-hidden="true">{{ sport().accentIcon }}</span>
      <span>{{ sport().displayName }}</span>
      @if (showTagline()) {
        <span class="opacity-75 font-medium">· Active Sport</span>
      }
    </span>
  `,
})
export class MaSportBadgeComponent {
  readonly variant = input<'light' | 'dark'>('light');
  readonly showTagline = input<boolean>(false);
  protected readonly sport = computed(() => getActiveSportProfile());
}
