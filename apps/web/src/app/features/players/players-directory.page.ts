import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ViewportService } from '../../core/layout/viewport.service';
import {
  BulkPlayerActionResultDto,
  CustomValueInput,
  DynamicFormFieldDto,
  PlayerDto,
  PlayerRegistrationService,
  TournamentRulesOverviewDto,
} from '../../core/players/player-registration.service';
import { CategoryDto, TournamentApiService, TournamentSummaryDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import {
  DynamicFileSelection,
  DynamicFormFieldsRendererComponent,
} from '../../shared/ui/dynamic-form-fields-renderer.component';
import { MaCsvImportModalComponent } from '../../shared/ui/ma-csv-import-modal.component';
import { MaPlayerAvatarGroupComponent } from '../../shared/ui/ma-player-avatar-group.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-players-directory-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosModalShellComponent,
    MaCsvImportModalComponent,
    MaPlayerAvatarGroupComponent,
    DynamicFormFieldsRendererComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Players Directory"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-7xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Player Management</h1>
            <p class="text-sm text-[#64748B]">Organization athlete directory, eligibility status, guardian consent, and bulk CSV import.</p>
          </div>
          <div class="flex flex-wrap gap-2.5">
            <button type="button" class="tos-btn-secondary cursor-pointer" (click)="importOpen.set(true)">Import CSV</button>
            <button type="button" class="tos-btn-secondary cursor-pointer" (click)="openDoublesModal()">+ Add Doubles Team</button>
            <button type="button" class="tos-btn-primary cursor-pointer" (click)="openAddPlayerModal()">+ Add Player</button>
          </div>
        </div>

        <!-- KPI Strip matching 026-player-management-dashboard.png -->
        <section class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <app-tos-kpi-card label="Total Players" [value]="players().length" tone="blue"><span kpiIcon>👥</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Verified" [value]="verifiedCount()" tone="green"><span kpiIcon>✓</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Pending Review" [value]="pendingCount()" tone="amber"><span kpiIcon>🕒</span></app-tos-kpi-card>
          <app-tos-kpi-card label="Minors (U18)" [value]="minorCount()" tone="purple"><span kpiIcon>🛡</span></app-tos-kpi-card>
        </section>

        <!-- Filter & Search -->
        <div class="tos-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-2">
            @for (tab of ['ALL', 'VERIFIED', 'PENDING', 'REJECTED']; track tab) {
              <button
                type="button"
                class="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                [class]="statusFilter() === tab ? 'bg-[#0755FF] text-white' : 'bg-[#F1F5F9] text-[#475569]'"
                (click)="setStatus(tab)"
              >
                {{ tab }}
              </button>
            }
          </div>
          <input
            type="search"
            class="tos-input w-full sm:w-64"
            placeholder="Search name, email or PID..."
            [(ngModel)]="searchText"
            (ngModelChange)="loadPlayers()"
          />
        </div>

        <!-- Bulk Player Verification & Rejection Bar -->
        <div class="tos-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="flex flex-wrap items-center gap-2.5">
            <label class="inline-flex items-center gap-2 font-semibold text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                [checked]="allVisibleSelected()"
                (change)="toggleSelectAll($any($event.target).checked)"
                aria-label="Select all visible players"
              />
              <span>Select All ({{ players().length }})</span>
            </label>
            <span class="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-bold text-[#0755FF]">
              {{ selectedPlayerIds().length }} selected
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-45 text-white px-3 py-1.5 font-semibold cursor-pointer"
              [disabled]="selectedPlayerIds().length === 0 || bulkBusy()"
              (click)="runBulkAction('VERIFY', 'SELECTED')"
            >
              ✓ Verify Selected ({{ selectedPlayerIds().length }})
            </button>
            <button
              type="button"
              class="rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-45 text-white px-3 py-1.5 font-semibold cursor-pointer"
              [disabled]="selectedPlayerIds().length === 0 || bulkBusy()"
              (click)="openBulkRejectConfirm('SELECTED')"
            >
              ✕ Reject Selected
            </button>
            @if (pendingCount() > 0) {
              <button
                type="button"
                class="rounded-lg border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 font-semibold cursor-pointer"
                [disabled]="bulkBusy()"
                (click)="runBulkAction('VERIFY', 'ALL_PENDING')"
              >
                Verify All Pending ({{ pendingCount() }})
              </button>
              <button
                type="button"
                class="rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-[#B91C1C] px-3 py-1.5 font-semibold cursor-pointer"
                [disabled]="bulkBusy()"
                (click)="openBulkRejectConfirm('ALL_PENDING')"
              >
                Reject All Pending
              </button>
            }
          </div>
        </div>

        @if (bulkResult(); as br) {
          <div class="rounded-xl border p-3.5 text-xs space-y-2" [class]="(br.failed + br.skipped) > 0 ? 'border-amber-300 bg-amber-50' : 'border-emerald-200 bg-emerald-50'">
            <div class="flex items-center justify-between gap-2">
              <p class="font-bold text-[#0F172A]">{{ br.summary }}</p>
              <button type="button" class="text-[11px] font-semibold text-[#475569] hover:underline cursor-pointer" (click)="bulkResult.set(null)">Dismiss</button>
            </div>
            @if (br.failures.length > 0) {
              <ul class="space-y-1 text-[11px] text-[#991B1B]">
                @for (f of br.failures; track f.playerId) {
                  <li>• <strong>{{ f.fullName }}</strong> ({{ f.playerCode }}): {{ f.reason }}</li>
                }
              </ul>
            }
          </div>
        }

        <!-- Adaptive Directory: Cards on Mobile/Tablet, Full Table on Desktop -->
        <section class="tos-card overflow-hidden">
          @if (viewport.isBelowLg()) {
            <!-- Mobile & Small Tablet Cards (< lg) -->
            <div class="divide-y divide-[#E2E8F0]">
            @if (players().length === 0) {
              <div class="px-4 py-10 text-center text-sm text-[#64748B]">
                No players found in directory yet. Add a player or import a CSV roster.
              </div>
            } @else {
              @for (p of players(); track p.id) {
                <div class="p-4 space-y-3 bg-white">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        class="mt-1 shrink-0"
                        [checked]="isPlayerSelected(p.id)"
                        (change)="toggleSelectPlayer(p.id, $any($event.target).checked)"
                        [attr.aria-label]="'Select ' + p.fullName"
                      />
                      <app-ma-player-avatar-group
                        [players]="[{ playerId: p.id, fullName: p.fullName, photoUrl: p.photoUrl ?? null }]"
                        [fallbackName]="p.fullName"
                        size="sm"
                        theme="light"
                      />
                      <div class="min-w-0">
                        <p class="font-bold text-sm text-[#0F172A] truncate">{{ p.fullName }}</p>
                        <p class="text-[11px] font-mono text-[#64748B]">{{ p.playerCode }} · {{ p.gender }}</p>
                      </div>
                    </div>
                    <app-tos-status-badge
                      [label]="p.verificationStatus"
                      [tone]="p.verificationStatus === 'VERIFIED' ? 'success' : (p.verificationStatus === 'REJECTED' ? 'danger' : 'warning')"
                    />
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-[#475569]">
                    <p class="truncate"><span class="font-semibold text-[#64748B]">Contact:</span> {{ p.email || '—' }} {{ p.phone ? '· ' + p.phone : '' }}</p>
                    <p class="truncate"><span class="font-semibold text-[#64748B]">Club:</span> {{ p.clubName || 'Independent' }}</p>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div class="text-xs">
                      @if (p.minor) {
                        <app-tos-status-badge
                          [label]="p.guardianConsentRecorded ? 'Minor · Consent OK' : 'Minor · Consent Missing'"
                          [tone]="p.guardianConsentRecorded ? 'success' : 'warning'"
                        />
                      } @else {
                        <span class="text-[#64748B]">Adult</span>
                      }
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      @if (p.verificationStatus !== 'VERIFIED') {
                        <button type="button" class="rounded-lg bg-emerald-600 text-white px-2.5 py-1.5 text-xs font-semibold cursor-pointer" (click)="verifySingle(p)">Verify</button>
                      }
                      @if (p.verificationStatus !== 'REJECTED') {
                        <button type="button" class="rounded-lg bg-amber-50 text-amber-800 border border-amber-300 px-2.5 py-1.5 text-xs font-semibold cursor-pointer" (click)="rejectSingle(p)">Reject</button>
                      }
                      <button type="button" class="tos-btn-secondary !min-h-[36px] px-2.5 text-xs cursor-pointer" (click)="openEditModal(p)">Edit</button>
                      <button type="button" class="rounded-lg bg-red-50 text-[#DC2626] border border-red-200 px-2.5 py-1.5 text-xs font-semibold cursor-pointer" (click)="deleteTarget.set(p)">Delete</button>
                      <a [routerLink]="['/app/players', p.id]" class="tos-btn-secondary !min-h-[36px] px-2.5 text-xs text-[#0755FF]">
                        View / Manage →
                      </a>
                    </div>
                  </div>
                </div>
              }
            }
          </div>
          } @else {
            <!-- Desktop Full Table (>= lg) -->
            <div class="overflow-x-auto">
              <table class="w-full text-sm text-left">
            <thead class="text-xs uppercase text-[#64748B] bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <tr>
                <th class="pl-4 pr-2 py-3 w-8">
                  <input
                    type="checkbox"
                    [checked]="allVisibleSelected()"
                    (change)="toggleSelectAll($any($event.target).checked)"
                    aria-label="Select all visible players in table"
                  />
                </th>
                <th class="px-4 py-3">Player</th>
                <th class="px-4 py-3">Email / Phone</th>
                <th class="px-4 py-3">Gender</th>
                <th class="px-4 py-3">Club</th>
                <th class="px-4 py-3">Minor / Consent</th>
                <th class="px-4 py-3">Verification</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#F1F5F9]">
              @if (players().length === 0) {
                <tr>
                  <td colspan="8" class="px-4 py-10 text-center text-sm text-[#64748B]">
                    No players found in directory yet. Add a player or import a CSV roster.
                  </td>
                </tr>
              } @else {
                @for (p of players(); track p.id) {
                  <tr class="hover:bg-[#F8FAFC]">
                    <td class="pl-4 pr-2 py-3">
                      <input
                        type="checkbox"
                        [checked]="isPlayerSelected(p.id)"
                        (change)="toggleSelectPlayer(p.id, $any($event.target).checked)"
                        [attr.aria-label]="'Select ' + p.fullName"
                      />
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-3">
                        <app-ma-player-avatar-group
                          [players]="[{ playerId: p.id, fullName: p.fullName, photoUrl: p.photoUrl ?? null }]"
                          [fallbackName]="p.fullName"
                          size="sm"
                          theme="light"
                        />
                        <div>
                          <p class="font-semibold text-[#0F172A]">{{ p.fullName }}</p>
                          <p class="text-[11px] font-mono text-[#64748B]">{{ p.playerCode }}</p>
                        </div>
                      </div>
                    </td>
                    <td class="px-4 py-3 text-xs text-[#475569]">
                      <p>{{ p.email || '—' }}</p>
                      <p class="text-[#94A3B8]">{{ p.phone || '' }}</p>
                    </td>
                    <td class="px-4 py-3 text-xs font-semibold">{{ p.gender }}</td>
                    <td class="px-4 py-3 text-xs text-[#475569]">{{ p.clubName || 'Independent' }}</td>
                    <td class="px-4 py-3 text-xs">
                      @if (p.minor) {
                        <app-tos-status-badge
                          [label]="p.guardianConsentRecorded ? 'Minor · Consent OK' : 'Minor · Consent Missing'"
                          [tone]="p.guardianConsentRecorded ? 'success' : 'warning'"
                        />
                      } @else {
                        <span class="text-[#64748B]">Adult</span>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <app-tos-status-badge
                        [label]="p.verificationStatus"
                        [tone]="p.verificationStatus === 'VERIFIED' ? 'success' : (p.verificationStatus === 'REJECTED' ? 'danger' : 'warning')"
                      />
                    </td>
                    <td class="px-4 py-3 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5 justify-end">
                        @if (p.verificationStatus !== 'VERIFIED') {
                          <button type="button" class="rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 text-[11px] font-semibold cursor-pointer" (click)="verifySingle(p)">
                            Verify
                          </button>
                        }
                        @if (p.verificationStatus !== 'REJECTED') {
                          <button type="button" class="rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 px-2 py-1 text-[11px] font-semibold cursor-pointer" (click)="rejectSingle(p)">
                            Reject
                          </button>
                        }
                        <button type="button" class="rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-2 py-1 text-[11px] font-semibold cursor-pointer" (click)="openEditModal(p)">
                          Edit
                        </button>
                        <button type="button" class="rounded border border-red-200 bg-red-50 hover:bg-red-100 text-[#DC2626] px-2 py-1 text-[11px] font-semibold cursor-pointer" (click)="deleteTarget.set(p)">
                          Delete
                        </button>
                        <a [routerLink]="['/app/players', p.id]" class="text-xs font-semibold text-[#0755FF] hover:underline ml-1">
                          View / Manage →
                        </a>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
          </div>
          }
        </section>
      </div>
    </app-admin-layout>

    <!-- Add Player Modal (Directory + Synced Public Tournament Registration) -->
    <app-tos-modal-shell
      [open]="addModalOpen()"
      title="Add Athlete (Synced Registration Form)"
      subtitle="Add to organization directory or enroll directly in a tournament with its exact dynamic form"
      (closed)="addModalOpen.set(false)"
    >
      <form [formGroup]="addForm" (ngSubmit)="submitPlayer()" class="space-y-3 text-xs">
        <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label for="p-enroll-tid" class="block font-semibold text-[#334155] mb-1">Enroll in Tournament (Optional)</label>
              <select
                id="p-enroll-tid"
                class="tos-input"
                [(ngModel)]="enrollTournamentId"
                [ngModelOptions]="{ standalone: true }"
                (ngModelChange)="onEnrollTournamentChanged($event)"
              >
                <option value="">-- Directory Only (No Tournament Yet) --</option>
                @for (t of tournaments(); track t.id) {
                  <option [value]="t.id">{{ t.name }}</option>
                }
              </select>
            </div>
            @if (enrollTournamentId) {
              <div>
                <label for="p-enroll-cid" class="block font-semibold text-[#334155] mb-1">Category *</label>
                <select
                  id="p-enroll-cid"
                  class="tos-input"
                  [(ngModel)]="enrollCategoryId"
                  [ngModelOptions]="{ standalone: true }"
                >
                  @for (c of enrollCategories(); track c.id) {
                    <option [value]="c.id">{{ c.name }} ({{ c.discipline }} · {{ c.matchFormat }})</option>
                  }
                </select>
              </div>
            }
          </div>
          @if (enrollRulesOverview(); as rov) {
            <div class="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1.5 text-[11px] text-[#1E40AF]">
              @if (rov.uniqueIdentityRule.enabled && rov.uniqueIdentityRule.attributeKeys.length > 0) {
                <span><strong>Unique ID:</strong> {{ rov.uniqueIdentityRule.attributeKeys.join(' + ') }} ({{ rov.uniqueIdentityRule.scope }}) · </span>
              }
              @if (rov.categoryLimitRule.enabled && rov.categoryLimitRule.maxCategoriesPerPlayer) {
                <span><strong>Limit:</strong> Max {{ rov.categoryLimitRule.maxCategoriesPerPlayer }} categories/player</span>
              } @else {
                <span>Standard duplicate policy active</span>
              }
            </div>
          }
        </div>

        <div>
          <label for="p-name" class="block font-semibold text-[#334155] mb-1">Full Name *</label>
          <input id="p-name" type="text" class="tos-input" formControlName="fullName" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="p-email" class="block font-semibold text-[#334155] mb-1">Email</label>
            <input id="p-email" type="email" class="tos-input" formControlName="email" />
          </div>
          <div>
            <label for="p-phone" class="block font-semibold text-[#334155] mb-1">Phone</label>
            <input id="p-phone" type="text" class="tos-input" formControlName="phone" />
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label for="p-gender" class="block font-semibold text-[#334155] mb-1">Gender *</label>
            <select id="p-gender" class="tos-input" formControlName="gender">
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label for="p-dob" class="block font-semibold text-[#334155] mb-1">Date of Birth</label>
            <input id="p-dob" type="date" class="tos-input" formControlName="dateOfBirth" />
          </div>
          <div>
            <label for="p-city" class="block font-semibold text-[#334155] mb-1">City</label>
            <input id="p-city" type="text" class="tos-input" formControlName="city" />
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="p-club" class="block font-semibold text-[#334155] mb-1">Club / Academy</label>
            <input id="p-club" type="text" class="tos-input" formControlName="clubName" />
          </div>
          <div>
            <label for="p-guardian" class="block font-semibold text-[#334155] mb-1">Guardian Name (if under 18)</label>
            <input id="p-guardian" type="text" class="tos-input" formControlName="guardianName" />
          </div>
        </div>
        @if (addForm.controls.guardianName.value.trim()) {
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="p-gphone" class="block font-semibold text-[#334155] mb-1">Guardian Mobile</label>
              <input id="p-gphone" type="tel" class="tos-input" formControlName="guardianPhone" />
            </div>
            <div>
              <label for="p-gemail" class="block font-semibold text-[#334155] mb-1">Guardian Email</label>
              <input id="p-gemail" type="email" class="tos-input" formControlName="guardianEmail" />
            </div>
          </div>
        }

        @if (enrollSelectedCategoryIsDoubles()) {
          <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-[#14243A]">
                {{ enrollSelectedCategoryIsMixed() ? 'Mixed Doubles Partner (1 Male + 1 Female)' : 'Doubles Partner Details' }}
              </span>
              <label class="inline-flex items-center gap-1.5 font-semibold text-[#0755FF] cursor-pointer">
                <input type="checkbox" [(ngModel)]="enrollPartnerWanted" [ngModelOptions]="{ standalone: true }" />
                <span>Need a partner (Open Pool)</span>
              </label>
            </div>
            @if (!enrollPartnerWanted) {
              <div>
                <label for="p-team-name" class="block font-semibold text-[#334155] mb-1">Team Name (Optional)</label>
                <input id="p-team-name" type="text" class="tos-input" [(ngModel)]="enrollTeamName" [ngModelOptions]="{ standalone: true }" />
              </div>
              <div>
                <label for="p-partner-id" class="block font-semibold text-[#334155] mb-1">Select Existing Partner (or enter new below)</label>
                <select id="p-partner-id" class="tos-input" [(ngModel)]="enrollPartnerPlayerId" [ngModelOptions]="{ standalone: true }">
                  <option value="">+ Create New Partner Below</option>
                  @for (p of players(); track p.id) {
                    <option [value]="p.id">{{ p.fullName }} ({{ p.gender }} · {{ p.playerCode }})</option>
                  }
                </select>
              </div>
              @if (!enrollPartnerPlayerId) {
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label for="p-pname" class="block font-semibold text-[#334155] mb-1">Partner Full Name *</label>
                    <input id="p-pname" type="text" class="tos-input" [(ngModel)]="enrollPartnerName" [ngModelOptions]="{ standalone: true }" />
                  </div>
                  <div>
                    <label for="p-pgender" class="block font-semibold text-[#334155] mb-1">Partner Gender *</label>
                    <select id="p-pgender" class="tos-input" [(ngModel)]="enrollPartnerGender" [ngModelOptions]="{ standalone: true }">
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div>
                    <label for="p-pemail" class="block font-semibold text-[#334155] mb-1">Partner Email</label>
                    <input id="p-pemail" type="email" class="tos-input" [(ngModel)]="enrollPartnerEmail" [ngModelOptions]="{ standalone: true }" />
                  </div>
                  <div>
                    <label for="p-pphone" class="block font-semibold text-[#334155] mb-1">Partner Phone</label>
                    <input id="p-pphone" type="tel" class="tos-input" [(ngModel)]="enrollPartnerPhone" [ngModelOptions]="{ standalone: true }" />
                  </div>
                  <div>
                    <label for="p-pdob" class="block font-semibold text-[#334155] mb-1">Partner Date of Birth</label>
                    <input id="p-pdob" type="date" class="tos-input" [(ngModel)]="enrollPartnerDob" [ngModelOptions]="{ standalone: true }" />
                  </div>
                  <div>
                    <label for="p-pclub" class="block font-semibold text-[#334155] mb-1">Partner Club / Academy</label>
                    <input id="p-pclub" type="text" class="tos-input" [(ngModel)]="enrollPartnerClubName" [ngModelOptions]="{ standalone: true }" />
                  </div>
                </div>
                @if (enrollTournamentId && enrollDynamicFields().length > 0) {
                  <div class="border-t border-slate-200 pt-2.5 space-y-2">
                    <p class="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">Partner Synchronized Fields</p>
                    <app-dynamic-form-fields-renderer
                      [fields]="enrollDynamicFields()"
                      [values]="enrollPartnerCustomValues"
                      (valuesChange)="enrollPartnerCustomValues = $event"
                      [uploadingFieldKey]="enrollPartnerUploadingKey()"
                      [gridLayout]="true"
                      (fileSelected)="uploadEnrollPartnerCustomFile($event)"
                      idPrefix="dir_psync_"
                    />
                  </div>
                }
              }
            }
          </div>
        }

        @if (enrollTournamentId && enrollDynamicFields().length > 0) {
          <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
            <p class="font-bold text-[#0755FF]">Synchronized Tournament Registration Fields</p>
            <app-dynamic-form-fields-renderer
              [fields]="enrollDynamicFields()"
              [values]="enrollCustomValues"
              (valuesChange)="enrollCustomValues = $event"
              [uploadingFieldKey]="enrollUploadingKey()"
              (fileSelected)="uploadEnrollCustomFile($event)"
              idPrefix="dir_sync_"
            />
          </div>
        }

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary" (click)="addModalOpen.set(false)">Cancel</button>
          <button type="submit" class="tos-btn-primary" [disabled]="addForm.invalid || enrollBusy()">
            {{ enrollBusy() ? 'Saving…' : (enrollTournamentId ? 'Add Athlete & Register' : 'Add Player') }}
          </button>
        </div>
      </form>
    </app-tos-modal-shell>

    <!-- Add Doubles / Mixed Doubles Team Modal -->
    <app-tos-modal-shell
      [open]="doublesModalOpen()"
      title="Register Doubles / Mixed Doubles Team"
      subtitle="Enroll a 2-player pair into a tournament Doubles or Mixed Doubles category directly"
      (closed)="doublesModalOpen.set(false)"
    >
      <div class="space-y-3 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="dbl-tid" class="block font-semibold text-[#334155] mb-1">Tournament *</label>
            <select id="dbl-tid" class="tos-input" [(ngModel)]="dblTournamentId" (ngModelChange)="onDblTournamentChanged($event)">
              @for (t of tournaments(); track t.id) {
                <option [value]="t.id">{{ t.name }}</option>
              }
            </select>
          </div>
          <div>
            <label for="dbl-cid" class="block font-semibold text-[#334155] mb-1">Doubles Category *</label>
            <select id="dbl-cid" class="tos-input" [(ngModel)]="dblCategoryId">
              @for (c of dblCategories(); track c.id) {
                <option [value]="c.id">{{ c.name }} ({{ c.discipline }})</option>
              }
            </select>
          </div>
        </div>
        @if (dblCategories().length === 0) {
          <p class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
            Selected tournament has no active Doubles or Mixed Doubles categories yet.
          </p>
        }
        <div>
          <label for="dbl-tname" class="block font-semibold text-[#334155] mb-1">Team Name (Optional)</label>
          <input id="dbl-tname" type="text" class="tos-input" [(ngModel)]="dblTeamName" placeholder="e.g. Indore Strikers" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="dbl-p1" class="block font-semibold text-[#334155] mb-1">Player 1 *</label>
            <select id="dbl-p1" class="tos-input" [(ngModel)]="dblPlayer1Id">
              <option value="">-- Select Player 1 --</option>
              @for (p of players(); track p.id) {
                <option [value]="p.id">{{ p.fullName }} ({{ p.gender }})</option>
              }
            </select>
          </div>
          <div>
            <label for="dbl-p2" class="block font-semibold text-[#334155] mb-1">Player 2 (Partner) *</label>
            <select id="dbl-p2" class="tos-input" [(ngModel)]="dblPlayer2Id">
              <option value="">-- Select Player 2 --</option>
              @for (p of players(); track p.id) {
                <option [value]="p.id">{{ p.fullName }} ({{ p.gender }})</option>
              }
            </select>
          </div>
        </div>
        @if (dblValidationWarning(); as warn) {
          <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-semibold text-[#DC2626]">
            {{ warn }}
          </div>
        }
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary cursor-pointer" (click)="doublesModalOpen.set(false)">Cancel</button>
          <button
            type="button"
            class="tos-btn-primary cursor-pointer"
            [disabled]="!dblCategoryId || !dblPlayer1Id || !dblPlayer2Id || !!dblValidationWarning()"
            (click)="submitDoublesTeam()"
          >
            Register Doubles Team
          </button>
        </div>
      </div>
    </app-tos-modal-shell>

    <!-- Edit Player Modal -->
    <app-tos-modal-shell
      [open]="editModalOpen()"
      title="Edit Athlete Profile"
      subtitle="Update athlete details, gender, birth date, or verification state"
      (closed)="editModalOpen.set(false)"
    >
      <form [formGroup]="editForm" (ngSubmit)="saveEditedPlayer()" class="space-y-3 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="ep-name" class="block font-semibold text-[#334155] mb-1">Full Name *</label>
            <input id="ep-name" type="text" class="tos-input" formControlName="fullName" />
          </div>
          <div>
            <label for="ep-gender" class="block font-semibold text-[#334155] mb-1">Gender *</label>
            <select id="ep-gender" class="tos-input" formControlName="gender">
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label for="ep-email" class="block font-semibold text-[#334155] mb-1">Email</label>
            <input id="ep-email" type="email" class="tos-input" formControlName="email" />
          </div>
          <div>
            <label for="ep-phone" class="block font-semibold text-[#334155] mb-1">Phone</label>
            <input id="ep-phone" type="text" class="tos-input" formControlName="phone" />
          </div>
          <div>
            <label for="ep-dob" class="block font-semibold text-[#334155] mb-1">Date of Birth</label>
            <input id="ep-dob" type="date" class="tos-input" formControlName="dateOfBirth" />
          </div>
          <div>
            <label for="ep-city" class="block font-semibold text-[#334155] mb-1">City</label>
            <input id="ep-city" type="text" class="tos-input" formControlName="city" />
          </div>
          <div>
            <label for="ep-club" class="block font-semibold text-[#334155] mb-1">Club / Academy</label>
            <input id="ep-club" type="text" class="tos-input" formControlName="clubName" />
          </div>
          <div>
            <label for="ep-hand" class="block font-semibold text-[#334155] mb-1">Playing Hand</label>
            <select id="ep-hand" class="tos-input" formControlName="playingHand">
              <option value="RIGHT">Right-Handed</option>
              <option value="LEFT">Left-Handed</option>
            </select>
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary cursor-pointer" (click)="editModalOpen.set(false)">Cancel</button>
          <button type="submit" class="tos-btn-primary cursor-pointer" [disabled]="editForm.invalid || editBusy()">
            {{ editBusy() ? 'Saving…' : 'Save Changes' }}
          </button>
        </div>
      </form>
    </app-tos-modal-shell>

    <!-- Bulk Rejection Confirmation Modal -->
    <app-tos-modal-shell
      [open]="bulkRejectModalOpen()"
      title="Confirm Bulk Athlete Rejection"
      subtitle="Only eligible PENDING records will be marked REJECTED; verified or already-rejected records are skipped."
      (closed)="bulkRejectModalOpen.set(false)"
    >
      <div class="space-y-3 text-xs">
        <p class="text-[#334155]">
          You are about to reject
          <strong>{{ bulkRejectScope() === 'ALL_PENDING' ? 'all PENDING athletes' : selectedPlayerIds().length + ' selected athlete(s)' }}</strong>.
        </p>
        <div>
          <label for="bulk-rej-reason" class="block font-semibold text-[#334155] mb-1">Rejection Reason (Optional)</label>
          <input id="bulk-rej-reason" type="text" class="tos-input" [(ngModel)]="bulkRejectReason" placeholder="e.g. Missing ID proof or consent" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tos-btn-secondary cursor-pointer" (click)="bulkRejectModalOpen.set(false)">Cancel</button>
          <button type="button" class="rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] px-4 py-2 font-semibold text-white cursor-pointer" (click)="confirmBulkReject()">
            Confirm Reject
          </button>
        </div>
      </div>
    </app-tos-modal-shell>

    <!-- Delete Player Confirmation Modal -->
    <app-tos-modal-shell
      [open]="deleteTarget() !== null"
      title="Delete Athlete Record"
      subtitle="Removes the athlete from the directory (blocked if active tournament registrations or scheduled matches exist)."
      (closed)="deleteTarget.set(null)"
    >
      @if (deleteTarget(); as dt) {
        <div class="space-y-3 text-xs">
          <p class="text-[#334155]">
            Are you sure you want to delete <strong>{{ dt.fullName }}</strong> ({{ dt.playerCode }})?
          </p>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="tos-btn-secondary cursor-pointer" (click)="deleteTarget.set(null)">Cancel</button>
            <button type="button" class="rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] px-4 py-2 font-semibold text-white cursor-pointer" (click)="confirmDeletePlayer(dt)">
              Delete Athlete
            </button>
          </div>
        </div>
      }
    </app-tos-modal-shell>

    <!-- Intelligent CSV Roster & Tournament Import Modal -->
    @if (auth.activeOrganization()?.id; as oid) {
      <app-ma-csv-import-modal
        [open]="importOpen()"
        [orgId]="oid"
        initialScope="DIRECTORY"
        (closed)="importOpen.set(false)"
        (imported)="loadPlayers()"
      />
    }
  `,
})
export class PlayersDirectoryPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly viewport = inject(ViewportService);
  private readonly api = inject(PlayerRegistrationService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(TosToastService);

  protected readonly players = signal<PlayerDto[]>([]);
  protected readonly tournaments = signal<TournamentSummaryDto[]>([]);
  protected readonly dblCategories = signal<CategoryDto[]>([]);
  protected readonly enrollCategories = signal<CategoryDto[]>([]);
  protected readonly enrollFormFields = signal<DynamicFormFieldDto[]>([]);
  protected readonly enrollRulesOverview = signal<TournamentRulesOverviewDto | null>(null);
  protected readonly enrollUploadingKey = signal<string | null>(null);
  protected readonly enrollPartnerUploadingKey = signal<string | null>(null);
  protected readonly enrollBusy = signal(false);
  protected readonly statusFilter = signal('ALL');
  protected readonly addModalOpen = signal(false);
  protected readonly doublesModalOpen = signal(false);
  protected readonly importOpen = signal(false);
  protected readonly selectedPlayerIds = signal<string[]>([]);
  protected readonly bulkBusy = signal(false);
  protected readonly bulkResult = signal<BulkPlayerActionResultDto | null>(null);
  protected readonly bulkRejectModalOpen = signal(false);
  protected readonly bulkRejectScope = signal<'SELECTED' | 'ALL_PENDING'>('SELECTED');
  protected bulkRejectReason = '';
  protected readonly editModalOpen = signal(false);
  protected readonly editBusy = signal(false);
  protected readonly editingPlayerId = signal<string | null>(null);
  protected readonly deleteTarget = signal<PlayerDto | null>(null);
  protected searchText = '';

  protected readonly allVisibleSelected = computed(() => {
    const list = this.players();
    return list.length > 0 && list.every((p) => this.selectedPlayerIds().includes(p.id));
  });

  protected enrollTournamentId = '';
  protected enrollCategoryId = '';
  protected enrollPartnerWanted = false;
  protected enrollTeamName = '';
  protected enrollPartnerPlayerId = '';
  protected enrollPartnerName = '';
  protected enrollPartnerEmail = '';
  protected enrollPartnerPhone = '';
  protected enrollPartnerDob = '';
  protected enrollPartnerClubName = '';
  protected enrollPartnerGender = 'FEMALE';
  protected enrollCustomValues: Record<string, CustomValueInput> = {};
  protected enrollPartnerCustomValues: Record<string, CustomValueInput> = {};

  protected dblTournamentId = '';
  protected dblCategoryId = '';
  protected dblTeamName = '';
  protected dblPlayer1Id = '';
  protected dblPlayer2Id = '';

  protected readonly verifiedCount = computed(() => this.players().filter((p) => p.verificationStatus === 'VERIFIED').length);
  protected readonly pendingCount = computed(() => this.players().filter((p) => p.verificationStatus === 'PENDING').length);
  protected readonly minorCount = computed(() => this.players().filter((p) => p.minor).length);

  protected readonly addForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(140)]],
    email: ['', Validators.email],
    phone: [''],
    gender: ['MALE', Validators.required],
    dateOfBirth: [''],
    city: [''],
    clubName: [''],
    guardianName: [''],
    guardianPhone: [''],
    guardianEmail: [''],
  });

  protected readonly editForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(140)]],
    email: ['', Validators.email],
    phone: [''],
    gender: ['MALE', Validators.required],
    dateOfBirth: [''],
    city: [''],
    clubName: [''],
    playingHand: ['RIGHT'],
    baiId: [''],
  });

  ngOnInit(): void {
    this.loadPlayers();
  }

  protected setStatus(st: string): void {
    this.statusFilter.set(st);
    this.selectedPlayerIds.set([]);
    this.loadPlayers();
  }

  protected loadPlayers(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.listPlayers(orgId, this.searchText, this.statusFilter()).subscribe((list) => {
      this.players.set(list);
      const visible = new Set(list.map((p) => p.id));
      this.selectedPlayerIds.update((ids) => ids.filter((id) => visible.has(id)));
    });
  }

  protected isPlayerSelected(playerId: string): boolean {
    return this.selectedPlayerIds().includes(playerId);
  }

  protected toggleSelectPlayer(playerId: string, checked: boolean): void {
    this.selectedPlayerIds.update((list) =>
      checked ? (list.includes(playerId) ? list : [...list, playerId]) : list.filter((id) => id !== playerId),
    );
  }

  protected toggleSelectAll(checked: boolean): void {
    this.selectedPlayerIds.set(checked ? this.players().map((p) => p.id) : []);
  }

  protected runBulkAction(action: 'VERIFY' | 'REJECT', scope: 'SELECTED' | 'ALL_PENDING', reason?: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.bulkBusy.set(true);
    this.api
      .bulkPlayerAction(orgId, {
        action,
        scope,
        playerIds: scope === 'SELECTED' ? this.selectedPlayerIds() : undefined,
        reason,
      })
      .subscribe({
        next: (res) => {
          this.bulkBusy.set(false);
          this.bulkResult.set(res);
          this.selectedPlayerIds.set([]);
          this.toast.show({ title: res.summary, tone: res.succeeded > 0 ? 'success' : 'warning' });
          this.loadPlayers();
        },
        error: (err) => {
          this.bulkBusy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Bulk player action failed.', tone: 'error' });
        },
      });
  }

  protected openBulkRejectConfirm(scope: 'SELECTED' | 'ALL_PENDING'): void {
    this.bulkRejectScope.set(scope);
    this.bulkRejectReason = '';
    this.bulkRejectModalOpen.set(true);
  }

  protected confirmBulkReject(): void {
    this.bulkRejectModalOpen.set(false);
    this.runBulkAction('REJECT', this.bulkRejectScope(), this.bulkRejectReason.trim() || undefined);
  }

  protected verifySingle(p: PlayerDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.verifyPlayer(orgId, p.id).subscribe({
      next: () => {
        this.toast.show({ title: `${p.fullName} verified.`, tone: 'success' });
        this.loadPlayers();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Verification failed.', tone: 'error' }),
    });
  }

  protected rejectSingle(p: PlayerDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.rejectPlayer(orgId, p.id).subscribe({
      next: () => {
        this.toast.show({ title: `${p.fullName} marked rejected.`, tone: 'warning' });
        this.loadPlayers();
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Rejection failed.', tone: 'error' }),
    });
  }

  protected openEditModal(p: PlayerDto): void {
    this.editingPlayerId.set(p.id);
    this.editForm.patchValue({
      fullName: p.fullName,
      email: p.email ?? '',
      phone: p.phone ?? '',
      gender: p.gender || 'MALE',
      dateOfBirth: p.dateOfBirth ?? '',
      city: p.city ?? '',
      clubName: p.clubName ?? '',
      playingHand: p.playingHand || 'RIGHT',
      baiId: p.baiId ?? '',
    });
    this.editModalOpen.set(true);
  }

  protected saveEditedPlayer(): void {
    const orgId = this.auth.activeOrganization()?.id;
    const pid = this.editingPlayerId();
    if (!orgId || !pid || this.editForm.invalid) return;
    this.editBusy.set(true);
    const v = this.editForm.getRawValue();
    this.api.updatePlayer(orgId, pid, { ...v, dateOfBirth: v.dateOfBirth || null }).subscribe({
      next: () => {
        this.editBusy.set(false);
        this.editModalOpen.set(false);
        this.toast.show({ title: 'Athlete record updated.', tone: 'success' });
        this.loadPlayers();
      },
      error: (err) => {
        this.editBusy.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'Unable to update athlete.', tone: 'error' });
      },
    });
  }

  protected confirmDeletePlayer(p: PlayerDto): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.api.deletePlayer(orgId, p.id).subscribe({
      next: () => {
        this.deleteTarget.set(null);
        this.toast.show({ title: `${p.fullName} deleted from directory.`, tone: 'success' });
        this.loadPlayers();
      },
      error: (err) => {
        this.deleteTarget.set(null);
        this.toast.show({ title: err?.error?.detail ?? 'Cannot delete athlete.', tone: 'error' });
      },
    });
  }

  protected openDoublesModal(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.doublesModalOpen.set(true);
    this.tourneyApi.listTournaments(orgId).subscribe((list) => {
      this.tournaments.set(list);
      if (list.length > 0 && !this.dblTournamentId) {
        this.dblTournamentId = list[0].id;
        this.onDblTournamentChanged(list[0].id);
      }
    });
  }

  protected onDblTournamentChanged(tid: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || !tid) return;
    this.tourneyApi.getTournament(orgId, tid).subscribe((detail) => {
      const dbls = (detail.categories ?? []).filter((c) => c.matchFormat === 'DOUBLES');
      this.dblCategories.set(dbls);
      this.dblCategoryId = dbls[0]?.id ?? '';
    });
  }

  protected dblValidationWarning(): string | null {
    if (!this.dblPlayer1Id || !this.dblPlayer2Id) return null;
    if (this.dblPlayer1Id === this.dblPlayer2Id) return 'Player 1 and Player 2 must be two distinct players.';
    const cat = this.dblCategories().find((c) => c.id === this.dblCategoryId);
    const p1 = this.players().find((p) => p.id === this.dblPlayer1Id);
    const p2 = this.players().find((p) => p.id === this.dblPlayer2Id);
    if (!cat || !p1 || !p2) return null;
    const isMixed = cat.discipline === 'XD' || cat.discipline === 'WRXD' || cat.gender === 'MIXED' || cat.name.toLowerCase().includes('mixed');
    if (isMixed) {
      const ok = (p1.gender === 'MALE' && p2.gender === 'FEMALE') || (p1.gender === 'FEMALE' && p2.gender === 'MALE');
      if (!ok) return `Mixed Doubles requires 1 Male and 1 Female player (selected: ${p1.gender} + ${p2.gender}).`;
    } else if (cat.gender === 'MALE' && (p1.gender !== 'MALE' || p2.gender !== 'MALE')) {
      return `${cat.name} requires two Male players.`;
    } else if (cat.gender === 'FEMALE' && (p1.gender !== 'FEMALE' || p2.gender !== 'FEMALE')) {
      return `${cat.name} requires two Female players.`;
    }
    return null;
  }

  protected submitDoublesTeam(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || !this.dblTournamentId || !this.dblCategoryId || this.dblValidationWarning()) return;
    this.api
      .createRegistration(orgId, this.dblTournamentId, {
        categoryId: this.dblCategoryId,
        playerId: this.dblPlayer1Id,
        partnerPlayerId: this.dblPlayer2Id,
        teamName: this.dblTeamName.trim() || null,
        autoConfirmPartner: true,
      })
      .subscribe({
        next: (reg) => {
          this.doublesModalOpen.set(false);
          this.dblTeamName = '';
          this.toast.show({ title: `Doubles team registered (${reg.displayParticipant}).`, tone: 'success' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to register doubles team.', tone: 'error' }),
      });
  }

  protected openAddPlayerModal(): void {
    const orgId = this.auth.activeOrganization()?.id;
    this.addModalOpen.set(true);
    if (orgId && this.tournaments().length === 0) {
      this.tourneyApi.listTournaments(orgId).subscribe((list) => this.tournaments.set(list));
    }
  }

  protected onEnrollTournamentChanged(tid: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    this.enrollCategories.set([]);
    this.enrollFormFields.set([]);
    this.enrollRulesOverview.set(null);
    this.enrollCategoryId = '';
    this.enrollCustomValues = {};
    this.enrollPartnerCustomValues = {};
    if (!orgId || !tid) return;
    this.tourneyApi.getTournament(orgId, tid).subscribe((detail) => {
      const activeCats = (detail.categories ?? []).filter((c) => c.status !== 'ARCHIVED');
      this.enrollCategories.set(activeCats);
      this.enrollCategoryId = activeCats[0]?.id ?? '';
    });
    this.api.listFormFields(orgId, tid, '', true).subscribe((f) => this.enrollFormFields.set(f));
    this.api.getTournamentRulesOverview(orgId, tid).subscribe({ next: (r) => this.enrollRulesOverview.set(r), error: () => {} });
  }

  protected enrollDynamicFields(): DynamicFormFieldDto[] {
    const cid = this.enrollCategoryId;
    const byKey = new Map<string, DynamicFormFieldDto>();
    for (const f of this.enrollFormFields()) {
      if (!f.categoryId) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    for (const f of this.enrollFormFields()) {
      if (cid && f.categoryId === cid) byKey.set(f.fieldKey.toLowerCase(), f);
    }
    return [...byKey.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  protected enrollSelectedCategoryIsDoubles(): boolean {
    return this.enrollCategories().find((c) => c.id === this.enrollCategoryId)?.matchFormat === 'DOUBLES';
  }

  protected enrollSelectedCategoryIsMixed(): boolean {
    const cat = this.enrollCategories().find((c) => c.id === this.enrollCategoryId);
    return !!cat && (cat.discipline === 'XD' || cat.discipline === 'WRXD' || cat.gender === 'MIXED' || cat.name.toLowerCase().includes('mixed'));
  }

  protected uploadEnrollCustomFile(sel: DynamicFileSelection): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || !this.enrollTournamentId) return;
    this.enrollUploadingKey.set(sel.fieldKey);
    this.api.uploadRegistrationFile(orgId, this.enrollTournamentId, sel.file, sel.maxFileMb).subscribe({
      next: (up) => {
        this.enrollCustomValues = {
          ...this.enrollCustomValues,
          [sel.fieldKey]: { fieldKey: sel.fieldKey, valueText: up.filename, fileAssetId: up.assetId },
        };
        this.enrollUploadingKey.set(null);
      },
      error: (err) => {
        this.enrollUploadingKey.set(null);
        this.toast.show({ title: err?.error?.detail ?? 'File upload failed.', tone: 'error' });
      },
    });
  }

  protected uploadEnrollPartnerCustomFile(sel: DynamicFileSelection): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || !this.enrollTournamentId) return;
    this.enrollPartnerUploadingKey.set(sel.fieldKey);
    this.api.uploadRegistrationFile(orgId, this.enrollTournamentId, sel.file, sel.maxFileMb).subscribe({
      next: (up) => {
        this.enrollPartnerCustomValues = {
          ...this.enrollPartnerCustomValues,
          [sel.fieldKey]: { fieldKey: sel.fieldKey, valueText: up.filename, fileAssetId: up.assetId },
        };
        this.enrollPartnerUploadingKey.set(null);
      },
      error: (err) => {
        this.enrollPartnerUploadingKey.set(null);
        this.toast.show({ title: err?.error?.detail ?? 'Partner file upload failed.', tone: 'error' });
      },
    });
  }

  protected submitPlayer(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || this.addForm.invalid) return;
    const v = this.addForm.getRawValue();
    if (this.enrollTournamentId) {
      if (!this.enrollCategoryId) {
        this.toast.show({ title: 'Select a category to register in this tournament.', tone: 'warning' });
        return;
      }
      this.enrollBusy.set(true);
      this.api
        .createManualWithPlayer(orgId, this.enrollTournamentId, {
          categoryId: this.enrollCategoryId,
          fullName: v.fullName,
          email: v.email || null,
          phone: v.phone || null,
          gender: v.gender,
          dateOfBirth: v.dateOfBirth || null,
          city: v.city || null,
          clubName: v.clubName || null,
          guardianName: v.guardianName || null,
          guardianPhone: v.guardianPhone || null,
          guardianEmail: v.guardianEmail || null,
          existingPartnerPlayerId: this.enrollPartnerWanted ? null : (this.enrollPartnerPlayerId || null),
          partnerFullName: !this.enrollPartnerWanted && !this.enrollPartnerPlayerId ? (this.enrollPartnerName || null) : null,
          partnerEmail: !this.enrollPartnerWanted && !this.enrollPartnerPlayerId ? (this.enrollPartnerEmail || null) : null,
          partnerPhone: !this.enrollPartnerWanted && !this.enrollPartnerPlayerId ? (this.enrollPartnerPhone || null) : null,
          partnerDateOfBirth: !this.enrollPartnerWanted && !this.enrollPartnerPlayerId ? (this.enrollPartnerDob || null) : null,
          partnerClubName: !this.enrollPartnerWanted && !this.enrollPartnerPlayerId ? (this.enrollPartnerClubName || null) : null,
          partnerGender: !this.enrollPartnerWanted && !this.enrollPartnerPlayerId ? this.enrollPartnerGender : null,
          teamName: this.enrollTeamName.trim() || null,
          partnerWanted: this.enrollPartnerWanted,
          customValues: Object.values(this.enrollCustomValues),
          partnerCustomValues: !this.enrollPartnerWanted && !this.enrollPartnerPlayerId ? Object.values(this.enrollPartnerCustomValues) : [],
        })
        .subscribe({
          next: (reg) => {
            this.enrollBusy.set(false);
            this.addModalOpen.set(false);
            this.addForm.reset({ gender: 'MALE' });
            this.enrollCustomValues = {};
            this.enrollPartnerCustomValues = {};
            this.enrollPartnerName = '';
            this.enrollPartnerEmail = '';
            this.enrollPartnerPhone = '';
            this.enrollPartnerDob = '';
            this.enrollPartnerClubName = '';
            this.toast.show({ title: `Player added & enrolled (${reg.registrationCode}).`, tone: 'success' });
            this.loadPlayers();
          },
          error: (err) => {
            this.enrollBusy.set(false);
            this.toast.show({ title: err?.error?.detail ?? 'Registration blocked.', tone: 'error' });
          },
        });
      return;
    }
    this.api
      .createPlayer(orgId, {
        ...v,
        dateOfBirth: v.dateOfBirth || null,
      })
      .subscribe({
        next: () => {
          this.addModalOpen.set(false);
          this.addForm.reset({ gender: 'MALE' });
          this.toast.show({ title: 'Player added to directory.', tone: 'success' });
          this.loadPlayers();
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to add player.', tone: 'error' }),
      });
  }
}
