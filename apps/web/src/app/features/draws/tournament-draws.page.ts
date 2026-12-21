import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  DrawMatchDto,
  DrawsApiService,
  DrawViewDto,
  SeedingEntryDto,
} from '../../core/draws/draws.service';
import { CategoryDto, TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

interface SvgMatchBox {
  match: DrawMatchDto;
  x: number;
  y: number;
  width: number;
  height: number;
  connectorPath?: string;
}

@Component({
  selector: 'app-tournament-draws-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosStatusBadgeComponent,
    TosStatePanelComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Draws & Fixtures"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (tournament(); as t) {
        <div class="max-w-7xl mx-auto space-y-5">
          <!-- Tournament Sub-Nav Banner matching 033-knockout-bracket-editor.png -->
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="text-xs text-[#00DCE5] font-semibold">{{ t.name }} · {{ t.status }}</p>
                <h1 class="text-2xl font-bold">Draws &amp; Competition Bracket Engine</h1>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold cursor-pointer" (click)="printBracket()">
                  Print Draw
                </button>
                <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold">
                  ← Overview
                </a>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15 text-xs font-semibold">
              @for (tab of tabs; track tab.key) {
                <button
                  type="button"
                  class="rounded-lg px-3 py-1.5 cursor-pointer transition-colors"
                  [class]="activeTab() === tab.key ? 'bg-white text-[#06182F]' : 'bg-white/10 text-white hover:bg-white/20'"
                  (click)="activeTab.set(tab.key)"
                >
                  {{ tab.label }}
                </button>
              }
            </div>
          </section>

          <!-- Main 3-Column Bracket Workspace matching 033 -->
          <div class="grid gap-4 lg:grid-cols-12 items-start">
            <!-- Left: Category Selector & Reproducibility Draw Status (3 cols) -->
            <aside class="min-w-0 lg:col-span-3 space-y-4">
              <div class="tos-card p-4 space-y-2">
                <h2 class="text-sm font-bold text-[#0F172A]">Categories</h2>
                @for (cat of categories(); track cat.id) {
                  <button
                    type="button"
                    class="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors"
                    [class]="selectedCategoryId() === cat.id ? 'bg-[#0755FF] text-white' : 'bg-[#F8FAFC] text-[#334155] hover:bg-slate-200'"
                    (click)="selectCategory(cat)"
                  >
                    <span class="truncate">{{ cat.name }}</span>
                    <span class="opacity-80">({{ cat.discipline }})</span>
                  </button>
                }
              </div>

              <div class="tos-card p-4 space-y-3 text-xs">
                <div class="flex items-center justify-between">
                  <h2 class="text-sm font-bold text-[#0F172A]">Draw Status</h2>
                  @if (draw(); as d) {
                    <app-tos-status-badge [label]="d.status" [tone]="d.status === 'PUBLISHED' ? 'success' : 'warning'" />
                  }
                </div>

                @if (draw(); as d) {
                  <ul class="space-y-1.5 text-[#334155]">
                    <li>✓ Generated (Version {{ d.versionNumber }}.0)</li>
                    <li>{{ d.validationPassed ? '✓ Validated (Zero duplicates)' : '✕ Validation Pending' }}</li>
                    <li>{{ d.status === 'PUBLISHED' ? '✓ Published & Locked' : '🕒 Draft (Slot swap enabled)' }}</li>
                  </ul>
                  <div class="pt-2 border-t border-[#F1F5F9] space-y-1 font-mono text-[11px] text-[#64748B]">
                    <p>Algo: {{ d.algorithmVersion }}</p>
                    <p>Seed: {{ d.randomSeed }}</p>
                    <p class="truncate">Hash: {{ d.inputsHash.slice(0, 16) }}…</p>
                  </div>
                } @else {
                  <p class="text-[#64748B]">Select format and generate draw for this category.</p>
                }
              </div>
            </aside>

            <!-- Center: SVG Bracket / Group / Fixtures / Seeding (6 cols or 9 cols) -->
            <section class="min-w-0 lg:col-span-6 tos-card p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 class="text-base font-bold text-[#0F172A]">
                    {{ selectedCategory()?.name ?? 'Select Category' }} — {{ drawFormat }} Draw
                  </h2>
                  <p class="text-xs text-[#64748B]">{{ entrants().length }} approved entrants ready</p>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <select class="tos-input w-40" [(ngModel)]="drawFormat" aria-label="Draw format">
                    <option value="KNOCKOUT">Knockout</option>
                    <option value="ROUND_ROBIN">Round Robin</option>
                    <option value="GROUP_TO_KNOCKOUT">Group + Knockout</option>
                  </select>
                  <button type="button" class="tos-btn-primary" [disabled]="generating() || entrants().length < 2" (click)="generateDraw()">
                    {{ generating() ? 'Generating...' : 'Generate Draw' }}
                  </button>
                  @if (draw()?.status === 'DRAFT') {
                    <button type="button" class="tos-btn-secondary" (click)="publishDraw()">Publish Draw</button>
                  }
                </div>
              </div>

              @switch (activeTab()) {
                @case ('draw') {
                  @if (!draw()) {
                    <app-tos-state-panel
                      variant="empty"
                      title="No draw generated yet"
                      description="Ensure at least 2 approved registrations exist in this category, then click Generate Draw."
                    />
                  } @else if (draw()?.format === 'KNOCKOUT') {
                    @if (draw()?.status === 'DRAFT') {
                      <p class="text-xs text-[#0755FF] font-medium">
                        {{ swapSelection() ? 'Click a second Round-1 slot to swap places (or click same slot to cancel).' : 'Draft mode: click any two Round-1 slots to swap bracket positions before publishing.' }}
                      </p>
                    }
                    <div class="overflow-x-auto border border-[#E2E8F0] rounded-xl bg-[#F8FAFC] p-4">
                      <svg
                        [attr.width]="svgDimensions().width"
                        [attr.height]="svgDimensions().height"
                        class="select-none"
                      >
                        @for (box of svgBoxes(); track box.match.id) {
                          @if (box.connectorPath) {
                            <path
                              [attr.d]="box.connectorPath"
                              fill="none"
                              stroke="#CBD5E1"
                              stroke-width="2"
                            />
                          }
                        }

                        @for (box of svgBoxes(); track box.match.id) {
                          <g [attr.transform]="'translate(' + box.x + ',' + box.y + ')'">
                            <text x="0" y="-6" class="fill-[#64748B] text-[10px] font-semibold">
                              {{ box.match.roundName }} · {{ box.match.matchCode }}
                            </text>
                            <rect
                              x="0"
                              y="0"
                              [attr.width]="box.width"
                              [attr.height]="box.height"
                              rx="8"
                              fill="#FFFFFF"
                              stroke="#CBD5E1"
                              stroke-width="1.2"
                            />
                            <line x1="0" [attr.y1]="box.height / 2" [attr.x2]="box.width" [attr.y2]="box.height / 2" stroke="#E2E8F0" />

                            @for (slot of box.match.participants; track slot.slotNumber) {
                              <g
                                class="cursor-pointer"
                                (click)="onSlotClick(box.match, slot.slotNumber)"
                              >
                                <rect
                                  x="1"
                                  [attr.y]="slot.slotNumber === 1 ? 1 : box.height / 2 + 1"
                                  [attr.width]="box.width - 2"
                                  [attr.height]="box.height / 2 - 2"
                                  rx="6"
                                  [attr.fill]="isSwapSelected(box.match.id, slot.slotNumber) ? '#DBEAFE' : 'transparent'"
                                />
                                <text
                                  x="10"
                                  [attr.y]="slot.slotNumber === 1 ? 19 : box.height / 2 + 19"
                                  [attr.class]="slot.bye ? 'fill-[#94A3B8] text-[11px] italic' : 'fill-[#0F172A] text-[11px] font-semibold'"
                                >
                                  {{ slot.displayName }}{{ slot.seedNumber ? ' (' + slot.seedNumber + ')' : '' }}
                                </text>
                              </g>
                            }
                          </g>
                        }
                      </svg>
                    </div>
                  } @else {
                    <div class="space-y-3">
                      @for (m of draw()?.matches ?? []; track m.id) {
                        <div class="rounded-xl border border-[#E2E8F0] p-3 flex items-center justify-between text-xs bg-white">
                          <span class="font-semibold text-[#0755FF]">{{ m.roundName }} ({{ m.matchCode }})</span>
                          <span class="font-semibold text-[#0F172A]">
                            {{ m.participants[0]?.displayName }} vs {{ m.participants[1]?.displayName }}
                          </span>
                          <app-tos-status-badge [label]="m.status" tone="info" />
                        </div>
                      }
                    </div>
                  }
                }

                @case ('groups') {
                  @if ((draw()?.groups?.length ?? 0) === 0) {
                    <p class="text-sm text-[#64748B]">Switch format to Group + Knockout and generate a draw to view group tables.</p>
                  } @else {
                    <div class="grid gap-4 sm:grid-cols-2">
                      @for (g of draw()?.groups ?? []; track g.id) {
                        <div class="rounded-xl border border-[#E2E8F0] p-4 space-y-2 bg-[#F8FAFC]">
                          <h3 class="text-sm font-bold text-[#0F172A]">{{ g.name }} (Top {{ g.advancingTop }} advance)</h3>
                          <ul class="text-xs space-y-1">
                            @for (member of g.members; track member) {
                              <li class="bg-white rounded px-2.5 py-1.5 border border-[#E2E8F0]">{{ member }}</li>
                            }
                          </ul>
                        </div>
                      }
                    </div>
                  }
                }

                @case ('fixtures') {
                  <div class="overflow-x-auto">
                    <table class="w-full text-xs text-left">
                      <thead class="uppercase text-[#64748B] border-b border-[#E2E8F0]">
                        <tr>
                          <th class="py-2 pr-3">Match</th>
                          <th class="py-2 px-2">Round</th>
                          <th class="py-2 px-2">Slot 1</th>
                          <th class="py-2 px-2">Slot 2</th>
                          <th class="py-2 pl-2">Status</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-[#F1F5F9]">
                        @for (m of draw()?.matches ?? []; track m.id) {
                          <tr>
                            <td class="py-2 pr-3 font-mono font-semibold">{{ m.matchCode }}</td>
                            <td class="py-2 px-2">{{ m.roundName }}</td>
                            <td class="py-2 px-2 font-semibold">{{ m.participants[0]?.displayName }}</td>
                            <td class="py-2 px-2 font-semibold">{{ m.participants[1]?.displayName }}</td>
                            <td class="py-2 pl-2"><app-tos-status-badge [label]="m.status" [tone]="m.status === 'COMPLETED' ? 'success' : 'info'" /></td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }

                @case ('seeding') {
                  <div class="space-y-3">
                    <div class="flex items-center justify-between">
                      <p class="text-xs text-[#64748B]">Auto-seed by ranking points or assign top seeds before draw generation.</p>
                      <button type="button" class="tos-btn-secondary" (click)="autoSeed()">Auto-Seed Top 8</button>
                    </div>
                    <ul class="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl text-xs">
                      @for (e of entrants(); track e.registrationId) {
                        <li class="px-3 py-2.5 flex items-center justify-between">
                          <span class="font-semibold text-[#0F172A]">{{ e.displayParticipant }}</span>
                          <span class="text-[#64748B]">Seed: <strong>{{ e.seedNumber ?? 'Unseeded' }}</strong> · {{ e.rankingPoints }} pts</span>
                        </li>
                      }
                    </ul>
                  </div>
                }
              }
            </section>

            <!-- Right: Quick Stats (3 cols) -->
            <aside class="min-w-0 lg:col-span-3 space-y-4">
              <div class="tos-card p-4 space-y-3">
                <h2 class="text-sm font-bold text-[#0F172A]">Draw Quick Stats</h2>
                <dl class="divide-y divide-[#F1F5F9] text-xs">
                  <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Approved Entrants</dt><dd class="font-bold">{{ entrants().length }}</dd></div>
                  <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Bracket Slots</dt><dd class="font-bold">{{ draw()?.bracketSize ?? 0 }}</dd></div>
                  <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Total Matches</dt><dd class="font-bold">{{ draw()?.matches?.length ?? 0 }}</dd></div>
                  <div class="py-2 flex justify-between"><dt class="text-[#64748B]">BYE Matches</dt><dd class="font-bold">{{ byeMatchCount() }}</dd></div>
                </dl>
              </div>
            </aside>
          </div>
        </div>
      }
    </app-admin-layout>
  `,
})
export class TournamentDrawsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly drawsApi = inject(DrawsApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(TosToastService);

  protected readonly tournament = signal<TournamentDetailDto | null>(null);
  protected readonly categories = computed(() => this.tournament()?.categories ?? []);
  protected readonly selectedCategoryId = signal<string | null>(null);
  protected readonly selectedCategory = computed(
    () => this.categories().find((c) => c.id === this.selectedCategoryId()) ?? null,
  );
  protected readonly entrants = signal<SeedingEntryDto[]>([]);
  protected readonly draw = signal<DrawViewDto | null>(null);
  protected readonly activeTab = signal<'draw' | 'groups' | 'fixtures' | 'seeding'>('draw');
  protected readonly generating = signal(false);
  protected readonly swapSelection = signal<{ matchId: string; slotNumber: number } | null>(null);

  protected drawFormat = 'KNOCKOUT';

  protected readonly tabs: { key: 'draw' | 'groups' | 'fixtures' | 'seeding'; label: string }[] = [
    { key: 'draw', label: 'Draw View' },
    { key: 'groups', label: 'Group Stage' },
    { key: 'fixtures', label: 'Fixtures List' },
    { key: 'seeding', label: 'Seeding' },
  ];

  protected readonly byeMatchCount = computed(
    () => (this.draw()?.matches ?? []).filter((m) => m.bye).length,
  );

  protected readonly svgBoxes = computed<SvgMatchBox[]>(() => {
    const d = this.draw();
    if (!d || d.format !== 'KNOCKOUT' || d.matches.length === 0) return [];

    const colWidth = 220;
    const colGap = 44;
    const boxW = 190;
    const boxH = 56;
    const baseGap = 86;

    const maxRound = Math.max(...d.matches.map((m) => m.roundNumber));
    const coords = new Map<string, { x: number; y: number }>();

    for (let r = 1; r <= maxRound; r++) {
      const roundMatches = d.matches
        .filter((m) => m.roundNumber === r)
        .sort((a, b) => a.matchOrder - b.matchOrder);
      const stepY = baseGap * Math.pow(2, r - 1);
      const offsetY = 24 + (stepY - baseGap) / 2;
      const x = 16 + (r - 1) * (colWidth + colGap);
      roundMatches.forEach((m, idx) => {
        coords.set(m.id, { x, y: offsetY + idx * stepY });
      });
    }

    return d.matches.map((m) => {
      const pos = coords.get(m.id)!;
      let connectorPath: string | undefined;
      if (m.nextMatchId && coords.has(m.nextMatchId)) {
        const nextPos = coords.get(m.nextMatchId)!;
        const startX = pos.x + boxW;
        const startY = pos.y + boxH / 2;
        const endX = nextPos.x;
        const endY = nextPos.y + boxH / 2;
        const midX = (startX + endX) / 2;
        connectorPath = `M ${startX} ${startY} H ${midX} V ${endY} H ${endX}`;
      }
      return { match: m, x: pos.x, y: pos.y, width: boxW, height: boxH, connectorPath };
    });
  });

  protected readonly svgDimensions = computed(() => {
    const boxes = this.svgBoxes();
    if (boxes.length === 0) return { width: 640, height: 320 };
    const maxX = Math.max(...boxes.map((b) => b.x + b.width)) + 32;
    const maxY = Math.max(...boxes.map((b) => b.y + b.height)) + 32;
    return { width: Math.max(640, maxX), height: Math.max(320, maxY) };
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.route.snapshot.paramMap.get('id');
    if (orgId && tid) {
      this.tourneyApi.getTournament(orgId, tid).subscribe((t) => {
        this.tournament.set(t);
        if (t.categories.length > 0) {
          this.selectCategory(t.categories[0]);
        }
      });
    }
  }

  protected selectCategory(cat: CategoryDto): void {
    this.selectedCategoryId.set(cat.id);
    this.drawFormat = cat.drawFormat || 'KNOCKOUT';
    this.swapSelection.set(null);
    this.loadCategoryState(cat.id);
  }

  protected loadCategoryState(categoryId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;

    this.drawsApi.listSeedings(orgId, tid, categoryId).subscribe((list) => this.entrants.set(list));
    this.drawsApi.getDraw(orgId, tid, categoryId).subscribe({
      next: (d) => this.draw.set(d),
      error: () => this.draw.set(null),
    });
  }

  protected generateDraw(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;

    this.generating.set(true);
    this.drawsApi.generateDraw(orgId, tid, cid, this.drawFormat).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.generating.set(false);
        this.toast.show({ title: `Draw generated (v${d.versionNumber}).`, tone: 'success' });
      },
      error: (err) => {
        this.generating.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Draw generation failed.', tone: 'error' });
      },
    });
  }

  protected autoSeed(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi.autoSeed(orgId, tid, cid, 8).subscribe((list) => {
      this.entrants.set(list);
      this.toast.show({ title: 'Top seeds assigned from ranking points.', tone: 'success' });
    });
  }

  protected publishDraw(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi.publishDraw(orgId, tid, cid).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.toast.show({ title: 'Draw published cleanly.', tone: 'success' });
      },
    });
  }

  protected onSlotClick(match: DrawMatchDto, slotNumber: number): void {
    if (this.draw()?.status !== 'DRAFT' || match.roundNumber !== 1) return;
    const cur = this.swapSelection();
    if (!cur) {
      this.swapSelection.set({ matchId: match.id, slotNumber });
      return;
    }
    if (cur.matchId === match.id && cur.slotNumber === slotNumber) {
      this.swapSelection.set(null);
      return;
    }
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi
      .swapSlots(orgId, tid, cid, cur.matchId, cur.slotNumber, match.id, slotNumber)
      .subscribe({
        next: (updated) => {
          this.draw.set(updated);
          this.swapSelection.set(null);
          this.toast.show({ title: 'Draw slots swapped.', tone: 'success' });
        },
        error: (err) => {
          this.swapSelection.set(null);
          this.toast.show({ title: err?.error?.detail ?? 'Swap failed.', tone: 'error' });
        },
      });
  }

  protected isSwapSelected(matchId: string, slotNumber: number): boolean {
    const s = this.swapSelection();
    return !!s && s.matchId === matchId && s.slotNumber === slotNumber;
  }

  protected printBracket(): void {
    if (typeof window !== 'undefined') window.print();
  }
}
