import { Component, computed, input, signal } from '@angular/core';
import { MaPlayerAvatarGroupComponent, PlayerAvatarItem } from './ma-player-avatar-group.component';

@Component({
  selector: 'app-ma-court-visualizer',
  standalone: true,
  imports: [MaPlayerAvatarGroupComponent],
  template: `
    <div class="space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 text-xs font-bold text-[#14243A]">
          <span>{{ doubles() ? 'Doubles BWF Court' : 'Singles BWF Court' }}</span>
          <span class="rounded-full bg-[#F0FDFA] border border-[#99F6E4] px-2 py-0.5 text-[10px] font-bold text-[#0F766E]">
            Game {{ currentGame() }}
          </span>
        </div>
        <button
          type="button"
          class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-[#172033] cursor-pointer transition-colors"
          (click)="perspective3d.set(!perspective3d())"
        >
          {{ perspective3d() ? '2D Top-Down View' : '3D Court View' }}
        </button>
      </div>

      <div class="rounded-2xl bg-gradient-to-b from-[#0B1626] to-[#14243A] p-3 sm:p-4 overflow-hidden shadow-inner space-y-2.5">
        <div class="flex items-center justify-between gap-2 text-[11px] text-white">
          <div class="flex items-center gap-2 min-w-0">
            <app-ma-player-avatar-group
              [players]="side1Players()"
              [fallbackName]="player1Name()"
              size="sm"
              [serving]="servingSide() === 1"
              [activeMemberIndex]="servingSide() === 1 ? serverMemberIndex() : receiverMemberIndex()"
            />
            <span class="font-semibold truncate">{{ side1Label() }}</span>
          </div>
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">VS</span>
          <div class="flex items-center gap-2 min-w-0 justify-end">
            <span class="font-semibold truncate text-right">{{ side2Label() }}</span>
            <app-ma-player-avatar-group
              [players]="side2Players()"
              [fallbackName]="player2Name()"
              size="sm"
              [serving]="servingSide() === 2"
              [activeMemberIndex]="servingSide() === 2 ? serverMemberIndex() : receiverMemberIndex()"
            />
          </div>
        </div>
        <div [class]="perspective3d() ? 'ma-court-3d' : ''">
          <svg viewBox="0 0 440 220" class="w-full rounded-xl bg-emerald-700 border-2 border-emerald-950 shadow-2xl">
            <defs>
              <linearGradient id="courtSurface" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#047857" />
                <stop offset="50%" stop-color="#059669" />
                <stop offset="100%" stop-color="#047857" />
              </linearGradient>
            </defs>

            <!-- Court Mat -->
            <rect x="20" y="18" width="400" height="184" fill="url(#courtSurface)" stroke="#FFFFFF" stroke-width="2.2" />

            <!-- Singles Side Boundaries (inner tramlines) -->
            <rect
              x="20"
              y="32"
              width="400"
              height="156"
              fill="none"
              stroke="#FFFFFF"
              [attr.stroke-width]="doubles() ? 1.1 : 2.2"
              [attr.stroke-opacity]="doubles() ? 0.65 : 1"
            />

            <!-- Doubles Back Long Service Lines -->
            <line x1="42" y1="18" x2="42" y2="202" stroke="#FFFFFF" stroke-width="1.3" stroke-opacity="0.8" />
            <line x1="398" y1="18" x2="398" y2="202" stroke="#FFFFFF" stroke-width="1.3" stroke-opacity="0.8" />

            <!-- Short Service Lines -->
            <line x1="158" y1="18" x2="158" y2="202" stroke="#FFFFFF" stroke-width="1.8" />
            <line x1="282" y1="18" x2="282" y2="202" stroke="#FFFFFF" stroke-width="1.8" />

            <!-- Center Line dividing Left/Right service courts -->
            <line x1="20" y1="110" x2="158" y2="110" stroke="#FFFFFF" stroke-width="1.6" />
            <line x1="282" y1="110" x2="420" y2="110" stroke="#FFFFFF" stroke-width="1.6" />

            <!-- Highlight Active Server Box -->
            <rect
              [attr.x]="serverBox().x"
              [attr.y]="serverBox().y"
              [attr.width]="serverBox().w"
              [attr.height]="serverBox().h"
              fill="#14B8A6"
              fill-opacity="0.34"
              rx="4"
            />

            <!-- Highlight Receiver Diagonal Box -->
            <rect
              [attr.x]="receiverBox().x"
              [attr.y]="receiverBox().y"
              [attr.width]="receiverBox().w"
              [attr.height]="receiverBox().h"
              fill="#2563EB"
              fill-opacity="0.22"
              rx="4"
            />

            <!-- Net & Tape -->
            <line x1="220" y1="10" x2="220" y2="210" stroke="#E2E8F0" stroke-width="4" stroke-dasharray="4 3" />
            <circle cx="220" cy="12" r="3.5" fill="#F8FAFC" />
            <circle cx="220" cy="208" r="3.5" fill="#F8FAFC" />

            <!-- Server Marker & Shuttle -->
            <circle [attr.cx]="serverMarker().cx" [attr.cy]="serverMarker().cy" r="10" fill="#14B8A6" stroke="#FFFFFF" stroke-width="2" />
            <text [attr.x]="serverMarker().cx" [attr.y]="serverMarker().cy + 3.5" fill="#0B1626" font-size="9" font-weight="900" text-anchor="middle">S</text>

            <!-- Receiver Marker -->
            <circle [attr.cx]="receiverMarker().cx" [attr.cy]="receiverMarker().cy" r="10" fill="#2563EB" stroke="#FFFFFF" stroke-width="2" />
            <text [attr.x]="receiverMarker().cx" [attr.y]="receiverMarker().cy + 3.5" fill="#FFFFFF" font-size="9" font-weight="900" text-anchor="middle">R</text>

            <!-- Subtle Shuttle Serve Trajectory -->
            <path
              [attr.d]="'M' + serverMarker().cx + ' ' + serverMarker().cy + ' Q220 42 ' + receiverMarker().cx + ' ' + receiverMarker().cy"
              stroke="#5EEAD4"
              stroke-width="1.6"
              stroke-dasharray="4 3"
              fill="none"
            />

            <!-- Side Labels -->
            <text x="90" y="13" fill="#E2E8F0" font-size="10" font-weight="bold" text-anchor="middle">
              {{ side1Label() }}
            </text>
            <text x="350" y="13" fill="#E2E8F0" font-size="10" font-weight="bold" text-anchor="middle">
              {{ side2Label() }}
            </text>
            <text x="220" y="216" fill="#A7F3D0" font-size="9.5" font-weight="bold" text-anchor="middle">
              Serving: Side {{ servingSide() }} ({{ serviceCourtSide() }} Court) · S = Server · R = Receiver
            </text>
          </svg>
        </div>
      </div>
    </div>
  `,
})
export class MaCourtVisualizerComponent {
  readonly player1Name = input.required<string>();
  readonly player2Name = input.required<string>();
  readonly side1Players = input<PlayerAvatarItem[]>([]);
  readonly side2Players = input<PlayerAvatarItem[]>([]);
  readonly servingSide = input<number>(1);
  readonly serverMemberIndex = input<number>(0);
  readonly receiverMemberIndex = input<number>(0);
  readonly serviceCourtSide = input<string>('RIGHT');
  readonly currentGame = input<number>(1);
  readonly doubles = input<boolean>(false);

