import { Component, computed, input, signal } from '@angular/core';

export interface PlayerAvatarItem {
  playerId: string | null;
  fullName: string;
  photoUrl: string | null;
}

@Component({
  selector: 'app-ma-player-avatar-group',
  standalone: true,
  template: `
    <div class="inline-flex items-center" [class]="displayList().length > 1 ? '-space-x-2.5' : ''">
      @for (p of displayList(); track $index; let idx = $index) {
        @let url = p.photoUrl;
        @let isFailed = failedKeys().has(url ?? ('idx-' + idx));
        @let isHighlighted = serving() && (activeMemberIndex() === null || activeMemberIndex() === idx);
        <div
          class="relative shrink-0 rounded-full overflow-hidden flex items-center justify-center font-bold select-none transition-all"
          [class]="containerClasses(isHighlighted)"
          [title]="p.fullName"
        >
          @if (url && !isFailed) {
            <img
              [src]="url"
              [alt]="p.fullName"
              class="h-full w-full object-cover"
              (error)="markFailed(url)"
            />
          } @else {
            <span class="text-white tracking-tight" [class]="textClass()">
              {{ initials(p.fullName) }}
            </span>
          }
          @if (isHighlighted) {
            <span
              class="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#14B8A6] ring-2 ring-[#06182F]"
              title="Serving"
            ></span>
          }
        </div>
      }
    </div>
  `,
})
export class MaPlayerAvatarGroupComponent {
  readonly players = input<PlayerAvatarItem[]>([]);
  readonly fallbackName = input<string>('Player');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly serving = input<boolean>(false);
  readonly activeMemberIndex = input<number | null>(null);
  readonly theme = input<'dark' | 'light'>('dark');

  protected readonly failedKeys = signal<Set<string>>(new Set());

  protected readonly displayList = computed<PlayerAvatarItem[]>(() => {
    const list = this.players();
    if (list && list.length > 0) return list.slice(0, 2);
    const fb = this.fallbackName().trim();
    if (!fb) return [{ playerId: null, fullName: 'Player', photoUrl: null }];
    if (fb.includes('/')) {
      return fb
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean)
        .slice(0, 2)
        .map((name) => ({ playerId: null, fullName: name, photoUrl: null }));
    }
    return [{ playerId: null, fullName: fb, photoUrl: null }];
  });

  protected markFailed(key: string): void {
    this.failedKeys.update((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }

  protected initials(name: string): string {
    const parts = (name || 'P').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'P';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  protected containerClasses(highlighted: boolean): string {
    const sizeCls =
      this.size() === 'lg'
        ? 'h-14 w-14'
        : this.size() === 'sm'
          ? 'h-8 w-8'
          : 'h-11 w-11';
    const borderCls = highlighted
      ? 'ring-2 ring-[#22E3D1] border-2 border-[#06182F] shadow-[0_0_16px_rgba(34,227,209,0.45)]'
      : this.theme() === 'dark'
        ? 'border-2 border-white/25 bg-gradient-to-br from-[#1D4ED8] to-[#0F766E]'
        : 'border-2 border-white bg-gradient-to-br from-[#2563EB] to-[#14B8A6] shadow-sm';
    return `${sizeCls} ${borderCls}`;
  }

  protected textClass(): string {
    return this.size() === 'lg' ? 'text-base' : this.size() === 'sm' ? 'text-[10px]' : 'text-xs';
  }
}
