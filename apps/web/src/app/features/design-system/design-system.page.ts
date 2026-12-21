import { Component, inject, signal } from '@angular/core';
import type { EChartsCoreOption } from 'echarts';
import { TranslationService } from '../../core/i18n/translation.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { BracketRound, TosBracketPrimitiveComponent } from '../../shared/ui/tos-bracket-primitive.component';
import { TosChartWrapperComponent } from '../../shared/ui/tos-chart-wrapper.component';
import { TableColumn, TosDataTableComponent } from '../../shared/ui/tos-data-table.component';
import { TosFileUploadComponent } from '../../shared/ui/tos-file-upload.component';
import { FilterDropdownConfig, TosFilterBarComponent } from '../../shared/ui/tos-filter-bar.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosKpiCardComponent } from '../../shared/ui/tos-kpi-card.component';
import { TosModalShellComponent } from '../../shared/ui/tos-modal.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { StepItem, TosStepperComponent } from '../../shared/ui/tos-stepper.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

interface SampleRow extends Record<string, unknown> {
  id: string;
  category: string;
  format: string;
  entries: number;
  status: string;
}

@Component({
  selector: 'app-design-system-page',
  standalone: true,
  imports: [
    AdminLayoutComponent,
    TosKpiCardComponent,
    TosStatusBadgeComponent,
    TosFilterBarComponent,
    TosDataTableComponent,
    TosStepperComponent,
    TosFormFieldComponent,
    TosFileUploadComponent,
    TosModalShellComponent,
    TosStatePanelComponent,
    TosChartWrapperComponent,
    TosBracketPrimitiveComponent,
  ],
  template: `
    <app-admin-layout
      headerTitle="Design System Showcase"
      orgName="TournamentOS UI Kit · v1"
      userName="Design QA"
      userRole="Phase 02 Verification"
      userInitials="DS"
    >
      <div class="space-y-6 max-w-7xl mx-auto">
        <!-- Header & Actions -->
        <section class="tos-card p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-[#0755FF]">Phase 02 · Design Tokens & Components</p>
            <h1 class="text-2xl font-bold text-[#06182F] mt-1">TournamentOS Design System</h1>
            <p class="text-sm text-[#64748B] mt-1">
              Inter typography, Tailwind CSS tokens, Angular CDK accessible modals, ECharts & SVG bracket primitives.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              class="tos-btn-secondary"
              (click)="toggleLocale()"
            >
              Locale: {{ i18n.locale() }}
            </button>
            <button type="button" class="tos-btn-secondary" (click)="triggerToast()">
              Trigger Toast
            </button>
            <button type="button" class="tos-btn-primary" (click)="modalOpen.set(true)">
              Open CDK Dialog
            </button>
          </div>
        </section>

        <!-- Color Tokens & Status Badges -->
        <section class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div class="tos-card p-5 space-y-4">
            <h2 class="text-base font-bold text-[#0F172A]">Brand & Semantic Tokens</h2>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              @for (swatch of swatches; track swatch.hex) {
                <div class="rounded-lg border border-[#E2E8F0] overflow-hidden">
                  <div class="h-10" [style.background-color]="swatch.hex"></div>
                  <div class="p-2 bg-white">
                    <p class="font-semibold text-[#0F172A]">{{ swatch.name }}</p>
                    <p class="text-[#64748B] font-mono">{{ swatch.hex }}</p>
                  </div>
                </div>
              }
            </div>
          </div>

          <div class="tos-card p-5 space-y-4">
            <h2 class="text-base font-bold text-[#0F172A]">Status Badges & Buttons</h2>
            <div class="flex flex-wrap gap-2">
              <app-tos-status-badge label="Confirmed" tone="success" [dot]="true" />
              <app-tos-status-badge label="Pending Review" tone="warning" [dot]="true" />
              <app-tos-status-badge label="Failed" tone="danger" [dot]="true" />
              <app-tos-status-badge label="Scheduled" tone="info" [dot]="true" />
              <app-tos-status-badge label="Draft" tone="neutral" />
              <app-tos-status-badge label="LIVE" tone="live" />
            </div>
            <div class="flex flex-wrap gap-3 pt-2">
              <button type="button" class="tos-btn-primary">Primary Action</button>
              <button type="button" class="tos-btn-secondary">Secondary Action</button>
              <button type="button" class="tos-btn-primary" disabled>Disabled</button>
            </div>
          </div>
        </section>

        <!-- KPI Strip -->
        <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <app-tos-kpi-card label="Active Tournaments" [value]="3" badge="+1" tone="blue">
            <span kpiIcon>🏆</span>
          </app-tos-kpi-card>
          <app-tos-kpi-card label="Total Registrations" [value]="428" badge="+28%" tone="green">
            <span kpiIcon>👥</span>
          </app-tos-kpi-card>
          <app-tos-kpi-card label="Configured Categories" [value]="12" hint="Singles & Doubles" tone="purple">
            <span kpiIcon>🏸</span>
          </app-tos-kpi-card>
          <app-tos-kpi-card label="Pending Review" [value]="8" tone="amber">
            <span kpiIcon>⏳</span>
          </app-tos-kpi-card>
        </section>

        <!-- Stepper & Forms -->
        <section class="tos-card p-5 space-y-4">
          <h2 class="text-base font-bold text-[#0F172A]">Wizard Stepper & Form Primitives</h2>
          <app-tos-stepper
            [steps]="steps"
            [currentIndex]="stepIndex()"
            [allowStepClick]="true"
            (stepChange)="stepIndex.set($event)"
          />
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <app-tos-form-field label="Tournament Name" forId="ds-tname" [required]="true" hint="Displayed on public portal">
              <input id="ds-tname" type="text" class="tos-input" placeholder="Enter tournament title" />
            </app-tos-form-field>
            <app-tos-file-upload label="Upload Tournament Banner" hint="PNG or JPG up to 5 MB" />
          </div>
        </section>

        <!-- DataTable & State Toggles -->
        <section class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-base font-bold text-[#0F172A]">DataTable & State Handling</h2>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="tos-btn-secondary !min-h-[32px] text-xs" (click)="tableMode.set('data')">Data</button>
              <button type="button" class="tos-btn-secondary !min-h-[32px] text-xs" (click)="tableMode.set('loading')">Loading</button>
              <button type="button" class="tos-btn-secondary !min-h-[32px] text-xs" (click)="tableMode.set('empty')">Empty</button>
              <button type="button" class="tos-btn-secondary !min-h-[32px] text-xs" (click)="tableMode.set('error')">Error</button>
            </div>
          </div>

          <app-tos-filter-bar
            [search]="searchTerm()"
            searchPlaceholder="Filter categories..."
            [filters]="filterConfigs"
            (searchChange)="searchTerm.set($event)"
            (resetAll)="searchTerm.set('')"
          />

          <app-tos-data-table
            [columns]="columns"
            [rows]="tableMode() === 'empty' ? [] : sampleRows"
            [loading]="tableMode() === 'loading'"
            [error]="tableMode() === 'error' ? 'Sample network error occurred.' : null"
            [totalItems]="sampleRows.length"
            (retry)="tableMode.set('data')"
          />
        </section>

        <!-- Chart & Bracket Primitives -->
        <section class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div class="tos-card p-5 space-y-3">
            <h2 class="text-base font-bold text-[#0F172A]">ECharts Wrapper</h2>
            <app-tos-chart-wrapper [option]="chartOption" [height]="220" />
          </div>
          <div class="space-y-3">
            <h2 class="text-base font-bold text-[#0F172A]">SVG Bracket Primitive</h2>
            <app-tos-bracket-primitive [rounds]="sampleBracket" />
          </div>
        </section>

        <app-tos-state-panel
          kind="success"
          title="Design System Ready"
          description="All tokens, shells, and interactive components are configured for Phase 03 onward."
        />
      </div>

      <app-tos-modal-shell
        [open]="modalOpen()"
        title="Confirm Action"
        subtitle="Accessible Angular CDK focus-trapped dialog"
        (closed)="modalOpen.set(false)"
      >
        <p class="text-sm text-[#64748B]">
          Press Escape or click Close to dismiss this modal dialog.
        </p>
        <div modalActions class="flex gap-2">
          <button type="button" class="tos-btn-secondary" (click)="modalOpen.set(false)">Cancel</button>
          <button type="button" class="tos-btn-primary" (click)="modalOpen.set(false)">Confirm</button>
        </div>
      </app-tos-modal-shell>
    </app-admin-layout>
  `,
})
export class DesignSystemPage {
  protected readonly i18n = inject(TranslationService);
  private readonly toast = inject(TosToastService);