  protected readonly perspective3d = signal(true);

  protected readonly side1Label = computed(() => {
    const n = this.player1Name();
    return n.length > 22 ? n.slice(0, 20) + '…' : n;
  });

  protected readonly side2Label = computed(() => {
    const n = this.player2Name();
    return n.length > 22 ? n.slice(0, 20) + '…' : n;
  });

  protected readonly serverBox = computed(() => {
    const right = this.serviceCourtSide() === 'RIGHT';
    const topY = this.doubles() ? 20 : 34;
    const botY = 112;
    const boxH = this.doubles() ? 88 : 74;
    if (this.servingSide() === 1) {
      return { x: 44, y: right ? botY : topY, w: 112, h: boxH };
    }
    return { x: 284, y: right ? topY : botY, w: 112, h: boxH };
  });

  protected readonly receiverBox = computed(() => {
    const right = this.serviceCourtSide() === 'RIGHT';
    const topY = this.doubles() ? 20 : 34;
    const botY = 112;
    const boxH = this.doubles() ? 88 : 74;
    if (this.servingSide() === 1) {
      return { x: 284, y: right ? topY : botY, w: 112, h: boxH };
    }
    return { x: 44, y: right ? botY : topY, w: 112, h: boxH };
  });

  protected readonly serverMarker = computed(() => {
    const b = this.serverBox();
    return { cx: Math.round(b.x + b.w / 2), cy: Math.round(b.y + b.h / 2) };
  });

  protected readonly receiverMarker = computed(() => {
    const b = this.receiverBox();
    return { cx: Math.round(b.x + b.w / 2), cy: Math.round(b.y + b.h / 2) };
  });
}
