import { Component, input, output } from '@angular/core';

export interface CelebrationBannerState {
  kind: 'SET' | 'MATCH';
  title: string;
  subtitle: string;
  winnerName: string;
  opponentName?: string;
  scoreText: string;
  categoryName?: string;
  tournamentName?: string;
}

@Component({
  selector: 'app-ma-celebration-overlay',
  standalone: true,
  template: `
    @if (state(); as c) {
      @if (c.kind === 'SET') {
        <!-- Non-blocking Set Victory Celebration Ribbon (does not interrupt scorer) -->
        <div
          class="fixed top-20 right-4 z-50 w-[92vw] max-w-sm rounded-2xl border border-[#14B8A6]/40 bg-[#14243A] text-white p-4 shadow-2xl overflow-hidden ma-animate-enter pointer-events-auto"
          role="status"
          aria-live="polite"
        >
          <!-- Confetti / petals strip -->
          <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            @for (p of particles.slice(0, 12); track p.left) {
              <span
                class="absolute top-0 rounded-sm ma-confetti-piece"
                [style.left.%]="p.left"
                [style.width.px]="p.size"
                [style.height.px]="p.size"
                [style.backgroundColor]="p.color"
                [style.animationDelay.ms]="p.delay"
              ></span>
            }
          </div>

          <div class="relative flex items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <div class="h-10 w-10 rounded-xl bg-[#14B8A6]/20 border border-[#14B8A6]/40 flex items-center justify-center text-xl shrink-0 ma-animate-trophy">
                🎉
              </div>
              <div>
                <p class="text-[11px] font-extrabold uppercase tracking-wider text-[#5EEAD4]">{{ c.title }}</p>
                <p class="text-sm font-black text-white">{{ c.winnerName }}</p>
                <p class="text-xs text-slate-300 font-mono mt-0.5">{{ c.subtitle }} · {{ c.scoreText }}</p>
              </div>
            </div>
            <button
              type="button"
              class="text-xs text-slate-300 hover:text-white cursor-pointer"
              aria-label="Dismiss celebration"
              (click)="dismiss.emit()"
            >
              ✕
            </button>
          </div>
        </div>
      } @else {
        <!-- Prominent Match Victory Celebration Modal -->
        <div
          class="fixed inset-0 z-50 bg-[#0B1626]/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Match Victory Celebration"
        >
          <div class="relative w-full max-w-lg rounded-3xl bg-gradient-to-br from-[#14243A] via-[#1D3557] to-[#2563EB] text-white p-7 sm:p-8 text-center shadow-2xl border border-white/20 overflow-hidden ma-animate-enter">
            <!-- Confetti + Petals Layer -->
            <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              @for (p of particles; track p.left + '-' + p.delay) {
                <span
                  class="absolute -top-4 rounded-sm ma-confetti-piece"
                  [style.left.%]="p.left"
                  [style.width.px]="p.size"
                  [style.height.px]="p.size + 3"
                  [style.backgroundColor]="p.color"
                  [style.animationDelay.ms]="p.delay"
                ></span>
              }
            </div>

            <div class="relative space-y-4">
              <div class="mx-auto h-16 w-16 rounded-2xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center text-4xl ma-animate-trophy">
                🏆
              </div>

              <div class="space-y-1">
                <p class="text-xs font-extrabold uppercase tracking-widest text-[#5EEAD4]">
                  {{ c.categoryName || 'Badminton Championship' }}
                </p>
                <h2 class="text-3xl font-black tracking-tight text-white">{{ c.title }}</h2>
                <p class="text-xs text-slate-200">{{ c.subtitle }}</p>
              </div>

              <div class="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-1.5">
                <p class="text-[11px] uppercase tracking-wider text-amber-300 font-bold">Winner</p>
                <p class="text-2xl font-black text-white">{{ c.winnerName }}</p>
                @if (c.opponentName) {
                  <p class="text-xs text-slate-300">defeated {{ c.opponentName }}</p>
                }
                <p class="text-lg font-mono font-extrabold text-[#5EEAD4] pt-1">{{ c.scoreText }}</p>
              </div>

              <div class="pt-2 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  class="rounded-[10px] bg-white text-[#14243A] hover:bg-slate-100 px-6 py-2.5 text-sm font-extrabold cursor-pointer"
                  (click)="dismiss.emit()"
                >
                  Continue →
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    }
  `,
})
export class MaCelebrationOverlayComponent {
  readonly state = input<CelebrationBannerState | null>(null);
  readonly dismiss = output<void>();

  protected readonly particles = [
    { left: 6, size: 7, color: '#F59E0B', delay: 0 },
    { left: 14, size: 6, color: '#14B8A6', delay: 140 },
    { left: 22, size: 8, color: '#FFFFFF', delay: 80 },
    { left: 31, size: 6, color: '#38BDF8', delay: 240 },
    { left: 39, size: 7, color: '#FBBF24', delay: 60 },
    { left: 48, size: 8, color: '#14B8A6', delay: 300 },
    { left: 56, size: 6, color: '#FB7185', delay: 120 },
    { left: 65, size: 7, color: '#F59E0B', delay: 200 },
    { left: 73, size: 6, color: '#FFFFFF', delay: 90 },
    { left: 82, size: 8, color: '#38BDF8', delay: 270 },
    { left: 90, size: 7, color: '#14B8A6', delay: 160 },
    { left: 96, size: 6, color: '#FBBF24', delay: 40 },
    { left: 18, size: 6, color: '#FB7185', delay: 420 },
    { left: 44, size: 7, color: '#5EEAD4', delay: 380 },
    { left: 68, size: 7, color: '#FFFFFF', delay: 460 },
    { left: 86, size: 6, color: '#F59E0B', delay: 500 },
  ];
}
