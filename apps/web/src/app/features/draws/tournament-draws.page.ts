import { DragDropModule, CdkDragDrop } from '@angular/cdk/drag-drop';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ViewportService } from '../../core/layout/viewport.service';
import {
  DrawMatchDto,
  DrawReadinessDto,
  DrawRevisionDto,
  DrawsApiService,
  DrawViewDto,
  SeedingEntryDto,
  SeparationPreviewDto,
} from '../../core/draws/draws.service';
import { TeamTieApiService, TeamTieDto } from '../../core/teamties/team-tie.service';
import { CategoryDto, TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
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
  highlighted?: boolean;
  dimmed?: boolean;
}

interface SvgRoundHeader {
  roundNumber: number;
  roundName: string;
  matchCount: number;
  x: number;
  width: number;
}

@Component({
  selector: 'app-tournament-draws-page',
  standalone: true,
  imports: [
    DatePipe,
    DragDropModule,
    FormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosStatusBadgeComponent,
    TosStatePanelComponent,
    TosModalShellComponent,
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
        <div class="max-w-[1480px] mx-auto space-y-4">
          <!-- Pro Bracket Studio Header & Horizontal Category Ribbon -->
          <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 space-y-3.5 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="text-xs text-[#00DCE5] font-semibold">{{ t.name }} · {{ t.status }}</p>
                <h1 class="text-2xl font-bold tracking-tight">Draws &amp; Competition Bracket Engine</h1>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  class="rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  (click)="showAuditPanel.set(!showAuditPanel())"
                >
                  {{ showAuditPanel() ? 'Hide Stats & Hash ▲' : '📊 Stats & Hash ▾' }}
                </button>
                @if (selectedCategoryId(); as cid) {
                  <a
                    [href]="categoryDrawPdfUrl(t.organizationId, t.id, cid, 'A4')"
                    download
                    class="rounded-lg bg-white text-[#06182F] hover:bg-slate-100 px-3 py-1.5 text-xs font-bold"
                  >
                    ⬇ Download Draw PDF (A4)
                  </a>
                  <a
                    [href]="categoryDrawPdfUrl(t.organizationId, t.id, cid, 'A3')"
                    download
                    class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    A3 Sheet PDF
                  </a>
                }
                <a
                  [href]="tournamentDrawPdfUrl(t.organizationId, t.id, 'A4')"
                  download
                  class="rounded-lg bg-[#14B8A6] hover:bg-[#0D9488] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Full Tournament PDF
                </a>
                <a
                  [href]="whatsappShareDrawUrl(t)"
                  target="_blank"
                  rel="noopener"
                  class="rounded-lg bg-emerald-500 hover:bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  WhatsApp Share Draw ↗
                </a>
                <button type="button" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold cursor-pointer" (click)="printBracket()">
                  Print View
                </button>
                <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold">
                  ← Overview
                </a>
              </div>
            </div>

            <!-- Horizontal Category Pill Ribbon -->
            @if (categories().length > 0) {
              <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15">
                <span class="text-[11px] font-bold uppercase tracking-wider text-white/70 mr-1">Categories:</span>
                @for (cat of categories(); track cat.id) {
                  <button
                    type="button"
                    class="rounded-full px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
                    [class]="selectedCategoryId() === cat.id ? 'bg-white text-[#06182F] shadow-sm ring-2 ring-[#14B8A6]/60' : 'bg-white/10 text-white hover:bg-white/20'"
                    (click)="selectCategory(cat)"
                  >
                    <span>{{ cat.name }}</span>
                    <span class="text-[10px] opacity-75">({{ cat.discipline }})</span>
                  </button>
                }
              </div>
            }

            <!-- View Mode Segmented Navigation -->
            <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/15 text-xs font-semibold">
              @for (tab of tabs; track tab.key) {
                <button
                  type="button"
                  class="rounded-lg px-3 py-1.5 cursor-pointer transition-colors"
                  [class]="activeTab() === tab.key ? 'bg-white text-[#06182F] shadow-xs' : 'bg-white/10 text-white hover:bg-white/20'"
                  (click)="activeTab.set(tab.key)"
                >
                  {{ tab.label }}
                </button>
              }
            </div>
          </section>

          <!-- Collapsible Stats & Reproducibility Audit Strip -->
          @if (showAuditPanel()) {
            <section class="tos-card p-4 bg-[#F8FAFC] border border-[#CBD5E1] grid gap-4 md:grid-cols-2 items-center text-xs">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div class="rounded-lg border border-slate-200 bg-white p-2">
                  <p class="text-[10px] text-[#64748B]">Approved Entrants</p>
                  <p class="text-sm font-extrabold text-[#0F172A]">{{ entrants().length }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white p-2">
                  <p class="text-[10px] text-[#64748B]">Bracket Slots</p>
                  <p class="text-sm font-extrabold text-[#0F172A]">{{ draw()?.bracketSize ?? 0 }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white p-2">
                  <p class="text-[10px] text-[#64748B]">Total Matches</p>
                  <p class="text-sm font-extrabold text-[#0F172A]">{{ draw()?.matches?.length ?? 0 }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white p-2">
                  <p class="text-[10px] text-[#64748B]">BYE Matches</p>
                  <p class="text-sm font-extrabold text-[#2563EB]">{{ byeMatchCount() }}</p>
                </div>
              </div>
              @if (draw(); as d) {
                <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                  <div class="space-y-0.5 text-[#334155]">
                    <p class="font-semibold">
                      v{{ d.versionNumber }}.0 · {{ d.validationPassed ? '✓ Validated (Zero duplicates)' : '✕ Validation Pending' }} ·
                      {{ d.status === 'PUBLISHED' ? '✓ Published & Locked' : '🕒 Draft (Slot swap enabled)' }}
                    </p>
                    <p class="font-mono text-[11px] text-[#64748B]">
                      Algo: {{ d.algorithmVersion }} · Seed: {{ d.randomSeed }} · Hash: {{ d.inputsHash.slice(0, 16) }}…
                    </p>
                  </div>
                  <app-tos-status-badge [label]="d.status" [tone]="d.status === 'PUBLISHED' ? 'success' : 'warning'" />
                </div>
              } @else {
                <p class="text-[#64748B]">No draw generated yet for this category. Click Generate Draw below.</p>
              }
            </section>
          }

          <!-- Compact 6-Step Guided Draw Workflow & Smart Readiness Advisor -->
          <section class="tos-card p-3.5 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">Guided Draw Workflow</span>
                <h2 class="text-sm font-bold text-[#14243A]">Step-by-Step Draw Creation &amp; Smart Readiness Check</h2>
              </div>
              <button
                type="button"
                class="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                (click)="showDrawTips.set(!showDrawTips())"
              >
                {{ showDrawTips() ? 'Hide Draw Tips ▲' : '? What are BYEs, Seeds & Knockout?' }}
              </button>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
              @for (gs of guidedDrawSteps(); track gs.step) {
                <div
                  class="rounded-xl border px-2.5 py-1.5 flex items-center gap-2"
                  [class]="gs.done ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950' : (gs.active ? 'border-[#2563EB] bg-[#EFF6FF] text-[#14243A]' : 'border-slate-200 bg-[#F8FAFC] text-[#64748B]')"
                >
                  <span
                    class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                    [class]="gs.done ? 'bg-[#16A34A] text-white' : (gs.active ? 'bg-[#2563EB] text-white' : 'bg-slate-300 text-white')"
                  >
                    {{ gs.done ? '✓' : gs.step }}
                  </span>
                  <div class="min-w-0">
                    <p class="font-bold truncate">{{ gs.title }}</p>
                    <p class="text-[10px] opacity-80 truncate">{{ gs.subtitle }}</p>
                  </div>
                </div>
              }
            </div>

            @if (showDrawTips()) {
              <div class="grid gap-2 sm:grid-cols-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-[#334155]">
                <div>
                  <p class="font-bold text-[#14243A]">Knockout vs Round Robin</p>
                  <p class="text-[11px] text-[#64748B] mt-0.5">Knockout eliminates losers after each match (fastest for 8+ entries). Round Robin plays everyone against everyone (ideal for 3–6 entries).</p>
                </div>
                <div>
                  <p class="font-bold text-[#14243A]">What is a BYE?</p>
                  <p class="text-[11px] text-[#64748B] mt-0.5">When entrant counts are not 4, 8, 16, or 32, BYEs let top seeds advance cleanly to Round 2 without an opponent.</p>
                </div>
                <div>
                  <p class="font-bold text-[#14243A]">Seeding &amp; Publishing Safety</p>
                  <p class="text-[11px] text-[#64748B] mt-0.5">Seeding places top players in opposite bracket halves. Publishing locks slots so scoring &amp; schedules never break; unlock anytime with an audit reason.</p>
                </div>
              </div>
            }

            @if (readiness(); as rd) {
              <div class="grid gap-3 lg:grid-cols-12 items-center pt-1.5 border-t border-slate-100">
                <div class="lg:col-span-4 grid grid-cols-4 gap-1.5 text-center text-xs">
                  <div class="rounded-lg border border-slate-200 bg-white py-1.5 px-1">
                    <p class="text-[10px] text-[#64748B]">Approved</p>
                    <p class="text-sm font-extrabold text-[#16A34A]">{{ rd.approvedEligible }}</p>
                  </div>
                  <div class="rounded-lg border border-slate-200 bg-white py-1.5 px-1">
                    <p class="text-[10px] text-[#64748B]">Pending</p>
                    <p class="text-sm font-extrabold text-[#F59E0B]">{{ rd.pendingRegistrations }}</p>
                  </div>
                  <div class="rounded-lg border border-slate-200 bg-white py-1.5 px-1">
                    <p class="text-[10px] text-[#64748B]">Inc. Dbl</p>
                    <p class="text-sm font-extrabold text-[#DC2626]">{{ rd.incompleteDoublesCount }}</p>
                  </div>
                  <div class="rounded-lg border border-slate-200 bg-white py-1.5 px-1">
                    <p class="text-[10px] text-[#64748B]">Auto BYEs</p>
                    <p class="text-sm font-extrabold text-[#2563EB]">{{ rd.requiredByes }}</p>
                  </div>
                </div>
                <div class="lg:col-span-8 space-y-1 text-xs">
                  @for (msg of rd.guidanceMessages; track msg) {
                    <p class="rounded-lg bg-[#EFF6FF] px-3 py-1 text-[#1E3A8A] font-medium">💡 {{ msg }}</p>
                  }
                  @if (rd.incompleteEntries.length > 0) {
                    <div class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-950">
                      <strong>Needs Partner Attention:</strong>
                      @for (inc of rd.incompleteEntries; track inc.registrationId; let last = $last) {
                        <span>{{ inc.participantName }} ({{ inc.registrationCode }}){{ last ? '' : ', ' }}</span>
                      }
                      — <a [routerLink]="['/app/tournaments', t.id, 'registrations']" class="font-bold text-[#2563EB] underline">Resolve in Registrations →</a>
                    </div>
                  }
                </div>
              </div>
            }
          </section>

          <!-- Full-Width Pro Bracket Studio Workspace -->
          <section class="tos-card p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-2.5">
                  <div>
                    <h2 class="text-base font-bold text-[#0F172A]">
                      {{ selectedCategory()?.name ?? 'Select Category' }} — {{ drawFormat }} Draw
                    </h2>
                    <p class="text-xs text-[#64748B]">
                      {{ entrants().length }} approved entrants ready
                      @if (draw(); as d) {
                        · {{ d.matches.length }} matches · Version {{ d.versionNumber }}.0
                      }
                    </p>
                  </div>
                  @if (draw(); as d) {
                    <app-tos-status-badge [label]="d.status" [tone]="d.status === 'PUBLISHED' ? 'success' : 'warning'" />
                  }
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <select class="tos-input w-36" [(ngModel)]="drawFormat" aria-label="Draw format">
                    <option value="KNOCKOUT">Knockout</option>
                    <option value="ROUND_ROBIN">Round Robin</option>
                    <option value="GROUP_TO_KNOCKOUT">Group + Knockout</option>
                  </select>
                  <select class="tos-input w-40" [(ngModel)]="separationMode" aria-label="Separation mode">
                    <option value="NONE">No Club Separation</option>
                    <option value="FIRST_ROUND">Separate Attribute (R1 / Groups)</option>
                  </select>
                  @if (drawFormat === 'GROUP_TO_KNOCKOUT') {
                    <input type="number" min="2" max="16" class="tos-input w-20" [(ngModel)]="groupCount" placeholder="Groups" aria-label="Group count" title="Number of groups" />
                  }
                  <button type="button" class="tos-btn-primary cursor-pointer" [disabled]="generating() || entrants().length < 2" (click)="generateDraw()">
                    {{ generating() ? 'Generating...' : 'Generate Draw' }}
                  </button>
                  <button type="button" class="tos-btn-secondary cursor-pointer" [disabled]="entrants().length < 2" (click)="toggleSeparationConfigurator()">
                    ⚙ Attribute Separation
                  </button>
                  <button type="button" class="tos-btn-secondary cursor-pointer" [disabled]="generating() || entrants().length < 2" (click)="createManualDraw(false)" title="Create editable draft in custom seed/list order">
                    Manual Draw
                  </button>
                  <button type="button" class="tos-btn-secondary cursor-pointer" [disabled]="generating()" (click)="createManualDraw(true)" title="Create empty bracket slots and drag entrants manually">
                    Blank Bracket
                  </button>
                  @if (draw()?.format === 'KNOCKOUT') {
                    <button type="button" class="tos-btn-secondary cursor-pointer" (click)="generatePlate()">
                      Generate Plate Bracket
                    </button>
                  }
                  @if (draw()?.status === 'DRAFT') {
                    <button type="button" class="tos-btn-secondary cursor-pointer" (click)="publishModalOpen.set(true)">Review &amp; Publish</button>
                    <button type="button" class="tos-btn-secondary cursor-pointer" (click)="publishDraw()">Publish Draw</button>
                  } @else if (draw()?.status === 'PUBLISHED') {
                    <button type="button" class="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 cursor-pointer" (click)="showUnlockPanel.set(!showUnlockPanel())">
                      🔓 Unlock Published Draw
                    </button>
                  }
                </div>
              </div>

              @if (showSeparationConfig()) {
                <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p class="font-bold text-[#0F172A]">Custom Draw Separation Attribute &amp; Group Assignment</p>
                      <p class="text-[11px] text-[#64748B]">Separate participants by city, club, region, or any registration custom field (e.g. Region: Indore → Group A, Ujjain → Group B).</p>
                    </div>
                    <button type="button" class="tos-btn-secondary !min-h-[34px] px-3 text-xs cursor-pointer" (click)="runSeparationPreview()">
                      🔍 Preview Separation
                    </button>
                  </div>
                  <div class="grid gap-2.5 sm:grid-cols-3">
                    <div>
                      <label for="dr-sep-key" class="block font-semibold text-[#334155] mb-1">Attribute Key</label>
                      <input id="dr-sep-key" type="text" class="tos-input font-mono" [(ngModel)]="separationAttributeKey" placeholder="e.g. region, city, club_name (empty = club)" />
                    </div>
                    <div>
                      <label for="dr-sep-val" class="block font-semibold text-[#334155] mb-1">Attribute Value → Group</label>
                      <input id="dr-sep-val" type="text" class="tos-input" [(ngModel)]="sepMapValInput" placeholder="e.g. Indore" />
                    </div>
                    <div class="flex items-end gap-2">
                      <select class="tos-input flex-1" [(ngModel)]="sepMapGroupInput" aria-label="Target group">
                        <option value="A">Group A</option>
                        <option value="B">Group B</option>
                        <option value="C">Group C</option>
                        <option value="D">Group D</option>
                      </select>
                      <button type="button" class="tos-btn-secondary !min-h-[38px] px-3 text-xs cursor-pointer" (click)="addSepMapping()">+ Map</button>
                    </div>
                  </div>
                  @if (sepMappingEntries().length > 0) {
                    <div class="flex flex-wrap gap-1.5">
                      @for (entry of sepMappingEntries(); track entry.val) {
                        <span class="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF]">
                          {{ entry.val }} → Group {{ entry.group }}
                          <button type="button" class="font-bold hover:text-red-600 cursor-pointer" (click)="removeSepMapping(entry.val)">✕</button>
                        </span>
                      }
                    </div>
                  }
                  @if (separationPreview(); as sp) {
                    <div class="rounded-lg bg-white border border-[#E2E8F0] p-3 space-y-2">
                      @if (sp.warnings.length > 0) {
                        <div class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900 space-y-0.5">
                          @for (w of sp.warnings; track w) { <p>⚠ {{ w }}</p> }
                        </div>
                      }
                      <div class="grid gap-2 sm:grid-cols-2">
                        @for (pg of sp.previewGroups; track pg.groupCode) {
                          <div class="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                            <p class="font-bold text-[#0755FF]">{{ pg.groupCode }}</p>
                            <ul class="text-[11px] text-[#334155] space-y-0.5 mt-1">
                              @for (member of pg.participants; track member) { <li>• {{ member }}</li> }
                            </ul>
                          </div>
                        }
                      </div>
                    </div>
                  }
                </div>
              }

              @if ((draw()?.separationWarnings?.length ?? 0) > 0) {
                <div class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 space-y-1">
                  <p class="font-bold">Separation Advisory</p>
                  @for (w of draw()?.separationWarnings ?? []; track w) {
                    <p class="text-[11px]">• {{ w }}</p>
                  }
                </div>
              }

              @if (showUnlockPanel() && draw()?.status === 'PUBLISHED') {
                <div class="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 space-y-2.5 text-xs">
                  <p class="font-bold text-amber-900">
                    Warning: Unlocking a published draw reopens editing and logs an audit revision. Started or completed matches remain protected.
                  </p>
                  <div class="flex flex-wrap gap-2">
                    <input type="text" [(ngModel)]="unlockReason" placeholder="Reason for unlocking draw (required)..." class="tos-input flex-1" aria-label="Unlock draw reason" />
                    <button type="button" class="tos-btn-primary cursor-pointer" (click)="unlockPublishedDraw()">Confirm Unlock</button>
                    <button type="button" class="tos-btn-secondary cursor-pointer" (click)="showUnlockPanel.set(false)">Cancel</button>
                  </div>
                </div>
              }

              @switch (activeTab()) {
                @case ('draw') {
                  @if (draw()?.format === 'KNOCKOUT' && plateMatchCount() > 0) {
                    <div class="flex gap-2 pb-1">
                      <button type="button" class="rounded-lg px-3 py-1 text-xs font-bold cursor-pointer"
                        [class]="bracketStageFilter() === 'MAIN' ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#334155]'"
                        (click)="bracketStageFilter.set('MAIN')">Main Bracket</button>
                      <button type="button" class="rounded-lg px-3 py-1 text-xs font-bold cursor-pointer"
                        [class]="bracketStageFilter() === 'PLATE' ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#334155]'"
                        (click)="bracketStageFilter.set('PLATE')">Plate / Consolation ({{ plateMatchCount() }})</button>
                    </div>
                  }
                  @if (!draw()) {
                    <app-tos-state-panel
                      variant="empty"
                      title="No draw generated yet"
                      description="Ensure at least 2 approved registrations exist in this category, then click Generate Draw."
                    />
                  } @else if (draw()?.format === 'KNOCKOUT') {
                    <!-- Pro Bracket Studio Canvas Toolbar (Search, Zoom, Fit, Fullscreen) -->
                    <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs">
                      <div class="flex flex-wrap items-center gap-2">
                        @if (draw()?.status === 'DRAFT') {
                          <span class="rounded-md bg-[#DBEAFE] px-2 py-1 text-[11px] font-semibold text-[#1E3A8A]">
                            {{ swapSelection() ? 'Click a second Round-1 slot to swap places (or click same slot to cancel).' : 'Draft mode: click any two Round-1 slots to swap bracket positions before publishing.' }}
                          </span>
                        } @else {
                          <span class="text-[11px] font-medium text-[#64748B]">Click a published match or highlight any player path below.</span>
                        }
                      </div>

                      <div class="flex flex-wrap items-center gap-2">
                        <div class="relative">
                          <input
                            type="search"
                            class="tos-input !min-h-[32px] w-48 sm:w-56 pl-2.5 pr-7 text-xs"
                            [ngModel]="bracketSearchQuery()"
                            (ngModelChange)="bracketSearchQuery.set($event)"
                            placeholder="Highlight player or seed path..."
                            aria-label="Highlight player or seed in bracket"
                          />
                          @if (bracketSearchQuery().trim()) {
                            <button
                              type="button"
                              class="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                              aria-label="Clear highlight search"
                              (click)="bracketSearchQuery.set('')"
                            >
                              ✕
                            </button>
                          }
                        </div>
                        @if (!viewport.isBelowMd()) {
                          <div class="inline-flex items-center rounded-lg border border-[#CBD5E1] bg-white overflow-hidden">
                            <button type="button" class="px-2 py-1 font-bold text-[#334155] hover:bg-slate-100 cursor-pointer" aria-label="Zoom out bracket" (click)="adjustZoom(-0.15)">−</button>
                            <span class="px-2 py-1 font-mono text-[11px] font-semibold text-[#0F172A] border-x border-[#E2E8F0]">{{ Math.round(bracketZoom() * 100) }}%</span>
                            <button type="button" class="px-2 py-1 font-bold text-[#334155] hover:bg-slate-100 cursor-pointer" aria-label="Zoom in bracket" (click)="adjustZoom(0.15)">+</button>
                            <button type="button" class="px-2.5 py-1 font-semibold text-[#2563EB] hover:bg-[#EFF6FF] border-l border-[#E2E8F0] cursor-pointer" (click)="fitBracketToWidth()">Fit</button>
                          </div>
                          <button
                            type="button"
                            class="rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-100 px-2.5 py-1 font-semibold text-[#0F172A] cursor-pointer"
                            (click)="fullscreenBracket.set(!fullscreenBracket())"
                          >
                            {{ fullscreenBracket() ? 'Exit Fullscreen' : '⛶ Fullscreen' }}
                          </button>
                        }
                      </div>
                    </div>

                    @if (viewport.isBelowMd()) {
                      <!-- Mobile Round-by-Round Cards (< md) with touch tap-to-swap -->
                      <div class="space-y-3">
                      @for (m of filteredBracketMatches(); track m.id) {
                        <div class="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2.5 shadow-xs">
                          <div class="flex items-center justify-between gap-2 text-xs">
                            <span class="font-bold text-[#0755FF]">{{ m.roundName }} · {{ m.matchCode }}</span>
                            <div class="flex items-center gap-1.5">
                              @if (m.scoreSummary) {
                                <span class="rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-[10px] font-bold text-[#334155]">{{ m.scoreSummary }}</span>
                              }
                              <app-tos-status-badge [label]="m.status" [tone]="m.status === 'COMPLETED' ? 'success' : 'info'" />
                            </div>
                          </div>
                          <div class="space-y-1.5">
                            @for (slot of m.participants; track slot.slotNumber) {
                              <button
                                type="button"
                                class="w-full min-h-[44px] rounded-lg border px-3 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                                [class]="isSwapSelected(m.id, slot.slotNumber)
                                  ? 'border-[#0755FF] bg-[#DBEAFE] text-[#06182F]'
                                  : (m.winnerRegistrationId && m.winnerRegistrationId === slot.registrationId
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]')"
                                (click)="onSlotClick(m, slot.slotNumber)"
                              >
                                <div class="flex items-center gap-2 min-w-0">
                                  @if (slot.seedNumber) {
                                    <span class="inline-flex items-center justify-center rounded bg-[#14243A] px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0">#{{ slot.seedNumber }}</span>
                                  }
                                  <span class="truncate" [class.italic]="slot.bye" [class.text-slate-400]="slot.bye">
                                    {{ slot.displayName }}
                                  </span>
                                </div>
                                @if (m.winnerRegistrationId && m.winnerRegistrationId === slot.registrationId) {
                                  <span class="text-xs font-bold text-[#16A34A] shrink-0">✓</span>
                                } @else if (draw()?.status === 'DRAFT' && m.roundNumber === 1) {
                                  <span class="text-[10px] font-bold text-[#2563EB] shrink-0">
                                    {{ isSwapSelected(m.id, slot.slotNumber) ? 'Selected' : 'Tap to Swap' }}
                                  </span>
                                }
                              </button>
                            }
                          </div>
                        </div>
                      }
                      </div>
                    } @else {
                      <!-- Desktop Visual SVG Bracket (>= md) with Fullscreen & Zoom -->
                      <div [class]="fullscreenBracket() ? 'fixed inset-0 z-50 bg-[#F8FAFC] p-5 flex flex-col gap-3' : ''">
                        @if (fullscreenBracket()) {
                          <div class="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2E8F0] rounded-xl px-4 py-2.5 shadow-xs">
                            <div>
                              <p class="text-sm font-bold text-[#0F172A]">{{ selectedCategory()?.name }} — Fullscreen Bracket</p>
                              <p class="text-xs text-[#64748B]">Search, zoom, or click Round-1 draft slots to adjust matchups.</p>
                            </div>
                            <div class="flex items-center gap-2">
                              <div class="inline-flex items-center rounded-lg border border-[#CBD5E1] bg-white overflow-hidden text-xs">
                                <button type="button" class="px-2.5 py-1 font-bold hover:bg-slate-100 cursor-pointer" (click)="adjustZoom(-0.15)">−</button>
                                <span class="px-2.5 py-1 font-mono text-[11px] font-semibold border-x border-[#E2E8F0]">{{ Math.round(bracketZoom() * 100) }}%</span>
                                <button type="button" class="px-2.5 py-1 font-bold hover:bg-slate-100 cursor-pointer" (click)="adjustZoom(0.15)">+</button>
                                <button type="button" class="px-2.5 py-1 font-semibold text-[#2563EB] hover:bg-[#EFF6FF] border-l border-[#E2E8F0] cursor-pointer" (click)="fitBracketToWidth()">Fit</button>
                              </div>
                              <button type="button" class="tos-btn-primary !min-h-[34px] px-3 text-xs cursor-pointer" (click)="fullscreenBracket.set(false)">
                                Exit Fullscreen ✕
                              </button>
                            </div>
                          </div>
                        }
                        <div class="overflow-auto border border-[#E2E8F0] rounded-xl bg-[#F8FAFC] p-4 flex-1">
                          <div
                            class="origin-top-left transition-transform duration-150"
                            [style.width.px]="svgDimensions().width * bracketZoom()"
                            [style.height.px]="svgDimensions().height * bracketZoom()"
                          >
                            <svg
                              [attr.width]="svgDimensions().width"
                              [attr.height]="svgDimensions().height"
                              [style.transform]="'scale(' + bracketZoom() + ')'"
                              class="select-none origin-top-left"
                            >
                              <defs>
                                <filter id="maMatchShadow" x="-4%" y="-6%" width="108%" height="118%">
                                  <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.06" />
                                </filter>
                              </defs>

                              <!-- Aligned Round Column Header Pills -->
                              @for (rh of svgRoundHeaders(); track rh.roundNumber) {
                                <g [attr.transform]="'translate(' + rh.x + ', 8)'">
                                  <rect x="0" y="0" [attr.width]="rh.width" height="26" rx="8" fill="#E2E8F0" />
                                  <text x="12" y="17" class="fill-[#14243A] text-[11px] font-bold">
                                    {{ rh.roundName }} ({{ rh.matchCount }})
                                  </text>
                                </g>
                              }

                              <!-- Orthogonal Match Connectors -->
                              @for (box of svgBoxes(); track box.match.id) {
                                @if (box.connectorPath) {
                                  <path
                                    [attr.d]="box.connectorPath"
                                    fill="none"
                                    [attr.stroke]="box.highlighted ? '#2563EB' : '#CBD5E1'"
                                    [attr.stroke-width]="box.highlighted ? 2.5 : 2"
                                    [attr.opacity]="box.dimmed ? 0.25 : 1"
                                  />
                                }
                              }

                              <!-- Match Cards -->
                              @for (box of svgBoxes(); track box.match.id) {
                                <g
                                  [attr.transform]="'translate(' + box.x + ',' + box.y + ')'"
                                  [attr.opacity]="box.dimmed ? 0.28 : 1"
                                >
                                  <text x="0" y="-5" class="fill-[#64748B] text-[10px] font-semibold">
                                    {{ box.match.matchCode }}
                                  </text>
                                  @if (box.match.scoreSummary) {
                                    <text [attr.x]="box.width" y="-5" text-anchor="end" class="fill-[#16A34A] text-[10px] font-bold">
                                      {{ box.match.scoreSummary }}
                                    </text>
                                  }
                                  <rect
                                    x="0"
                                    y="0"
                                    [attr.width]="box.width"
                                    [attr.height]="box.height"
                                    rx="10"
                                    fill="#FFFFFF"
                                    [attr.stroke]="box.highlighted ? '#2563EB' : '#CBD5E1'"
                                    [attr.stroke-width]="box.highlighted ? 2 : 1.25"
                                    filter="url(#maMatchShadow)"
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
                                        rx="8"
                                        [attr.fill]="isSwapSelected(box.match.id, slot.slotNumber)
                                          ? '#DBEAFE'
                                          : (box.match.winnerRegistrationId && box.match.winnerRegistrationId === slot.registrationId ? '#ECFDF5' : 'transparent')"
                                      />
                                      @if (box.match.winnerRegistrationId && box.match.winnerRegistrationId === slot.registrationId) {
                                        <rect
                                          x="1"
                                          [attr.y]="slot.slotNumber === 1 ? 4 : box.height / 2 + 4"
                                          width="4"
                                          [attr.height]="box.height / 2 - 8"
                                          rx="2"
                                          fill="#16A34A"
                                        />
                                      }
                                      @if (slot.seedNumber) {
                                        <rect
                                          x="8"
                                          [attr.y]="slot.slotNumber === 1 ? 8 : box.height / 2 + 8"
                                          width="20"
                                          height="16"
                                          rx="4"
                                          fill="#14243A"
                                        />
                                        <text
                                          x="18"
                                          [attr.y]="slot.slotNumber === 1 ? 19 : box.height / 2 + 19"
                                          text-anchor="middle"
                                          class="fill-white text-[9px] font-bold"
                                        >
                                          #{{ slot.seedNumber }}
                                        </text>
                                      }
                                      <text
                                        [attr.x]="slot.seedNumber ? 33 : 10"
                                        [attr.y]="slot.slotNumber === 1 ? 21 : box.height / 2 + 21"
                                        [attr.class]="slot.bye ? 'fill-[#94A3B8] text-[11px] italic' : (box.match.winnerRegistrationId && box.match.winnerRegistrationId === slot.registrationId ? 'fill-[#065F46] text-[11.5px] font-bold' : 'fill-[#0F172A] text-[11.5px] font-semibold')"
                                      >
                                        {{ truncateLabel(slot.displayName, slot.seedNumber ? 22 : 25) }}
                                      </text>
                                      @if (box.match.winnerRegistrationId && box.match.winnerRegistrationId === slot.registrationId) {
                                        <text
                                          [attr.x]="box.width - 10"
                                          [attr.y]="slot.slotNumber === 1 ? 21 : box.height / 2 + 21"
                                          text-anchor="end"
                                          class="fill-[#16A34A] text-[11px] font-bold"
                                        >
                                          ✓
                                        </text>
                                      }
                                    </g>
                                  }
                                </g>
                              }
                            </svg>
                          </div>
                        </div>
                      </div>
                    }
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
                    <p class="text-xs text-[#64748B]">
                      Drag players between groups (or pick a target group) to rebalance group pools cleanly before matches start.
                    </p>
                    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" cdkDropListGroup>
                      @for (g of draw()?.groups ?? []; track g.id) {
                        <div
                          class="rounded-xl border border-[#E2E8F0] p-4 space-y-2.5 bg-[#F8FAFC] min-h-[140px]"
                          cdkDropList
                          [cdkDropListData]="g.id"
                          (cdkDropListDropped)="onGroupDrop($event)"
                        >
                          <div class="flex items-center justify-between">
                            <h3 class="text-sm font-bold text-[#0F172A]">{{ g.name }} (Top {{ g.advancingTop }} advance)</h3>
                            <span class="text-[11px] font-semibold text-[#64748B]">{{ g.members.length }} players</span>
                          </div>
                          <ul class="text-xs space-y-1.5">
                            @for (item of (g.memberItems?.length ? g.memberItems : []); track item.registrationId) {
                              <li
                                cdkDrag
                                [cdkDragData]="item"
                                [cdkDragDisabled]="draw()?.status === 'PUBLISHED'"
                                class="bg-white rounded-lg px-2.5 py-2 border border-[#CBD5E1] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
                              >
                                <span class="font-semibold text-[#0F172A]">⋮⋮ {{ item.displayName }}</span>
                                @if (draw()?.status === 'DRAFT' && (draw()?.groups?.length ?? 0) > 1) {
                                  <select
                                    class="rounded border border-[#CBD5E1] px-1.5 py-0.5 text-[10px]"
                                    aria-label="Move player to group"
                                    [ngModel]="g.id"
                                    (ngModelChange)="moveMemberToGroup(item.registrationId, $event)"
                                  >
                                    @for (tg of draw()?.groups ?? []; track tg.id) {
                                      <option [value]="tg.id">{{ tg.name }}</option>
                                    }
                                  </select>
                                }
                              </li>
                            }
                            @if (!g.memberItems?.length) {
                              @for (member of g.members; track member) {
                                <li class="bg-white rounded px-2.5 py-1.5 border border-[#E2E8F0]">{{ member }}</li>
                              }
                            }
                          </ul>
                        </div>
                      }
                    </div>
                  }
                }

                @case ('editor') {
                  @if (!draw()) {
                    <p class="text-xs text-[#64748B]">Generate a draw or click Blank Bracket above to arrange slots with drag-and-drop.</p>
                  } @else {
                    <div class="space-y-4">
                      <div class="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-[#1E3A8A]">
                        <strong>Drag &amp; Drop Manual Editor:</strong> Drag any participant card onto another match slot to swap or place them, assign BYEs manually, or place unplaced entrants below.
                        @if (draw()?.status === 'PUBLISHED') {
                          <span class="block mt-1 font-bold text-amber-800">Draw is Published &mdash; click "Unlock Published Draw" above to edit slots with an audit reason.</span>
                        }
                      </div>

                      @if (unplacedEntrants().length > 0) {
                        <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
                          <p class="text-xs font-bold text-[#0F172A]">Unplaced Approved Entrants ({{ unplacedEntrants().length }})</p>
                          <div class="flex flex-wrap gap-2">
                            @for (u of unplacedEntrants(); track u.registrationId) {
                              <span class="rounded-lg bg-white border border-[#CBD5E1] px-2.5 py-1 text-xs font-semibold text-[#0F172A]">
                                {{ u.displayParticipant }}
                              </span>
                            }
                          </div>
                        </div>
                      }

                      <div class="grid gap-3 md:grid-cols-2" cdkDropListGroup>
                        @for (m of editableMatches(); track m.id) {
                          <div class="rounded-xl border border-[#CBD5E1] bg-white p-3.5 space-y-2.5">
                            <div class="flex items-center justify-between text-xs">
                              <span class="font-bold text-[#0755FF]">{{ m.matchCode }} · {{ m.roundName }}</span>
                              <app-tos-status-badge [label]="m.status" [tone]="m.bye ? 'neutral' : 'info'" />
                            </div>
                            <div class="grid gap-2 sm:grid-cols-2">
                              @for (slot of m.participants; track slot.slotNumber) {
                                <div
                                  class="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2.5 space-y-2"
                                  cdkDropList
                                  [cdkDropListData]="{ matchId: m.id, slotNumber: slot.slotNumber }"
                                  (cdkDropListDropped)="onSlotDrop($event)"
                                >
                                  <div
                                    cdkDrag
                                    [cdkDragData]="{ matchId: m.id, slotNumber: slot.slotNumber }"
                                    [cdkDragDisabled]="draw()?.status === 'PUBLISHED'"
                                    class="rounded bg-white border border-[#E2E8F0] px-2.5 py-2 flex items-center justify-between gap-2 text-xs cursor-grab active:cursor-grabbing"
                                  >
                                    <span [class]="slot.bye ? 'italic text-[#94A3B8]' : 'font-bold text-[#0F172A]'">
                                      ⋮⋮ Slot {{ slot.slotNumber }}: {{ slot.displayName }}
                                    </span>
                                    @if (draw()?.status === 'DRAFT' && !slot.bye && slot.registrationId) {
                                      <button type="button" class="text-[11px] font-semibold text-[#DC2626] hover:underline cursor-pointer" (click)="removeFromSlot(m.id, slot.slotNumber)">
                                        Set BYE
                                      </button>
                                    }
                                  </div>
                                  @if (draw()?.status === 'DRAFT' && unplacedEntrants().length > 0 && (slot.bye || !slot.registrationId)) {
                                    <select
                                      class="w-full rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px]"
                                      aria-label="Place unplaced entrant"
                                      (change)="placeEntrantInSlot(m.id, slot.slotNumber, $any($event.target).value)"
                                    >
                                      <option value="">+ Place entrant into Slot {{ slot.slotNumber }}…</option>
                                      @for (u of unplacedEntrants(); track u.registrationId) {
                                        <option [value]="u.registrationId">{{ u.displayParticipant }}</option>
                                      }
                                    </select>
                                  }
                                </div>
                              }
                            </div>
                          </div>
                        }
                      </div>
                    </div>
                  }
                }

                @case ('revisions') {
                  <div class="space-y-3">
                    <div class="flex items-center justify-between">
                      <p class="text-xs text-[#64748B]">Audit trail of all automatic generations, manual drag-and-drop edits, and publish unlocks.</p>
                      <button type="button" class="tos-btn-secondary text-xs px-3 py-1 cursor-pointer" (click)="loadRevisions()">Refresh</button>
                    </div>
                    @if (revisions().length === 0) {
                      <p class="text-xs text-[#64748B]">No revision records recorded yet.</p>
                    } @else {
                      <ul class="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl text-xs">
                        @for (rev of revisions(); track rev.id) {
                          <li class="p-3 flex flex-wrap items-center justify-between gap-2 bg-white">
                            <div class="space-y-0.5">
                              <div class="flex items-center gap-2">
                                <span class="font-mono font-bold text-[#0755FF]">Rev #{{ rev.revisionNumber }}</span>
                                <app-tos-status-badge [label]="rev.action" [tone]="rev.wasPublished ? 'warning' : 'info'" />
                              </div>
                              <p class="font-semibold text-[#0F172A]">{{ rev.summary }}</p>
                              @if (rev.reason) {
                                <p class="text-[11px] text-[#B45309]">Reason: {{ rev.reason }}</p>
                              }
                            </div>
                            <span class="text-[11px] text-[#64748B]">{{ rev.createdAt | date:'short' }}</span>
                          </li>
                        }
                      </ul>
                    }
                  </div>
                }

                @case ('fixtures') {
                  @if (viewport.isBelowMd()) {
                    <!-- Mobile Fixture Cards (< md) -->
                    <div class="divide-y divide-[#E2E8F0]">
                    @for (m of draw()?.matches ?? []; track m.id) {
                      <div class="py-3 space-y-1.5 text-xs">
                        <div class="flex items-center justify-between gap-2">
                          <span class="font-mono font-bold text-[#0755FF]">{{ m.matchCode }} · {{ m.roundName }}</span>
                          <app-tos-status-badge [label]="m.status" [tone]="m.status === 'COMPLETED' ? 'success' : 'info'" />
                        </div>
                        <p class="font-semibold text-[#0F172A]">{{ m.participants[0]?.displayName }} <span class="text-[#64748B] font-normal">vs</span> {{ m.participants[1]?.displayName }}</p>
                      </div>
                    }
                    </div>
                  } @else {
                    <!-- Desktop Fixture Table (>= md) -->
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

                @case ('teamties') {
                  <div class="space-y-4">
                    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-wrap items-end justify-between gap-3 text-xs">
                      <div class="flex flex-wrap items-center gap-3">
                        <div>
                          <label for="tie-fmt" class="block font-semibold text-[#334155] mb-1">Team Tie Format</label>
                          <select id="tie-fmt" [(ngModel)]="tieFormat" class="tos-input w-44">
                            <option value="3S_2D">5 Rubbers (MS1, WS1, MD1, WD1, XD1)</option>
                            <option value="3_SINGLES">3 Singles (MS1, MS2, MS3)</option>
                            <option value="SUDHIRMAN_5">Sudirman 5 (MS, WS, MD, WD, XD)</option>
                          </select>
                        </div>
                        <button type="button" class="tos-btn-secondary self-end cursor-pointer" (click)="saveTieConfig()">Save Format</button>
                      </div>
                      <button type="button" class="tos-btn-primary cursor-pointer" (click)="generateTeamTies()">
                        Generate Team Ties
                      </button>
                    </div>

                    @if (teamTies().length === 0) {
                      <p class="text-xs text-[#64748B]">No team ties generated yet for this category. Save format and click Generate Team Ties.</p>
                    } @else {
                      <div class="space-y-3">
                        @for (tie of teamTies(); track tie.id) {
                          <div class="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span class="text-xs font-bold text-[#0755FF]">{{ tie.tieCode }} · {{ tie.roundName }}</span>
                                <h3 class="text-sm font-bold text-[#0F172A]">{{ tie.team1Name }} ({{ tie.team1Score }}) vs {{ tie.team2Name }} ({{ tie.team2Score }})</h3>
                              </div>
                              <app-tos-status-badge [label]="tie.status" [tone]="tie.status === 'COMPLETED' ? 'success' : 'live'" />
                            </div>
                            <div class="divide-y divide-[#F1F5F9] text-xs">
                              @for (rub of tie.rubbers; track rub.id) {
                                <div class="py-2 flex flex-wrap items-center justify-between gap-2">
                                  <span class="font-mono font-bold text-[#334155]">{{ rub.rubberCode }} ({{ rub.rubberType }})</span>
                                  @if (rub.status === 'COMPLETED') {
                                    <span class="font-semibold text-emerald-700">
                                      Side {{ rub.winnerSide }} Won · {{ rub.scoreSummary || 'Completed' }}
                                    </span>
                                  } @else {
                                    <div class="flex items-center gap-1.5">
                                      <button type="button" class="rounded bg-[#0755FF] text-white px-2.5 py-1 font-semibold cursor-pointer" (click)="scoreTeamRubber(tie.id, rub.id, 1)">
                                        Side 1 Win
                                      </button>
                                      <button type="button" class="rounded bg-[#0F172A] text-white px-2.5 py-1 font-semibold cursor-pointer" (click)="scoreTeamRubber(tie.id, rub.id, 2)">
                                        Side 2 Win
                                      </button>
                                    </div>
                                  }
                                </div>
                              }
                            </div>
                          </div>
                        }
                      </div>
                    }
                  </div>
                }
              }
            </section>
        </div>
      }
    </app-admin-layout>

    <!-- Confirmation Summary Modal before Publishing Draw -->
    <app-tos-modal-shell
      [open]="publishModalOpen()"
      title="Confirm & Publish Category Draw"
      subtitle="Verify bracket size, seeds, and BYE allocation before locking and publishing"
      (closed)="publishModalOpen.set(false)"
    >
      <div class="space-y-4 text-xs text-[#172033]">
        <div class="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-1.5">
          <div class="flex justify-between"><span class="text-[#64748B]">Category</span><strong>{{ selectedCategory()?.name }}</strong></div>
          <div class="flex justify-between"><span class="text-[#64748B]">Format</span><strong>{{ draw()?.format }}</strong></div>
          <div class="flex justify-between"><span class="text-[#64748B]">Approved Entrants</span><strong>{{ entrants().length }}</strong></div>
          <div class="flex justify-between"><span class="text-[#64748B]">Bracket Slots / Matches</span><strong>{{ draw()?.bracketSize ?? 0 }} / {{ draw()?.matches?.length ?? 0 }}</strong></div>
          <div class="flex justify-between"><span class="text-[#64748B]">BYE Matches</span><strong>{{ byeMatchCount() }}</strong></div>
        </div>
        <p class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950">
          Publishing locks pre-match slot swaps and makes this bracket official for court scheduling and live scoring.
        </p>
        <div class="flex justify-end gap-2">
          <button type="button" class="tos-btn-secondary cursor-pointer" (click)="publishModalOpen.set(false)">Cancel</button>
          <button type="button" class="tos-btn-primary cursor-pointer" (click)="confirmPublishDraw()">Confirm &amp; Publish Draw →</button>
        </div>
      </div>
    </app-tos-modal-shell>
  `,
})
export class TournamentDrawsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly viewport = inject(ViewportService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly drawsApi = inject(DrawsApiService);
  private readonly teamTieApi = inject(TeamTieApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(TosToastService);

  protected readonly tournament = signal<TournamentDetailDto | null>(null);
  protected readonly categories = computed(() => this.tournament()?.categories ?? []);
  protected readonly selectedCategoryId = signal<string | null>(null);
  protected readonly selectedCategory = computed(
    () => this.categories().find((c) => c.id === this.selectedCategoryId()) ?? null,
  );
  protected readonly entrants = signal<SeedingEntryDto[]>([]);
  protected readonly readiness = signal<DrawReadinessDto | null>(null);
  protected readonly draw = signal<DrawViewDto | null>(null);
  protected readonly revisions = signal<DrawRevisionDto[]>([]);
  protected readonly teamTies = signal<TeamTieDto[]>([]);
  protected readonly activeTab = signal<'draw' | 'editor' | 'groups' | 'fixtures' | 'seeding' | 'teamties' | 'revisions'>('draw');
  protected readonly bracketStageFilter = signal<'MAIN' | 'PLATE'>('MAIN');
  protected readonly generating = signal(false);
  protected readonly showUnlockPanel = signal(false);
  protected readonly showDrawTips = signal(false);
  protected readonly publishModalOpen = signal(false);
  protected readonly showSeparationConfig = signal(false);
  protected readonly separationPreview = signal<SeparationPreviewDto | null>(null);
  protected readonly swapSelection = signal<{ matchId: string; slotNumber: number } | null>(null);
  protected readonly showAuditPanel = signal(false);
  protected readonly bracketZoom = signal(1);
  protected readonly fullscreenBracket = signal(false);
  protected readonly bracketSearchQuery = signal('');
  protected readonly Math = Math;

  protected readonly guidedDrawSteps = computed(() => {
    const rd = this.readiness();
    const d = this.draw();
    const readyEntrants = (rd?.approvedEligible ?? this.entrants().length) >= 2;
    const hasDraw = !!d;
    const isPub = d?.status === 'PUBLISHED';
    return [
      { step: 1, title: 'Category', subtitle: this.selectedCategory()?.name ?? 'Select', done: !!this.selectedCategoryId(), active: !this.selectedCategoryId() },
      { step: 2, title: 'Registrations', subtitle: `${rd?.approvedEligible ?? this.entrants().length} approved`, done: readyEntrants, active: !readyEntrants },
      { step: 3, title: 'Format', subtitle: this.drawFormat, done: !!this.drawFormat && readyEntrants, active: readyEntrants && !hasDraw },
      { step: 4, title: 'Configure', subtitle: `${rd?.seededCount ?? 0} seeds · ${rd?.requiredByes ?? 0} BYEs`, done: hasDraw, active: readyEntrants && !hasDraw },
      { step: 5, title: 'Preview & Edit', subtitle: hasDraw ? `${d?.matches.length ?? 0} matches` : 'Pending', done: isPub, active: hasDraw && !isPub },
      { step: 6, title: 'Publish', subtitle: isPub ? 'Published' : 'Confirm', done: isPub, active: hasDraw && !isPub },
    ];
  });

  protected drawFormat = 'KNOCKOUT';
  protected separationMode = 'NONE';
  protected groupCount = 2;
  protected separationAttributeKey = '';
  protected separationGroupMap: Record<string, string> = {};
  protected sepMapValInput = '';
  protected sepMapGroupInput = 'A';
  protected tieFormat = '3S_2D';
  protected unlockReason = '';

  protected readonly tabs: { key: 'draw' | 'editor' | 'groups' | 'fixtures' | 'seeding' | 'teamties' | 'revisions'; label: string }[] = [
    { key: 'draw', label: 'Draw View' },
    { key: 'editor', label: 'Manual Editor (Drag & Drop)' },
    { key: 'groups', label: 'Group Stage' },
    { key: 'fixtures', label: 'Fixtures List' },
    { key: 'seeding', label: 'Seeding' },
    { key: 'teamties', label: 'Team Ties' },
    { key: 'revisions', label: 'Revision History' },
  ];

  protected readonly editableMatches = computed(() => {
    const d = this.draw();
    if (!d) return [];
    if (d.format === 'KNOCKOUT') {
      return d.matches.filter((m) => (m.bracketStage || 'MAIN') === 'MAIN' && m.roundNumber === 1);
    }
    return d.matches;
  });

  protected readonly unplacedEntrants = computed(() => {
    const d = this.draw();
    if (!d) return this.entrants();
    const placed = new Set<string>();
    const matchesToCheck = d.format === 'KNOCKOUT'
      ? d.matches.filter((m) => m.roundNumber === 1)
      : d.matches;
    for (const m of matchesToCheck) {
      for (const p of m.participants) {
        if (p.registrationId) placed.add(p.registrationId);
      }
    }
    return this.entrants().filter((e) => !placed.has(e.registrationId));
  });

  protected readonly plateMatchCount = computed(
    () => (this.draw()?.matches ?? []).filter((m) => m.bracketStage === 'PLATE').length,
  );

  protected readonly byeMatchCount = computed(
    () => (this.draw()?.matches ?? []).filter((m) => m.bye).length,
  );

  protected readonly filteredBracketMatches = computed(() => {
    const matches = this.draw()?.matches ?? [];
    const q = this.bracketSearchQuery().trim().toLowerCase();
    if (!q) return matches;
    return matches.filter((m) =>
      m.matchCode.toLowerCase().includes(q)
      || m.participants.some((p) => p.displayName.toLowerCase().includes(q)),
    );
  });

  protected readonly svgRoundHeaders = computed<SvgRoundHeader[]>(() => {
    const d = this.draw();
    const stage = this.bracketStageFilter();
    const stageMatches = (d?.matches ?? []).filter((m) => (m.bracketStage || 'MAIN') === stage);
    if (!d || d.format !== 'KNOCKOUT' || stageMatches.length === 0) return [];

    const colWidth = 248;
    const colGap = 48;
    const boxW = 228;
    const maxRound = Math.max(...stageMatches.map((m) => m.roundNumber));
    const headers: SvgRoundHeader[] = [];
    for (let r = 1; r <= maxRound; r++) {
      const roundMatches = stageMatches.filter((m) => m.roundNumber === r);
      if (roundMatches.length === 0) continue;
      headers.push({
        roundNumber: r,
        roundName: roundMatches[0].roundName,
        matchCount: roundMatches.length,
        x: 16 + (r - 1) * (colWidth + colGap),
        width: boxW,
      });
    }
    return headers;
  });

  protected readonly svgBoxes = computed<SvgMatchBox[]>(() => {
    const d = this.draw();
    const stage = this.bracketStageFilter();
    const stageMatches = (d?.matches ?? []).filter((m) => (m.bracketStage || 'MAIN') === stage);
    if (!d || d.format !== 'KNOCKOUT' || stageMatches.length === 0) return [];

    const colWidth = 248;
    const colGap = 48;
    const boxW = 228;
    const boxH = 66;
    const baseGap = 96;
    const topOffset = 54;
    const query = this.bracketSearchQuery().trim().toLowerCase();

    const maxRound = Math.max(...stageMatches.map((m) => m.roundNumber));
    const coords = new Map<string, { x: number; y: number }>();

    for (let r = 1; r <= maxRound; r++) {
      const roundMatches = stageMatches
        .filter((m) => m.roundNumber === r)
        .sort((a, b) => a.matchOrder - b.matchOrder);
      const stepY = baseGap * Math.pow(2, r - 1);
      const offsetY = topOffset + (stepY - baseGap) / 2;
      const x = 16 + (r - 1) * (colWidth + colGap);
      roundMatches.forEach((m, idx) => {
        coords.set(m.id, { x, y: offsetY + idx * stepY });
      });
    }

    return stageMatches.map((m) => {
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
      const matchesQuery = query.length > 0 && (
        m.matchCode.toLowerCase().includes(query)
        || m.participants.some((p) => p.displayName.toLowerCase().includes(query) || (`#${p.seedNumber ?? ''}`).toLowerCase() === query)
      );
      return {
        match: m,
        x: pos.x,
        y: pos.y,
        width: boxW,
        height: boxH,
        connectorPath,
        highlighted: matchesQuery,
        dimmed: query.length > 0 && !matchesQuery,
      };
    });
  });

  protected readonly svgDimensions = computed(() => {
    const boxes = this.svgBoxes();
    if (boxes.length === 0) return { width: 640, height: 320 };
    const maxX = Math.max(...boxes.map((b) => b.x + b.width)) + 32;
    const maxY = Math.max(...boxes.map((b) => b.y + b.height)) + 32;
    return { width: Math.max(640, maxX), height: Math.max(320, maxY) };
  });

  protected adjustZoom(delta: number): void {
    const next = Math.min(1.6, Math.max(0.55, Number((this.bracketZoom() + delta).toFixed(2))));
    this.bracketZoom.set(next);
  }

  protected fitBracketToWidth(): void {
    const width = this.svgDimensions().width;
    const targetViewport = typeof window !== 'undefined' ? Math.min(1360, window.innerWidth - 120) : 1120;
    const ratio = width > targetViewport ? Math.max(0.55, Number((targetViewport / width).toFixed(2))) : 1;
    this.bracketZoom.set(ratio);
  }

  protected truncateLabel(text: string, maxLen: number): string {
    if (!text) return '';
    return text.length > maxLen ? text.slice(0, maxLen - 1) + '…' : text;
  }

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
    this.drawsApi.getReadiness(orgId, tid, categoryId).subscribe({
      next: (r) => this.readiness.set(r),
      error: () => this.readiness.set(null),
    });
    this.drawsApi.getDraw(orgId, tid, categoryId).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.loadRevisions();
      },
      error: () => {
        this.draw.set(null);
        this.revisions.set([]);
      },
    });
    this.teamTieApi.listTies(orgId, tid, categoryId).subscribe({
      next: (ties) => this.teamTies.set(ties),
      error: () => this.teamTies.set([]),
    });
  }

  protected loadRevisions(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi.listRevisions(orgId, tid, cid).subscribe({
      next: (list) => this.revisions.set(list),
      error: () => this.revisions.set([]),
    });
  }

  protected createManualDraw(startBlank: boolean): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.generating.set(true);
    this.drawsApi
      .createManualDraw(orgId, tid, cid, {
        format: this.drawFormat,
        startBlank,
        slotCount: Math.max(4, this.entrants().length),
      })
      .subscribe({
        next: (d) => {
          this.draw.set(d);
          this.generating.set(false);
          this.activeTab.set('editor');
          this.loadRevisions();
          this.toast.show({
            title: startBlank ? 'Blank bracket ready for manual placement.' : 'Manual draft draw created.',
            tone: 'success',
          });
        },
        error: (err) => {
          this.generating.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Manual draw failed.', tone: 'error' });
        },
      });
  }

  protected unlockPublishedDraw(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid || !this.unlockReason.trim()) {
      this.toast.show({ title: 'Enter an audit reason to unlock the published draw.', tone: 'warning' });
      return;
    }
    this.drawsApi.unlockDraw(orgId, tid, cid, this.unlockReason.trim()).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.unlockReason = '';
        this.showUnlockPanel.set(false);
        this.loadRevisions();
        this.toast.show({ title: 'Draw unlocked for controlled editing.', tone: 'warning' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unlock failed.', tone: 'error' }),
    });
  }

  protected onSlotDrop(event: CdkDragDrop<{ matchId: string; slotNumber: number }, { matchId: string; slotNumber: number }>): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    const from = event.item.data;
    const to = event.container.data;
    if (!from || !to || (from.matchId === to.matchId && from.slotNumber === to.slotNumber)) return;
    this.drawsApi.swapSlots(orgId, tid, cid, from.matchId, from.slotNumber, to.matchId, to.slotNumber).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.loadRevisions();
        this.toast.show({ title: 'Bracket slot updated via drag & drop.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Slot move failed.', tone: 'error' }),
    });
  }

  protected removeFromSlot(matchId: string, slotNumber: number): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi.assignBye(orgId, tid, cid, matchId, slotNumber).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.loadRevisions();
        this.toast.show({ title: 'Slot converted to BYE cleanly.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to assign BYE.', tone: 'error' }),
    });
  }

  protected placeEntrantInSlot(matchId: string, slotNumber: number, registrationId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid || !registrationId) return;
    this.drawsApi.addParticipantToSlot(orgId, tid, cid, matchId, slotNumber, registrationId).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.loadRevisions();
        this.toast.show({ title: 'Entrant placed into bracket slot.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to place entrant.', tone: 'error' }),
    });
  }

  protected onGroupDrop(event: CdkDragDrop<string, string, { registrationId: string }>): void {
    const item = event.item.data;
    const targetGroupId = event.container.data;
    if (!item || !targetGroupId || event.previousContainer.data === targetGroupId) return;
    this.moveMemberToGroup(item.registrationId, targetGroupId);
  }

  protected moveMemberToGroup(registrationId: string, targetGroupId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi.reassignGroupMember(orgId, tid, cid, registrationId, targetGroupId).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.loadRevisions();
        this.toast.show({ title: 'Participant moved & group fixtures updated.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Group update failed.', tone: 'error' }),
    });
  }

  protected generateDraw(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;

    this.generating.set(true);
    const effectiveMode = this.separationAttributeKey.trim() || Object.keys(this.separationGroupMap).length > 0
      ? (this.separationMode === 'NONE' ? 'FIRST_ROUND' : this.separationMode)
      : this.separationMode;
    this.drawsApi
      .generateDraw(
        orgId,
        tid,
        cid,
        this.drawFormat,
        undefined,
        effectiveMode,
        this.separationAttributeKey.trim() || undefined,
        Object.keys(this.separationGroupMap).length > 0 ? this.separationGroupMap : undefined,
        this.drawFormat === 'GROUP_TO_KNOCKOUT' ? this.groupCount : undefined,
      )
      .subscribe({
      next: (d) => {
        this.draw.set(d);
        this.bracketStageFilter.set('MAIN');
        this.generating.set(false);
        this.loadCategoryState(cid);
        this.toast.show({ title: `Draw generated (v${d.versionNumber}).`, tone: 'success' });
      },
      error: (err) => {
        this.generating.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Draw generation failed.', tone: 'error' });
      },
    });
  }

  protected toggleSeparationConfigurator(): void {
    const next = !this.showSeparationConfig();
    this.showSeparationConfig.set(next);
    if (next && this.separationMode === 'NONE') {
      this.separationMode = 'FIRST_ROUND';
    }
    const cfgRaw = this.tournament()?.separationConfigJson;
    if (next && cfgRaw && !this.separationAttributeKey && Object.keys(this.separationGroupMap).length === 0) {
      try {
        const parsed = JSON.parse(cfgRaw) as { attributeKey?: string; groupMappings?: Record<string, string> };
        this.separationAttributeKey = parsed.attributeKey ?? '';
        this.separationGroupMap = parsed.groupMappings ? { ...parsed.groupMappings } : {};
      } catch {
        // ignore invalid config JSON
      }
    }
  }

  protected sepMappingEntries(): { val: string; group: string }[] {
    return Object.entries(this.separationGroupMap).map(([val, group]) => ({ val, group }));
  }

  protected addSepMapping(): void {
    const val = this.sepMapValInput.trim();
    if (!val) return;
    this.separationGroupMap = { ...this.separationGroupMap, [val]: this.sepMapGroupInput };
    this.sepMapValInput = '';
    if (this.separationMode === 'NONE') this.separationMode = 'FIRST_ROUND';
  }

  protected removeSepMapping(val: string): void {
    const copy = { ...this.separationGroupMap };
    delete copy[val];
    this.separationGroupMap = copy;
  }

  protected runSeparationPreview(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi
      .previewSeparation(orgId, tid, cid, {
        format: this.drawFormat,
        groupCount: this.groupCount,
        separationMode: this.separationMode === 'NONE' ? 'FIRST_ROUND' : this.separationMode,
        separationFieldKey: this.separationAttributeKey.trim() || undefined,
        separationGroupMap: this.separationGroupMap,
      })
      .subscribe({
        next: (p) => this.separationPreview.set(p),
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Preview failed.', tone: 'error' }),
      });
  }

  protected generatePlate(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi.generatePlateBracket(orgId, tid, cid).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.bracketStageFilter.set('PLATE');
        this.toast.show({ title: 'Plate / Consolation bracket generated.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to generate Plate bracket.', tone: 'error' }),
    });
  }

  protected saveTieConfig(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    const templates =
      this.tieFormat === '3_SINGLES'
        ? ['MS1', 'MS2', 'MS3']
        : this.tieFormat === 'SUDHIRMAN_5'
          ? ['MS', 'WS', 'MD', 'WD', 'XD']
          : ['MS1', 'WS1', 'MD1', 'WD1', 'XD1'];
    this.teamTieApi
      .configure(orgId, tid, cid, { tieFormat: this.tieFormat, bestOfRubbers: templates.length, rubberTemplates: templates })
      .subscribe({
        next: () => this.toast.show({ title: 'Team Tie format saved.', tone: 'success' }),
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Save failed.', tone: 'error' }),
      });
  }

  protected generateTeamTies(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.teamTieApi.generateTies(orgId, tid, cid).subscribe({
      next: (list) => {
        this.teamTies.set(list);
        this.toast.show({ title: `Generated ${list.length} team tie fixture(s).`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Team tie generation failed.', tone: 'error' }),
    });
  }

  protected scoreTeamRubber(tieId: string, rubberId: string, winnerSide: number): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.teamTieApi.scoreRubber(orgId, tid, tieId, rubberId, winnerSide, '21-15, 21-17').subscribe({
      next: (updatedTie) => {
        this.teamTies.update((list) => list.map((t) => (t.id === updatedTie.id ? updatedTie : t)));
        this.toast.show({ title: `Rubber scored — ${updatedTie.team1Score}:${updatedTie.team2Score}`, tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Scoring failed.', tone: 'error' }),
    });
  }

  protected whatsappShareDrawUrl(t: TournamentDetailDto): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4201';
    const cat = this.selectedCategory()?.name ?? 'Draws';
    const msg = `Draws & Fixtures Published for ${t.name} (${cat})! Check brackets and live schedule at ${origin}/t/${t.slug}/draws`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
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

  protected categoryDrawPdfUrl(orgId: string, tid: string, cid: string, pageSize: 'A4' | 'A3'): string {
    return this.drawsApi.getCategoryDrawPdfUrl(orgId, tid, cid, pageSize);
  }

  protected tournamentDrawPdfUrl(orgId: string, tid: string, pageSize: 'A4' | 'A3'): string {
    return this.drawsApi.getTournamentDrawPdfUrl(orgId, tid, pageSize);
  }

  protected confirmPublishDraw(): void {
    this.publishModalOpen.set(false);
    this.publishDraw();
  }

  protected publishDraw(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const cid = this.selectedCategoryId();
    if (!orgId || !tid || !cid) return;
    this.drawsApi.publishDraw(orgId, tid, cid).subscribe({
      next: (d) => {
        this.draw.set(d);
        this.loadCategoryState(cid);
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
