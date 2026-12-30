import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ViewportService } from '../../core/layout/viewport.service';
import { PaymentApiService } from '../../core/payments/payment.service';
import {
  BulkActionResultDto,
  CustomValueInput,
  DynamicFormFieldDto,
  PlayerDto,
  PlayerRegistrationService,
  RegistrationDto,
  TournamentRulesOverviewDto,
  WithdrawalRequestDto,
} from '../../core/players/player-registration.service';
import { CategoryDto, TournamentApiService, TournamentDetailDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import {
  DynamicFileSelection,
  DynamicFormFieldsRendererComponent,
} from '../../shared/ui/dynamic-form-fields-renderer.component';
import { MaCsvImportModalComponent } from '../../shared/ui/ma-csv-import-modal.component';
import { PublicShareLinksCardComponent } from '../../shared/ui/public-share-links-card.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { StatusTone, TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-tournament-registrations-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosModalShellComponent,
    DynamicFormFieldsRendererComponent,
    PublicShareLinksCardComponent,
    MaCsvImportModalComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Registrations"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      @if (tournament(); as t) {
        <div class="max-w-7xl mx-auto space-y-5">
          <div class="rounded-2xl bg-gradient-to-r from-[#06182F] to-[#0B346D] text-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-xs text-[#00DCE5] font-semibold">{{ t.name }}</p>
              <h1 class="text-2xl font-bold">Tournament Registrations</h1>
              <p class="text-xs text-slate-300">Approve entries, confirm doubles partnerships, manage FIFO waitlists, and check in athletes.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <a [routerLink]="['/app/tournaments', t.id, 'overview']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white">
                ← Overview
              </a>
              <a [routerLink]="['/app/tournaments', t.id, 'form-builder']" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white">
                ⚙ Form Builder
              </a>
              @if (t.status === 'REGISTRATION_CLOSED' || t.status === 'CHECK_IN_OPEN') {
                <button type="button" class="rounded-lg bg-amber-500 hover:bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer" (click)="reopenRegistration()">
                  ↺ Reopen Registration
                </button>
              }
              <button type="button" class="rounded-lg bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer" (click)="csvImportOpen.set(true)">
                ⬆ Import CSV
              </button>
              <button type="button" class="rounded-lg bg-[#10B981] hover:bg-[#059669] px-4 py-2 text-xs font-semibold text-white cursor-pointer" (click)="openAddModal()">
                + Add Registration
              </button>
            </div>
          </div>

          @if (t.status === 'REGISTRATION_CLOSED' || t.status === 'CHECK_IN_OPEN') {
            <div class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
              <span><strong>Registration is currently {{ t.status }}.</strong> Reopen registration if it was closed by mistake.</span>
              <button type="button" class="rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer" (click)="reopenRegistration()">
                ↺ Reopen Player Registration
              </button>
            </div>
          }

          <!-- KPI Strip matching 013-player-management-detail.png -->
          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <app-tos-kpi-card label="Total Entries" [value]="registrations().length" tone="blue"><span kpiIcon>📋</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Approved" [value]="countByStatus('APPROVED')" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Reserved / Pending" [value]="countByStatus('RESERVED') + countByStatus('PENDING')" tone="amber"><span kpiIcon>🕒</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Waitlisted" [value]="countByStatus('WAITLISTED')" tone="purple"><span kpiIcon>⏳</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Singles" [value]="singlesCount()" tone="cyan"><span kpiIcon>🏸</span></app-tos-kpi-card>
            <app-tos-kpi-card label="Doubles" [value]="doublesCount()" tone="green"><span kpiIcon>👥</span></app-tos-kpi-card>
          </section>

          <div class="grid gap-5 lg:grid-cols-12 items-start">
            <!-- Left Table (8 cols) -->
            <section class="min-w-0 lg:col-span-8 tos-card p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex flex-wrap gap-2">
                  @for (st of ['ALL', 'APPROVED', 'RESERVED', 'WAITLISTED', 'WITHDRAWN', 'REJECTED']; track st) {
                    <button
                      type="button"
                      class="rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                      [class]="statusFilter() === st ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#475569]'"
                      (click)="statusFilter.set(st); loadRegistrations()"
                    >
                      {{ st }}
                    </button>
                  }
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <select
                    [(ngModel)]="categoryFilter"
                    (ngModelChange)="loadRegistrations()"
                    aria-label="Filter by category"
                    class="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">All Categories</option>
                    @for (c of categories(); track c.id) {
                      <option [value]="c.id">{{ c.name }}</option>
                    }
                  </select>
                  <input
                    type="search"
                    [(ngModel)]="searchQuery"
                    (ngModelChange)="loadRegistrations()"
                    placeholder="Search name, code, email, custom field…"
                    aria-label="Search registrations"
                    class="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs w-56"
                  />
                  <a [href]="exportUrl('xlsx')" class="tos-btn-secondary text-xs px-2.5 py-1.5">
                    Export Excel
                  </a>
                  <a [href]="exportUrl('csv')" class="tos-btn-secondary text-xs px-2.5 py-1.5">
                    Export CSV
                  </a>
                  <a [href]="summaryExportUrl('pdf')" class="tos-btn-primary text-xs px-2.5 py-1.5">
                    Summary PDF
                  </a>
                </div>
              </div>

              <!-- Bulk Player Approval & Rejection Bar -->
              <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div class="flex flex-wrap items-center gap-2.5">
                  <label class="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] cursor-pointer">
                    <input type="checkbox" [checked]="allVisibleSelected()" (change)="toggleSelectAllRegs($any($event.target).checked)" />
                    <span>Select All Visible</span>
                  </label>
                  <span class="rounded-full bg-white border border-[#CBD5E1] px-2.5 py-0.5 font-bold text-[#0755FF]">
                    {{ selectedRegIds().length }} selected
                  </span>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    class="rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-45 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    [disabled]="selectedRegIds().length === 0 || bulkBusy()"
                    (click)="openBulkConfirm('APPROVE', 'SELECTED')"
                  >
                    ✓ Approve Selected ({{ selectedRegIds().length }})
                  </button>
                  <button
                    type="button"
                    class="rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-45 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    [disabled]="selectedRegIds().length === 0 || bulkBusy()"
                    (click)="openBulkConfirm('REJECT', 'SELECTED')"
                  >
                    ✕ Reject Selected
                  </button>
                  @if (pendingActionableCount() > 0) {
                    <button
                      type="button"
                      class="rounded-lg border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      [disabled]="bulkBusy()"
                      (click)="openBulkConfirm('APPROVE', 'ALL_PENDING')"
                    >
                      Approve All Pending ({{ pendingActionableCount() }})
                    </button>
                  }
                </div>
              </div>

              @if (bulkResult(); as br) {
                <div class="rounded-xl border p-3.5 text-xs space-y-2" [class]="br.failed > 0 ? 'border-amber-300 bg-amber-50' : 'border-emerald-200 bg-emerald-50'">
                  <div class="flex items-center justify-between gap-2">
                    <p class="font-bold text-[#0F172A]">{{ br.summary }}</p>
                    <button type="button" class="text-[11px] font-semibold text-[#475569] hover:underline cursor-pointer" (click)="bulkResult.set(null)">Dismiss</button>
                  </div>
                  @if (br.failures.length > 0) {
                    <ul class="space-y-1 text-[11px] text-[#991B1B]">
                      @for (f of br.failures; track f.registrationId) {
                        <li>• <strong>{{ f.participantName }}</strong> ({{ f.registrationCode }}): {{ f.reason }}</li>
                      }
                    </ul>
                  }
                </div>
              }

              @if (viewport.isBelowMd()) {
                <!-- Mobile Card View (< md) -->
                <div class="divide-y divide-[#F1F5F9]">
                @if (registrations().length === 0) {
                  <p class="py-10 text-center text-sm text-[#64748B]">
                    No entries match this filter yet. Click "+ Add Registration" to enroll a player or doubles pair.
                  </p>
                } @else {
                  @for (r of registrations(); track r.id) {
                    <div
                      class="py-3.5 space-y-2"
                      [class.bg-[#EFF6FF]/60]="selected()?.id === r.id"
                    >
                      <div class="flex items-start justify-between gap-2">
                        <div class="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            class="mt-1"
                            [checked]="isRegSelected(r.id)"
                            (change)="toggleSelectReg(r.id, $any($event.target).checked)"
                            [attr.aria-label]="'Select ' + r.displayParticipant"
                          />
                          <div class="min-w-0">
                            <p class="font-bold text-sm text-[#0F172A] truncate">{{ r.displayParticipant }}</p>
                            <p class="text-[11px] font-mono text-[#64748B]">{{ r.registrationCode }} · {{ r.entryType }}</p>
                          </div>
                        </div>
                        <app-tos-status-badge [label]="r.status" [tone]="statusTone(r.status)" />
                      </div>
                      <div class="flex items-center justify-between gap-2 text-xs">
                        <span class="text-[#334155] truncate">{{ r.categoryName }} ({{ r.discipline }})</span>
                        <button type="button" class="tos-btn-secondary !min-h-[44px] px-3 text-xs font-semibold text-[#0755FF] shrink-0 cursor-pointer" (click)="selected.set(r)">
                          Inspect
                        </button>
                      </div>
                    </div>
                  }
                }
                </div>
              } @else {
                <!-- Tablet & Desktop Table (>= md) -->
                <div class="overflow-x-auto">
                  <table class="w-full text-sm text-left">
                  <thead class="text-xs uppercase text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th class="py-2.5 pr-2 w-8">
                        <input type="checkbox" [checked]="allVisibleSelected()" (change)="toggleSelectAllRegs($any($event.target).checked)" aria-label="Select all visible registrations" />
                      </th>
                      <th class="py-2.5 pr-3">Participant / Team</th>
                      <th class="py-2.5 px-2">Category</th>
                      <th class="py-2.5 px-2">Type</th>
                      <th class="py-2.5 px-2">Status</th>
                      <th class="py-2.5 pl-2 text-right">Select</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[#F1F5F9]">
                    @if (registrations().length === 0) {
                      <tr>
                        <td colspan="5" class="py-10 text-center text-sm text-[#64748B]">
                          No entries match this filter yet. Click "+ Add Registration" to enroll a player or doubles pair.
                        </td>
                      </tr>
                    } @else {
                      @for (r of registrations(); track r.id) {
                        <tr
                          class="hover:bg-[#F8FAFC] cursor-pointer"
                          [class.bg-[#EFF6FF]/60]="selected()?.id === r.id"
                          (click)="selected.set(r)"
                        >
                          <td class="py-3 pr-2" (click)="$event.stopPropagation()">
                            <input
                              type="checkbox"
                              [checked]="isRegSelected(r.id)"
                              (change)="toggleSelectReg(r.id, $any($event.target).checked)"
                              [attr.aria-label]="'Select ' + r.displayParticipant"
                            />
                          </td>
                          <td class="py-3 pr-3">
                            <p class="font-semibold text-[#0F172A]">{{ r.displayParticipant }}</p>
                            <p class="text-[11px] font-mono text-[#64748B]">{{ r.registrationCode }}</p>
                          </td>
                          <td class="py-3 px-2 text-xs text-[#334155]">{{ r.categoryName }} ({{ r.discipline }})</td>
                          <td class="py-3 px-2 text-xs">{{ r.entryType }}</td>
                          <td class="py-3 px-2">
                            <app-tos-status-badge [label]="r.status" [tone]="statusTone(r.status)" />
                          </td>
                          <td class="py-3 pl-2 text-right">
                            <button type="button" class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer" (click)="selected.set(r); $event.stopPropagation()">
                              Inspect
                            </button>
                          </td>
                        </tr>
                      }
                    }
                  </tbody>
                </table>
              </div>
              }
            </section>

            <!-- Right Detail & Actions Panel (4 cols) matching 013 -->
            <aside class="min-w-0 lg:col-span-4 tos-card p-5 space-y-4">
              @if (selected(); as sel) {
                <div class="space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <h2 class="text-base font-bold text-[#0F172A]">{{ sel.displayParticipant }}</h2>
                    <app-tos-status-badge [label]="sel.status" [tone]="statusTone(sel.status)" />
                  </div>
                  <p class="text-xs font-mono text-[#64748B]">{{ sel.registrationCode }}</p>
                </div>

                <dl class="divide-y divide-[#F1F5F9] text-xs">
                  <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Category</dt><dd class="font-semibold">{{ sel.categoryName }}</dd></div>
                  @if (sel.teamName) {
                    <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Team Name</dt><dd class="font-semibold text-[#14243A]">{{ sel.teamName }}</dd></div>
                  }
                  @if (sel.player1Name) {
                    <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Player 1</dt><dd class="font-semibold">{{ sel.player1Name }}</dd></div>
                  }
                  @if (sel.player2Name) {
                    <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Player 2</dt><dd class="font-semibold">{{ sel.player2Name }}</dd></div>
                  }
                  @if (sel.playerEmail) {
                    <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Email</dt><dd class="font-mono text-[#0F172A]">{{ sel.playerEmail }}</dd></div>
                  }
                  @if (sel.playerPhone) {
                    <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Phone</dt><dd class="font-mono text-[#0F172A]">{{ sel.playerPhone }}</dd></div>
                  }
                  <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Entry Fee</dt><dd class="font-semibold tabular-nums">{{ sel.currency }} {{ (sel.entryFeeMinor / 100).toFixed(0) }} · {{ sel.paymentStatus }}</dd></div>
                  @if (sel.partnershipStatus) {
                    <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Partner Status</dt><dd class="font-semibold">{{ sel.partnershipStatus }}</dd></div>
                  }
                  @if (sel.waitlistPosition) {
                    <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Waitlist Position</dt><dd class="font-semibold">#{{ sel.waitlistPosition }}</dd></div>
                  }
                  <div class="py-2 flex justify-between"><dt class="text-[#64748B]">Venue Check-In</dt><dd class="font-semibold">{{ sel.checkedIn ? 'Checked In' : 'Not Checked In' }}</dd></div>
                </dl>

                @if (sel.customValues?.length) {
                  <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5 text-xs">
                    <p class="font-bold text-[#0755FF]">Submitted Custom Fields</p>
                    @for (cv of sel.customValues ?? []; track cv.fieldKey) {
                      <div class="flex items-center justify-between gap-2 py-0.5">
                        <span class="text-[#64748B]">{{ cv.fieldLabel }}</span>
                        @if (cv.fileAssetId) {
                          <div class="flex items-center gap-2">
                            @if (isImageCustomValue(cv.fieldKey, cv.valueText)) {
                              <img
                                [src]="customFileUrl(t.organizationId, t.id, cv.fileAssetId)"
                                [alt]="cv.fieldLabel"
                                class="w-8 h-8 rounded object-cover border border-[#CBD5E1] bg-white"
                              />
                            }
                            <a
                              [href]="customFileUrl(t.organizationId, t.id, cv.fileAssetId)"
                              target="_blank"
                              rel="noopener"
                              class="font-semibold text-[#0755FF] hover:underline"
                            >
                              {{ cv.valueText || 'View File ↗' }}
                            </a>
                          </div>
                        } @else {
                          <span class="font-semibold text-[#0F172A]">{{ cv.valueText || '—' }}</span>
                        }
                      </div>
                    }
                  </div>
                }

                <div class="space-y-2 pt-2">
                  @if (sel.paymentStatus === 'UNPAID' && sel.entryFeeMinor > 0 && sel.status !== 'WITHDRAWN' && sel.status !== 'REJECTED') {
                    <button type="button" class="tos-btn-primary w-full justify-center" (click)="collectFee(sel)">
                      Collect Entry Fee Online →
                    </button>
                  }
                  @if (sel.partnershipStatus === 'PENDING_PARTNER') {
                    <button type="button" class="tos-btn-secondary w-full justify-center" (click)="action('confirm-partner', sel.id)">
                      Confirm Doubles Partner
                    </button>
                  }
                  @if (sel.entryType === 'DOUBLES' && sel.status !== 'WITHDRAWN' && sel.status !== 'REJECTED') {
                    <button type="button" class="tos-btn-secondary w-full justify-center cursor-pointer" (click)="openEditTeamModal(sel)">
                      ✎ Edit Doubles Team
                    </button>
                  }
                  @if (sel.status !== 'APPROVED' && sel.status !== 'WITHDRAWN' && sel.status !== 'REJECTED') {
                    <button type="button" class="tos-btn-primary w-full justify-center" (click)="action('approve', sel.id)">
                      Approve Registration
                    </button>
                  }
                  @if (sel.status === 'APPROVED' && !sel.checkedIn) {
                    <button type="button" class="tos-btn-primary w-full justify-center" (click)="action('check-in', sel.id)">
                      Check In Player
                    </button>
                  }
                  @if (sel.status !== 'WITHDRAWN' && sel.status !== 'REJECTED') {
                    <div class="grid grid-cols-2 gap-2">
                      <button type="button" class="tos-btn-secondary justify-center" (click)="action('withdraw', sel.id)">Withdraw</button>
                      <button type="button" class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-red-100 cursor-pointer" (click)="action('reject', sel.id)">Reject</button>
                    </div>
                  }
                </div>
              } @else {
                <p class="text-sm text-[#64748B]">Select any registration row to inspect details, approve eligibility, confirm doubles partner, check in, or withdraw.</p>
              }
            </aside>
          </div>

          <section class="grid gap-4 lg:grid-cols-12 items-start">
            <div class="tos-card p-4 lg:col-span-5 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-bold uppercase tracking-wider text-[#0755FF]">Quick Venue QR / Code Check-In</p>
                <a [routerLink]="['/app/tournaments', t.id, 'check-in']" class="text-[11px] font-bold text-[#0755FF] hover:underline">
                  Live QR Dashboard →
                </a>
              </div>
              <p class="text-[11px] text-[#64748B]">Scan or enter a player's REG-XXXXXXXX pass code to verify and check in on match day.</p>
              <div class="flex gap-2">
                <input
                  type="text"
                  [(ngModel)]="scanCodeInput"
                  placeholder="REG-A1B2C3D4"
                  aria-label="Check-in registration code"
                  class="tos-input font-mono uppercase flex-1"
                />
                <button type="button" class="tos-btn-primary text-xs px-3.5 py-2 cursor-pointer" (click)="checkInScannedCode()">
                  Check In Pass
                </button>
              </div>
            </div>

            <div class="tos-card p-4 lg:col-span-7 space-y-2.5">
              <div class="flex items-center justify-between">
                <p class="text-xs font-bold uppercase tracking-wider text-[#0EA5E9]">
                  Open Doubles Partner Pool ({{ partnerPool().length }})
                </p>
                @if (selectedPoolA && selectedPoolB) {
                  <button type="button" class="tos-btn-primary text-xs px-3 py-1 cursor-pointer" (click)="pairSelectedPartners()">
                    Pair Selected Players
                  </button>
                }
              </div>
              @if (partnerPool().length === 0) {
                <p class="text-xs text-[#64748B]">Solo doubles entrants who select "Need a partner" appear here for matching.</p>
              } @else {
                <div class="grid gap-2 sm:grid-cols-2 text-xs">
                  @for (pp of partnerPool(); track pp.id) {
                    <div class="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p class="font-bold text-[#0F172A]">{{ pp.displayParticipant }}</p>
                        <p class="text-[10px] text-[#64748B]">{{ pp.categoryName }} @if (pp.partnerNotes) { · {{ pp.partnerNotes }} }</p>
                      </div>
                      <button
                        type="button"
                        class="rounded px-2 py-1 font-semibold cursor-pointer"
                        [class]="selectedPoolA === pp.id || selectedPoolB === pp.id ? 'bg-[#0755FF] text-white' : 'bg-white border border-[#CBD5E1]'"
                        (click)="togglePoolSelection(pp.id)"
                      >
                        {{ selectedPoolA === pp.id ? 'Slot 1' : selectedPoolB === pp.id ? 'Slot 2' : 'Select' }}
                      </button>
                    </div>
                  }
                </div>
              }
            </div>
          </section>

          @if (withdrawalRequests().length > 0) {
            <section class="tos-card p-4 space-y-2.5">
              <p class="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                Player Withdrawal Requests ({{ withdrawalRequests().length }})
              </p>
              <div class="divide-y divide-[#F1F5F9] text-xs">
                @for (wr of withdrawalRequests(); track wr.id) {
                  <div class="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong class="font-mono text-[#0755FF]">{{ wr.registrationCode }}</strong> ·
                      <span class="font-semibold text-[#0F172A]">{{ wr.participantName }}</span> ({{ wr.categoryName }})
                      @if (wr.reason) { — <span class="text-[#64748B]">{{ wr.reason }}</span> }
                    </div>
                    <div class="flex items-center gap-2">
                      <app-tos-status-badge [label]="wr.status" [tone]="wr.status === 'PENDING' ? 'warning' : 'neutral'" />
                      @if (wr.status === 'PENDING') {
                        <button type="button" class="tos-btn-primary text-[11px] px-2.5 py-1 cursor-pointer" (click)="reviewWithdrawal(wr.id, true)">Approve Withdraw</button>
                        <button type="button" class="tos-btn-secondary text-[11px] px-2.5 py-1 cursor-pointer" (click)="reviewWithdrawal(wr.id, false)">Dismiss</button>
                      }
                    </div>
                  </div>
                }
              </div>
            </section>
          }

          <app-public-share-links-card
            [orgId]="t.organizationId"
            [tournamentId]="t.id"
            mode="REGISTRATION"
            title="Public Player Registration Link &amp; QR Code"
          />
        </div>
      }
    </app-admin-layout>

    <app-tos-modal-shell
      [open]="addOpen()"
      title="Register Athlete / Doubles Pair"
      subtitle="Synchronized with tournament registration rules, duplicate detection & category limits"
      (closed)="addOpen.set(false)"
    >
      <form [formGroup]="regForm" (ngSubmit)="submitRegistration()" class="space-y-3">
        @if (rulesOverview(); as rov) {
          <div class="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 text-[11px] text-[#1E40AF]">
            @if (rov.uniqueIdentityRule.enabled && rov.uniqueIdentityRule.attributeKeys.length > 0) {
              <span><strong>Unique Identity Rule:</strong> {{ rov.uniqueIdentityRule.attributeKeys.join(' + ') }} ({{ rov.uniqueIdentityRule.scope }}) · </span>
            }
            @if (rov.categoryLimitRule.enabled && rov.categoryLimitRule.maxCategoriesPerPlayer) {
              <span><strong>Max Categories/Player:</strong> {{ rov.categoryLimitRule.maxCategoriesPerPlayer }}</span>
            } @else {
              <span>Standard tournament eligibility rules enforced.</span>
            }
          </div>
        }

        <div class="flex flex-wrap gap-1.5 rounded-lg bg-[#F1F5F9] p-1 text-xs">
          <button
            type="button"
            class="flex-1 rounded-md px-3 py-1.5 font-semibold cursor-pointer"
            [class]="regEntryMode() === 'EXISTING' ? 'bg-white text-[#0755FF] shadow-sm' : 'text-[#475569]'"
            (click)="setRegEntryMode('EXISTING')"
          >
            Select Existing Athlete
          </button>
          <button
            type="button"
            class="flex-1 rounded-md px-3 py-1.5 font-semibold cursor-pointer"
            [class]="regEntryMode() === 'NEW_SYNCED' ? 'bg-white text-[#0755FF] shadow-sm' : 'text-[#475569]'"
            (click)="setRegEntryMode('NEW_SYNCED')"
          >
            + Create New Athlete (Synced Form)
          </button>
        </div>

        <div>
          <label for="reg-cat" class="block text-xs font-semibold text-[#334155] mb-1">Category *</label>
          <select id="reg-cat" class="tos-input" formControlName="categoryId">
            @for (c of categories(); track c.id) {
              <option [value]="c.id">{{ c.name }} ({{ c.matchFormat }} · Fee {{ c.currency }} {{ (c.entryFeeMinor / 100).toFixed(0) }})</option>
            }
          </select>
        </div>

        @if (regEntryMode() === 'EXISTING') {
          <div>
            <label for="reg-player" class="block text-xs font-semibold text-[#334155] mb-1">Primary Player *</label>
            <select id="reg-player" class="tos-input" formControlName="playerId">
              @for (p of players(); track p.id) {
                <option [value]="p.id">{{ p.fullName }} ({{ p.playerCode }})</option>
              }
            </select>
          </div>
        } @else {
          <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2.5 text-xs">
            <p class="font-bold text-[#0F172A]">Primary Athlete Details (Same as Public Registration)</p>
            <div>
              <label for="reg-new-name" class="block font-semibold text-[#334155] mb-1">Full Name *</label>
              <input id="reg-new-name" type="text" class="tos-input" [(ngModel)]="newAthlete.fullName" [ngModelOptions]="{ standalone: true }" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label for="reg-new-email" class="block font-semibold text-[#334155] mb-1">Email</label>
                <input id="reg-new-email" type="email" class="tos-input" [(ngModel)]="newAthlete.email" [ngModelOptions]="{ standalone: true }" />
              </div>
              <div>
                <label for="reg-new-phone" class="block font-semibold text-[#334155] mb-1">Mobile Number</label>
                <input id="reg-new-phone" type="tel" class="tos-input" [(ngModel)]="newAthlete.phone" [ngModelOptions]="{ standalone: true }" />
              </div>
              <div>
                <label for="reg-new-gender" class="block font-semibold text-[#334155] mb-1">Gender *</label>
                <select id="reg-new-gender" class="tos-input" [(ngModel)]="newAthlete.gender" [ngModelOptions]="{ standalone: true }">
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label for="reg-new-dob" class="block font-semibold text-[#334155] mb-1">Date of Birth</label>
                <input id="reg-new-dob" type="date" class="tos-input" [(ngModel)]="newAthlete.dateOfBirth" [ngModelOptions]="{ standalone: true }" />
              </div>
              <div>
                <label for="reg-new-club" class="block font-semibold text-[#334155] mb-1">Club / Academy</label>
                <input id="reg-new-club" type="text" class="tos-input" [(ngModel)]="newAthlete.clubName" [ngModelOptions]="{ standalone: true }" />
              </div>
              <div>
                <label for="reg-new-city" class="block font-semibold text-[#334155] mb-1">City</label>
                <input id="reg-new-city" type="text" class="tos-input" [(ngModel)]="newAthlete.city" [ngModelOptions]="{ standalone: true }" />
              </div>
            </div>
          </div>
        }

        @if (selectedCategoryIsDoubles()) {
          <div class="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-bold text-[#14243A]">
                {{ selectedCategoryIsMixed() ? 'Mixed Doubles (1 Male + 1 Female)' : 'Doubles Pair Details' }}
              </span>
              <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#0755FF] cursor-pointer">
                <input type="checkbox" formControlName="partnerWanted" />
                <span>Need a partner (add to Open Partner Pool)</span>
              </label>
            </div>
            @if (!regForm.controls.partnerWanted.value) {
              <div>
                <label for="reg-team-name" class="block text-xs font-semibold text-[#334155] mb-1">Team Name (Optional)</label>
                <input id="reg-team-name" type="text" class="tos-input" formControlName="teamName" placeholder="e.g. City Smashers" />
              </div>
              @if (regEntryMode() === 'EXISTING') {
                <div>
                  <label for="reg-partner" class="block text-xs font-semibold text-[#334155] mb-1">Doubles Partner *</label>
                  <select id="reg-partner" class="tos-input" formControlName="partnerPlayerId">
                    <option value="">-- Select Partner --</option>
                    @for (p of players(); track p.id) {
                      <option [value]="p.id">{{ p.fullName }} ({{ p.gender }} · {{ p.playerCode }})</option>
                    }
                  </select>
                </div>
              } @else {
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label for="reg-new-pname" class="block font-semibold text-[#334155] mb-1">Partner Full Name *</label>
                    <input id="reg-new-pname" type="text" class="tos-input" [(ngModel)]="newAthlete.partnerFullName" [ngModelOptions]="{ standalone: true }" />
                  </div>
                  <div>
                    <label for="reg-new-pgender" class="block font-semibold text-[#334155] mb-1">Partner Gender *</label>
                    <select id="reg-new-pgender" class="tos-input" [(ngModel)]="newAthlete.partnerGender" [ngModelOptions]="{ standalone: true }">
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                    </select>
                  </div>
                  <div>
                    <label for="reg-new-pemail" class="block font-semibold text-[#334155] mb-1">Partner Email</label>
                    <input id="reg-new-pemail" type="email" class="tos-input" [(ngModel)]="newAthlete.partnerEmail" [ngModelOptions]="{ standalone: true }" />
                  </div>
                  <div>
                    <label for="reg-new-pphone" class="block font-semibold text-[#334155] mb-1">Partner Phone</label>
                    <input id="reg-new-pphone" type="tel" class="tos-input" [(ngModel)]="newAthlete.partnerPhone" [ngModelOptions]="{ standalone: true }" />
                  </div>
                  <div>
                    <label for="reg-new-pdob" class="block font-semibold text-[#334155] mb-1">Partner Date of Birth</label>
                    <input id="reg-new-pdob" type="date" class="tos-input" [(ngModel)]="newAthlete.partnerDateOfBirth" [ngModelOptions]="{ standalone: true }" />
                  </div>
                  <div>
                    <label for="reg-new-pclub" class="block font-semibold text-[#334155] mb-1">Partner Club / Academy</label>
                    <input id="reg-new-pclub" type="text" class="tos-input" [(ngModel)]="newAthlete.partnerClubName" [ngModelOptions]="{ standalone: true }" />
                  </div>
                </div>
                @if (modalDynamicFields().length > 0) {
                  <div class="border-t border-slate-200 pt-2.5 space-y-2">
                    <p class="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">Partner Organization &amp; Custom Fields</p>
                    <app-dynamic-form-fields-renderer
                      [fields]="modalDynamicFields()"
                      [values]="modalPartnerCustomValues"
                      (valuesChange)="modalPartnerCustomValues = $event"
                      [uploadingFieldKey]="modalPartnerUploadingKey()"
                      [gridLayout]="true"
                      (fileSelected)="uploadModalPartnerCustomFile($event)"
                      idPrefix="adm_preg_"
                    />
                  </div>
                }
              }
              @if (modalGenderWarning(); as gw) {
                <p class="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626]">
                  {{ gw }}
                </p>
              }
            }
          </div>
        }
        <div>
          <label for="reg-coupon" class="block text-xs font-semibold text-[#334155] mb-1">Marketing Promo / Fee Waiver Coupon (Optional)</label>
          <input id="reg-coupon" type="text" class="tos-input font-mono uppercase" formControlName="couponCode" placeholder="e.g. EXPLORE100" />
        </div>
        @if (modalDynamicFields().length > 0) {
          <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
            <p class="text-xs font-bold text-[#0755FF]">Custom Registration Fields</p>
            <app-dynamic-form-fields-renderer
              [fields]="modalDynamicFields()"
              [values]="modalCustomValues"
              (valuesChange)="modalCustomValues = $event"
              [uploadingFieldKey]="modalUploadingKey()"
              (fileSelected)="uploadModalCustomFile($event)"
              idPrefix="adm_reg_"
            />
          </div>
        }
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary" (click)="addOpen.set(false)">Cancel</button>
          <button type="submit" class="tos-btn-primary" [disabled]="(regEntryMode() === 'EXISTING' ? regForm.invalid : !newAthlete.fullName.trim()) || !!modalGenderWarning()">
            Submit Registration
          </button>
        </div>
      </form>
    </app-tos-modal-shell>

    <!-- Edit Doubles / Mixed Doubles Team Modal -->
    <app-tos-modal-shell
      [open]="editTeamOpen()"
      title="Edit Doubles / Mixed Doubles Team"
      subtitle="Update team name or swap pair members prior to draw publication"
      (closed)="editTeamOpen.set(false)"
    >
      <div class="space-y-3 text-xs">
        <div>
          <label for="ed-team-name" class="block font-semibold text-[#334155] mb-1">Team Name (Optional)</label>
          <input id="ed-team-name" type="text" class="tos-input" [(ngModel)]="editTeamName" placeholder="Team Name" />
        </div>
        <div>
          <label for="ed-p1" class="block font-semibold text-[#334155] mb-1">Player 1 *</label>
          <select id="ed-p1" class="tos-input" [(ngModel)]="editPlayer1Id">
            @for (p of players(); track p.id) {
              <option [value]="p.id">{{ p.fullName }} ({{ p.gender }})</option>
            }
          </select>
        </div>
        <div>
          <label for="ed-p2" class="block font-semibold text-[#334155] mb-1">Player 2 (Partner) *</label>
          <select id="ed-p2" class="tos-input" [(ngModel)]="editPlayer2Id">
            @for (p of players(); track p.id) {
              <option [value]="p.id">{{ p.fullName }} ({{ p.gender }})</option>
            }
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary cursor-pointer" (click)="editTeamOpen.set(false)">Cancel</button>
          <button type="button" class="tos-btn-primary cursor-pointer" (click)="saveEditedTeam()">Save Team Changes</button>
        </div>
      </div>
    </app-tos-modal-shell>

    <!-- Bulk Approval / Rejection Confirmation Modal -->
    <app-tos-modal-shell
      [open]="!!bulkConfirmState()"
      [title]="bulkConfirmState()?.action === 'APPROVE' ? 'Confirm Bulk Player Approval' : 'Confirm Bulk Player Rejection'"
      subtitle="All selected entries are validated against tournament eligibility and participation limit rules"
      (closed)="bulkConfirmState.set(null)"
    >
      <div class="space-y-4 text-xs text-[#172033]">
        <p class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 leading-relaxed">
          @if (bulkConfirmState()?.scope === 'ALL_PENDING') {
            You are about to <strong>{{ bulkConfirmState()?.action === 'APPROVE' ? 'APPROVE' : 'REJECT' }}</strong> all
            <strong>{{ pendingActionableCount() }}</strong> pending registrations matching your current view.
          } @else {
            You are about to <strong>{{ bulkConfirmState()?.action === 'APPROVE' ? 'APPROVE' : 'REJECT' }}</strong>
            <strong>{{ selectedRegIds().length }}</strong> selected registration(s).
          }
          Invalid or rule-violating entries will never be approved silently and will appear in a summary report.
        </p>

        @if (bulkConfirmState()?.action === 'REJECT') {
          <div>
            <label for="bulk-rej-reason" class="block font-semibold text-[#334155] mb-1">Rejection Reason (Optional)</label>
            <input id="bulk-rej-reason" type="text" class="tos-input" [(ngModel)]="bulkRejectReason" placeholder="e.g. Incomplete eligibility document or duplicate entry" />
          </div>
        }

        <div class="flex justify-end gap-2">
          <button type="button" class="tos-btn-secondary cursor-pointer" (click)="bulkConfirmState.set(null)">Cancel</button>
          <button
            type="button"
            class="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
            [class]="bulkConfirmState()?.action === 'APPROVE' ? 'bg-[#16A34A] hover:bg-[#15803D]' : 'bg-[#DC2626] hover:bg-[#B91C1C]'"
            [disabled]="bulkBusy()"
            (click)="executeBulkAction()"
          >
            {{ bulkBusy() ? 'Processing…' : (bulkConfirmState()?.action === 'APPROVE' ? 'Confirm Bulk Approve' : 'Confirm Bulk Reject') }}
          </button>
        </div>
      </div>
    </app-tos-modal-shell>

    @if (tournament(); as t) {
      <app-ma-csv-import-modal
        [open]="csvImportOpen()"
        [orgId]="t.organizationId"
        [initialTournamentId]="t.id"
        initialScope="TOURNAMENT_CATEGORY"
        (closed)="csvImportOpen.set(false)"
        (imported)="loadRegistrations()"
      />
    }
  `,
})
export class TournamentRegistrationsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly viewport = inject(ViewportService);
  private readonly regApi = inject(PlayerRegistrationService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly payApi = inject(PaymentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly tournament = signal<TournamentDetailDto | null>(null);
  protected readonly categories = computed<CategoryDto[]>(() => this.tournament()?.categories ?? []);
  protected readonly players = signal<PlayerDto[]>([]);
  protected readonly registrations = signal<RegistrationDto[]>([]);
  protected readonly selected = signal<RegistrationDto | null>(null);
  protected readonly statusFilter = signal('ALL');
  protected readonly addOpen = signal(false);
  protected readonly csvImportOpen = signal(false);
  protected readonly editTeamOpen = signal(false);
  protected readonly formFields = signal<DynamicFormFieldDto[]>([]);
  protected readonly withdrawalRequests = signal<WithdrawalRequestDto[]>([]);
  protected readonly rulesOverview = signal<TournamentRulesOverviewDto | null>(null);
  protected readonly modalUploadingKey = signal<string | null>(null);
  protected readonly modalPartnerUploadingKey = signal<string | null>(null);
  protected readonly regEntryMode = signal<'EXISTING' | 'NEW_SYNCED'>('EXISTING');
  protected readonly selectedRegIds = signal<string[]>([]);
  protected readonly bulkBusy = signal(false);
  protected readonly bulkConfirmState = signal<{ action: 'APPROVE' | 'REJECT'; scope: 'SELECTED' | 'ALL_PENDING' } | null>(null);
  protected readonly bulkResult = signal<BulkActionResultDto | null>(null);
  protected bulkRejectReason = '';

  protected newAthlete = {
    fullName: '',
    email: '',
    phone: '',
    gender: 'MALE',
    dateOfBirth: '',
    clubName: '',
    city: '',
    partnerFullName: '',
    partnerEmail: '',
    partnerPhone: '',
    partnerGender: 'FEMALE',
    partnerDateOfBirth: '',
    partnerClubName: '',
  };

  protected categoryFilter = '';
  protected searchQuery = '';
  protected scanCodeInput = '';
  protected selectedPoolA: string | null = null;
  protected selectedPoolB: string | null = null;
  protected modalCustomValues: Record<string, CustomValueInput> = {};
  protected modalPartnerCustomValues: Record<string, CustomValueInput> = {};

  protected editTargetRegId = '';
  protected editPlayer1Id = '';
  protected editPlayer2Id = '';
  protected editTeamName = '';

  protected readonly regForm = this.fb.nonNullable.group({
    categoryId: ['', Validators.required],
    playerId: ['', Validators.required],
    partnerPlayerId: [''],
    partnerWanted: [false],
    teamName: [''],
    couponCode: [''],
  });

  protected readonly partnerPool = computed(() =>
    this.registrations().filter((r) => r.partnerWanted && r.status !== 'WITHDRAWN' && r.status !== 'REJECTED'),
  );

  protected readonly pendingActionableCount = computed(() =>
    this.registrations().filter((r) => r.status === 'PENDING' || r.status === 'WAITLISTED').length,
  );

  protected readonly allVisibleSelected = computed(() => {
    const list = this.registrations();
    return list.length > 0 && list.every((r) => this.selectedRegIds().includes(r.id));
  });

  protected readonly singlesCount = computed(() => this.registrations().filter((r) => r.entryType === 'SINGLES').length);
  protected readonly doublesCount = computed(() => this.registrations().filter((r) => r.entryType === 'DOUBLES').length);

  protected selectedCategoryIsDoubles(): boolean {
    const cid = this.regForm.controls.categoryId.value;
    return this.categories().find((c) => c.id === cid)?.matchFormat === 'DOUBLES';
  }

  protected selectedCategoryIsMixed(): boolean {
    const cid = this.regForm.controls.categoryId.value;
    const cat = this.categories().find((c) => c.id === cid);
    return !!cat && cat.matchFormat === 'DOUBLES' && (cat.discipline === 'XD' || cat.discipline === 'WRXD' || cat.gender === 'MIXED' || cat.name.toLowerCase().includes('mixed'));
  }

  protected setRegEntryMode(mode: 'EXISTING' | 'NEW_SYNCED'): void {
    this.regEntryMode.set(mode);
  }

  protected modalGenderWarning(): string | null {
    const cid = this.regForm.controls.categoryId.value;
    const cat = this.categories().find((c) => c.id === cid);
    if (!cat) return null;

    if (this.regEntryMode() === 'NEW_SYNCED') {
      const g1 = this.newAthlete.gender;
      if (cat.matchFormat !== 'DOUBLES') {
        if (cat.gender === 'MALE' && g1 !== 'MALE') return `${cat.name} requires a Male player.`;
        if (cat.gender === 'FEMALE' && g1 !== 'FEMALE') return `${cat.name} requires a Female player.`;
        return null;
      }
      if (this.regForm.controls.partnerWanted.value) return null;
      const g2 = this.newAthlete.partnerGender;
      if (this.selectedCategoryIsMixed()) {
        const valid = (g1 === 'MALE' && g2 === 'FEMALE') || (g1 === 'FEMALE' && g2 === 'MALE');
        if (!valid) return `Mixed Doubles requires 1 Male and 1 Female player (${g1} + ${g2} is invalid).`;
      }
      return null;
    }

    const p1 = this.players().find((p) => p.id === this.regForm.controls.playerId.value);
    if (!p1) return null;

    if (cat.matchFormat !== 'DOUBLES') {
      if (cat.gender === 'MALE' && p1.gender !== 'MALE') return `${cat.name} requires a Male player.`;
      if (cat.gender === 'FEMALE' && p1.gender !== 'FEMALE') return `${cat.name} requires a Female player.`;
      return null;
    }
    if (this.regForm.controls.partnerWanted.value) return null;
    const p2 = this.players().find((p) => p.id === this.regForm.controls.partnerPlayerId.value);
    if (!p2) return null;
    if (p1.id === p2.id) return 'Primary player and partner cannot be the same athlete.';
    if (this.selectedCategoryIsMixed()) {
      const valid = (p1.gender === 'MALE' && p2.gender === 'FEMALE') || (p1.gender === 'FEMALE' && p2.gender === 'MALE');
      if (!valid) return `Mixed Doubles requires 1 Male and 1 Female player (${p1.gender} + ${p2.gender} is invalid).`;
    } else if (cat.gender === 'MALE' && (p1.gender !== 'MALE' || p2.gender !== 'MALE')) {
      return `${cat.name} requires two Male players.`;
    } else if (cat.gender === 'FEMALE' && (p1.gender !== 'FEMALE' || p2.gender !== 'FEMALE')) {
      return `${cat.name} requires two Female players.`;
    }
    return null;
  }

  protected countByStatus(st: string): number {
    return this.registrations().filter((r) => r.status === st).length;
  }

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.route.snapshot.paramMap.get('id');
    if (orgId && id) {
      this.tourneyApi.getTournament(orgId, id).subscribe((t) => {
        this.tournament.set(t);
        if (t.categories.length > 0) {
          this.regForm.patchValue({ categoryId: t.categories[0].id });
        }
      });
      this.regApi.listPlayers(orgId).subscribe((p) => {
        this.players.set(p);
        if (p.length > 0) {
          this.regForm.patchValue({ playerId: p[0].id });
        }
      });
      this.loadRegistrations();
      this.regApi.listFormFields(orgId, id, '', false).subscribe((f) => this.formFields.set(f));
      this.regApi.listWithdrawalRequests(orgId, id).subscribe({ next: (w) => this.withdrawalRequests.set(w), error: () => {} });
      this.regApi.getTournamentRulesOverview(orgId, id).subscribe({ next: (r) => this.rulesOverview.set(r), error: () => {} });
    }
  }

  protected checkInScannedCode(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    const code = this.scanCodeInput.trim();
    if (!orgId || !tid || !code) return;
    this.regApi.checkInByCode(orgId, tid, code).subscribe({
      next: (updated) => {
        this.scanCodeInput = '';
        this.selected.set(updated);
        this.toast.show({ title: `Checked in ${updated.displayParticipant} (${updated.registrationCode}).`, tone: 'success' });
        this.loadRegistrations();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Check-in failed.', tone: 'error' }),
    });
  }

  protected togglePoolSelection(regId: string): void {
    if (this.selectedPoolA === regId) {
      this.selectedPoolA = null;
    } else if (this.selectedPoolB === regId) {
      this.selectedPoolB = null;
    } else if (!this.selectedPoolA) {
      this.selectedPoolA = regId;
    } else {
      this.selectedPoolB = regId;
    }
  }

  protected pairSelectedPartners(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid || !this.selectedPoolA || !this.selectedPoolB) return;
    this.regApi.pairOpenPartners(orgId, tid, this.selectedPoolA, this.selectedPoolB).subscribe({
      next: (paired) => {
        this.selectedPoolA = null;
        this.selectedPoolB = null;
        this.selected.set(paired);
        this.toast.show({ title: `Paired doubles team: ${paired.displayParticipant}.`, tone: 'success' });
        this.loadRegistrations();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Partner pairing failed.', tone: 'error' }),
    });
  }

  protected reviewWithdrawal(reqId: string, approve: boolean): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.regApi.reviewWithdrawalRequest(orgId, tid, reqId, approve).subscribe({
      next: (updated) => {
        this.withdrawalRequests.update((list) => list.map((w) => (w.id === updated.id ? updated : w)));
        this.toast.show({ title: approve ? 'Withdrawal approved and slot freed.' : 'Withdrawal request dismissed.', tone: 'success' });
        this.loadRegistrations();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Review failed.', tone: 'error' }),
    });
  }

  protected modalDynamicFields(): DynamicFormFieldDto[] {
    const cid = this.regForm.controls.categoryId.value;
    const byKey = new Map<string, DynamicFormFieldDto>();
    for (const f of this.formFields()) {
      if (!f.categoryId) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    for (const f of this.formFields()) {
      if (cid && f.categoryId === cid) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    return [...byKey.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  protected exportUrl(format: 'xlsx' | 'csv'): string {
    const orgId = this.auth.activeOrganization()?.id ?? '';
    const tid = this.tournament()?.id ?? '';
    return this.regApi.getExportUrl(orgId, tid, format, this.statusFilter(), this.categoryFilter, this.searchQuery);
  }

  protected summaryExportUrl(format: 'pdf' | 'xlsx' | 'csv'): string {
    const orgId = this.auth.activeOrganization()?.id ?? '';
    const tid = this.tournament()?.id ?? '';
    return orgId && tid
      ? `/api/v1/organizations/${orgId}/reports/player-tournament-summary/export?tournamentId=${tid}&format=${format}`
      : '#';
  }

  protected customFileUrl(orgId: string, tid: string, assetId: string): string {
    return this.regApi.getRegistrationFileUrl(orgId, tid, assetId);
  }

  protected isImageCustomValue(fieldKey: string, valueText?: string | null): boolean {
    const k = fieldKey.toLowerCase();
    const v = (valueText ?? '').toLowerCase();
    return (
      k.includes('photo') ||
      k.includes('image') ||
      k.includes('avatar') ||
      k.includes('pic') ||
      v.endsWith('.png') ||
      v.endsWith('.jpg') ||
      v.endsWith('.jpeg') ||
      v.endsWith('.webp')
    );
  }

  protected uploadModalCustomFile(sel: DynamicFileSelection): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.modalUploadingKey.set(sel.fieldKey);
    this.regApi.uploadRegistrationFile(orgId, tid, sel.file, sel.maxFileMb).subscribe({
      next: (up) => {
        this.modalCustomValues = {
          ...this.modalCustomValues,
          [sel.fieldKey]: { fieldKey: sel.fieldKey, valueText: up.filename, fileAssetId: up.assetId },
        };
        this.modalUploadingKey.set(null);
      },
      error: (err) => {
        this.modalUploadingKey.set(null);
        this.toast.show({ title: err?.error?.detail ?? 'File upload failed.', tone: 'error' });
      },
    });
  }

  protected uploadModalPartnerCustomFile(sel: DynamicFileSelection): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    this.modalPartnerUploadingKey.set(sel.fieldKey);
    this.regApi.uploadRegistrationFile(orgId, tid, sel.file, sel.maxFileMb).subscribe({
      next: (up) => {
        this.modalPartnerCustomValues = {
          ...this.modalPartnerCustomValues,
          [sel.fieldKey]: { fieldKey: sel.fieldKey, valueText: up.filename, fileAssetId: up.assetId },
        };
        this.modalPartnerUploadingKey.set(null);
      },
      error: (err) => {
        this.modalPartnerUploadingKey.set(null);
        this.toast.show({ title: err?.error?.detail ?? 'Partner file upload failed.', tone: 'error' });
      },
    });
  }

  protected loadRegistrations(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const id = this.route.snapshot.paramMap.get('id');
    if (!orgId || !id) return;
    this.regApi
      .listRegistrations(orgId, id, this.statusFilter(), this.categoryFilter, this.searchQuery)
      .subscribe((list) => {
      this.registrations.set(list);
      if (this.selected()) {
        const refreshed = list.find((item) => item.id === this.selected()?.id) ?? null;
        this.selected.set(refreshed);
      } else if (list.length > 0) {
        this.selected.set(list[0]);
      }
    });
  }

  protected openAddModal(): void {
    this.addOpen.set(true);
  }

  protected openEditTeamModal(sel: RegistrationDto): void {
    this.editTargetRegId = sel.id;
    this.editPlayer1Id = sel.player1Id ?? '';
    this.editPlayer2Id = sel.player2Id ?? '';
    this.editTeamName = sel.teamName ?? '';
    this.editTeamOpen.set(true);
  }

  protected saveEditedTeam(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid || !this.editTargetRegId || !this.editPlayer1Id || !this.editPlayer2Id) return;
    this.regApi
      .updateDoublesTeam(orgId, tid, this.editTargetRegId, {
        playerId: this.editPlayer1Id,
        partnerPlayerId: this.editPlayer2Id,
        teamName: this.editTeamName.trim() || null,
      })
      .subscribe({
        next: (updated) => {
          this.editTeamOpen.set(false);
          this.selected.set(updated);
          this.toast.show({ title: `Updated team: ${updated.displayParticipant}`, tone: 'success' });
          this.loadRegistrations();
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to update team.', tone: 'error' }),
      });
  }

  protected reopenRegistration(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const t = this.tournament();
    if (!orgId || !t) return;
    this.tourneyApi.transitionTournament(orgId, t.id, 'REGISTRATION_OPEN', 'Reopened player registration').subscribe({
      next: (updated) => {
        this.tournament.set(updated);
        this.toast.show({ title: 'Player registration reopened cleanly.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Could not reopen registration.', tone: 'error' }),
    });
  }

  protected collectFee(sel: RegistrationDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.payApi.createEntryFeeOrder(orgId, sel.id, sel.displayParticipant).subscribe({
      next: (order) => void this.router.navigate(['/app/checkout', order.id]),
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Could not initiate checkout.', tone: 'error' }),
    });
  }

  protected submitRegistration(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    const v = this.regForm.getRawValue();
    if (this.regEntryMode() === 'NEW_SYNCED') {
      if (!v.categoryId || !this.newAthlete.fullName.trim()) {
        this.toast.show({ title: 'Category and athlete full name are required.', tone: 'warning' });
        return;
      }
      this.regApi
        .createManualWithPlayer(orgId, tid, {
          categoryId: v.categoryId,
          fullName: this.newAthlete.fullName.trim(),
          email: this.newAthlete.email || null,
          phone: this.newAthlete.phone || null,
          gender: this.newAthlete.gender,
          dateOfBirth: this.newAthlete.dateOfBirth || null,
          city: this.newAthlete.city || null,
          clubName: this.newAthlete.clubName || null,
          partnerFullName: !v.partnerWanted ? (this.newAthlete.partnerFullName || null) : null,
          partnerEmail: !v.partnerWanted ? (this.newAthlete.partnerEmail || null) : null,
          partnerPhone: !v.partnerWanted ? (this.newAthlete.partnerPhone || null) : null,
          partnerGender: !v.partnerWanted ? this.newAthlete.partnerGender : null,
          partnerDateOfBirth: !v.partnerWanted ? (this.newAthlete.partnerDateOfBirth || null) : null,
          partnerClubName: !v.partnerWanted ? (this.newAthlete.partnerClubName || null) : null,
          teamName: v.teamName?.trim() || null,
          partnerWanted: v.partnerWanted,
          couponCode: v.couponCode?.trim() || null,
          customValues: Object.values(this.modalCustomValues),
          partnerCustomValues: !v.partnerWanted ? Object.values(this.modalPartnerCustomValues) : [],
        })
        .subscribe({
          next: (created) => {
            this.addOpen.set(false);
            this.modalCustomValues = {};
            this.modalPartnerCustomValues = {};
            this.newAthlete = {
              fullName: '',
              email: '',
              phone: '',
              gender: 'MALE',
              dateOfBirth: '',
              clubName: '',
              city: '',
              partnerFullName: '',
              partnerEmail: '',
              partnerPhone: '',
              partnerGender: 'FEMALE',
              partnerDateOfBirth: '',
              partnerClubName: '',
            };
            this.selected.set(created);
            this.toast.show({ title: `Athlete created & registered (${created.registrationCode}).`, tone: 'success' });
            this.loadRegistrations();
            this.regApi.listPlayers(orgId).subscribe((p) => this.players.set(p));
          },
          error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Registration blocked.', tone: 'error' }),
        });
      return;
    }
    if (this.regForm.invalid) return;
    this.regApi
      .createRegistration(orgId, tid, {
        categoryId: v.categoryId,
        playerId: v.playerId,
        partnerPlayerId: v.partnerWanted ? null : (v.partnerPlayerId ? v.partnerPlayerId : null),
        partnerWanted: v.partnerWanted,
        teamName: v.teamName?.trim() ? v.teamName.trim() : null,
        autoConfirmPartner: true,
        couponCode: v.couponCode?.trim() ? v.couponCode.trim() : null,
        customValues: Object.values(this.modalCustomValues),
      })
      .subscribe({
        next: (created) => {
          this.addOpen.set(false);
          this.modalCustomValues = {};
          this.selected.set(created);
          this.toast.show({ title: `Registration created (${created.status}).`, tone: 'success' });
          this.loadRegistrations();
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Registration blocked.', tone: 'error' }),
      });
  }

  protected isRegSelected(id: string): boolean {
    return this.selectedRegIds().includes(id);
  }

  protected toggleSelectReg(id: string, checked: boolean): void {
    this.selectedRegIds.update((curr) =>
      checked ? (curr.includes(id) ? curr : [...curr, id]) : curr.filter((x) => x !== id),
    );
  }

  protected toggleSelectAllRegs(checked: boolean): void {
    this.selectedRegIds.set(checked ? this.registrations().map((r) => r.id) : []);
  }

  protected openBulkConfirm(action: 'APPROVE' | 'REJECT', scope: 'SELECTED' | 'ALL_PENDING'): void {
    this.bulkRejectReason = '';
    this.bulkConfirmState.set({ action, scope });
  }

  protected executeBulkAction(): void {
    const cfg = this.bulkConfirmState();
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!cfg || !orgId || !tid) return;
    this.bulkBusy.set(true);
    this.regApi
      .bulkAction(orgId, tid, {
        action: cfg.action,
        scope: cfg.scope,
        registrationIds: cfg.scope === 'SELECTED' ? this.selectedRegIds() : undefined,
        reason: cfg.action === 'REJECT' ? (this.bulkRejectReason.trim() || 'Bulk rejected by organizer') : undefined,
        categoryIdFilter: this.categoryFilter || null,
      })
      .subscribe({
        next: (res) => {
          this.bulkBusy.set(false);
          this.bulkConfirmState.set(null);
          this.bulkResult.set(res);
          this.selectedRegIds.set([]);
          this.toast.show({
            title: res.summary,
            tone: res.failed > 0 ? 'warning' : 'success',
          });
          this.loadRegistrations();
        },
        error: (err) => {
          this.bulkBusy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Bulk action failed.', tone: 'error' });
        },
      });
  }

  protected action(kind: 'approve' | 'reject' | 'withdraw' | 'confirm-partner' | 'check-in', regId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    const tid = this.tournament()?.id;
    if (!orgId || !tid) return;
    const obs =
      kind === 'approve'
        ? this.regApi.approveRegistration(orgId, tid, regId)
        : kind === 'reject'
          ? this.regApi.rejectRegistration(orgId, tid, regId)
          : kind === 'withdraw'
            ? this.regApi.withdrawRegistration(orgId, tid, regId)
            : kind === 'confirm-partner'
              ? this.regApi.confirmPartner(orgId, tid, regId)
              : this.regApi.checkIn(orgId, tid, regId);
    obs.subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.toast.show({ title: `Updated: ${updated.status}`, tone: 'success' });
        this.loadRegistrations();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Action failed.', tone: 'error' }),
    });
  }

  protected statusTone(status: string): StatusTone {
    switch (status) {
      case 'APPROVED':
        return 'success';
      case 'RESERVED':
      case 'PENDING':
      case 'WAITLISTED':
        return 'warning';
      case 'REJECTED':
      case 'WITHDRAWN':
        return 'danger';
      default:
        return 'neutral';
    }
  }
}