  protected readonly modalOpen = signal(false);
  protected readonly stepIndex = signal(1);
  protected readonly searchTerm = signal('');
  protected readonly tableMode = signal<'data' | 'loading' | 'empty' | 'error'>('data');

  protected readonly swatches = [
    { name: 'Navy', hex: '#06182F' },
    { name: 'Blue', hex: '#0755FF' },
    { name: 'Indigo', hex: '#4F20F5' },
    { name: 'Cyan', hex: '#00DCE5' },
    { name: 'Success', hex: '#16A34A' },
    { name: 'Warning', hex: '#D97706' },
    { name: 'Error', hex: '#DC2626' },
    { name: 'Canvas', hex: '#F5F7FC' },
  ];

  protected readonly steps: StepItem[] = [
    { id: '1', label: 'Basic Info', completed: true },
    { id: '2', label: 'Dates & Venue' },
    { id: '3', label: 'Categories' },
    { id: '4', label: 'Rules & Format' },
  ];

  protected readonly filterConfigs: FilterDropdownConfig[] = [
    {
      key: 'format',
      label: 'Format',
      value: 'ALL',
      options: [
        { label: 'All Formats', value: 'ALL' },
        { label: 'Singles', value: 'SINGLES' },
        { label: 'Doubles', value: 'DOUBLES' },
      ],
    },
  ];

