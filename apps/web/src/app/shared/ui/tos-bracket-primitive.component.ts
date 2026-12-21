import { Component, computed, input } from '@angular/core';

export interface BracketMatchNode {
  id: string;
  roundIndex: number;
  matchIndex: number;
  slot1Name: string;
  slot2Name: string;
  slot1Seed?: number;
  slot2Seed?: number;
  winnerSlot?: 1 | 2 | null;
  scoreSummary?: string;
}

export interface BracketRound {
  label: string;
  matches: BracketMatchNode[];
}

@Component({
  selector: 'app-tos-bracket-primitive',
  standalone: true,
  template: `
    <div class="tos-card p-4 overflow-x-auto">
      <div class="flex gap-8 min-w-max items-stretch">
        @for (round of rounds(); track round.label; let rIdx = $index) {
          <div class="flex flex-col justify-around gap-4 min-w-[210px]">
            <div class="text-xs font-semibold uppercase tracking-wider text-[#64748B] text-center pb-1 border-b border-[#E2E8F0]">
              {{ round.label }}
            </div>
            <div class="flex flex-col justify-around flex-1 gap-4">
              @for (match of round.matches; track match.id) {
                <div class="rounded-lg border border-[#E2E8F0] bg-white overflow-hidden shadow-xs text-xs">
                  <div
                    class="px-3 py-2 flex items-center justify-between gap-2 border-b border-[#F1F5F9]"
                    [class.bg-blue-50/70]="match.winnerSlot === 1"
                    [class.font-semibold]="match.winnerSlot === 1"
                  >
                    <span class="truncate text-[#0F172A]">
                      {{ match.slot1Name }}
                      @if (match.slot1Seed) {
                        <span class="text-[#64748B]">({{ match.slot1Seed }})</span>
                      }
                    </span>
                    @if (match.winnerSlot === 1) {
                      <span class="text-[#16A34A] font-bold">✓</span>
                    }
                  </div>
                  <div
                    class="px-3 py-2 flex items-center justify-between gap-2"
                    [class.bg-blue-50/70]="match.winnerSlot === 2"
                    [class.font-semibold]="match.winnerSlot === 2"
                  >
                    <span class="truncate text-[#0F172A]">
                      {{ match.slot2Name }}
                      @if (match.slot2Seed) {
                        <span class="text-[#64748B]">({{ match.slot2Seed }})</span>
                      }
                    </span>
                    @if (match.winnerSlot === 2) {
                      <span class="text-[#16A34A] font-bold">✓</span>
                    }
                  </div>
                  @if (match.scoreSummary) {
                    <div class="px-3 py-1 bg-[#F8FAFC] border-t border-[#F1F5F9] text-[11px] text-[#64748B] tabular-nums">
                      {{ match.scoreSummary }}
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class TosBracketPrimitiveComponent {
  readonly rounds = input.required<BracketRound[]>();
  protected readonly totalMatches = computed(() =>
    this.rounds().reduce((acc, r) => acc + r.matches.length, 0),
  );
}