  protected readonly columns: TableColumn<SampleRow>[] = [
    { key: 'category', label: 'Category', sortable: true },
    { key: 'format', label: 'Format' },
    { key: 'entries', label: 'Entries', align: 'right', sortable: true },
    { key: 'status', label: 'Status' },
  ];

  protected readonly sampleRows: SampleRow[] = [
    { id: '1', category: "Men's Singles (Open)", format: 'Singles', entries: 42, status: 'Active' },
    { id: '2', category: "Women's Doubles (Open)", format: 'Doubles', entries: 16, status: 'Active' },
  ];

  protected readonly chartOption: EChartsCoreOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: 32, right: 16, top: 16, bottom: 28 },
    xAxis: { type: 'category', data: ['Day 1', 'Day 2', 'Day 3', 'Day 4'] },
    yAxis: { type: 'value' },
    series: [
      {
        name: 'Registrations',
        type: 'line',
        smooth: true,
        data: [18, 42, 76, 124],
        itemStyle: { color: '#0755FF' },
      },
    ],
  };

  protected readonly sampleBracket: BracketRound[] = [
    {
      label: 'Semi Final',
      matches: [
        { id: 'sf1', roundIndex: 1, matchIndex: 1, slot1Name: 'Player A', slot1Seed: 1, slot2Name: 'Player B', winnerSlot: 1, scoreSummary: '21-15, 21-18' },
        { id: 'sf2', roundIndex: 1, matchIndex: 2, slot1Name: 'Player C', slot2Name: 'Player D', slot2Seed: 2, winnerSlot: 2, scoreSummary: '19-21, 21-17, 21-14' },
      ],
    },
    {
      label: 'Final',
      matches: [
        { id: 'f1', roundIndex: 2, matchIndex: 1, slot1Name: 'Player A', slot1Seed: 1, slot2Name: 'Player D', slot2Seed: 2, winnerSlot: null },
      ],
    },
  ];

  protected toggleLocale(): void {
    this.i18n.setLocale(this.i18n.locale() === 'en-IN' ? 'hi-IN' : 'en-IN');
  }

  protected triggerToast(): void {
    this.toast.show({
      title: 'Design System Toast',
      description: 'Accessible live region notification triggered.',
      tone: 'success',
    });
  }
}
