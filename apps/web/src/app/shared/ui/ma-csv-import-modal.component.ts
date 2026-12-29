import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CsvImportSummaryDto,
  ImportPreviewResponse,
  PlayerRegistrationService,
} from '../../core/players/player-registration.service';
import { CategoryDto, TournamentApiService, TournamentSummaryDto } from '../../core/tournaments/tournament.service';
import { TosFileUploadComponent } from './tos-file-upload.component';
import { TosModalShellComponent } from './tos-modal.component';
import { TosStatusBadgeComponent } from './tos-status-badge.component';
import { TosToastService } from './tos-toast.component';

export type CsvImportScope = 'TOURNAMENT_CATEGORY' | 'DIRECTORY';

@Component({
  selector: 'app-ma-csv-import-modal',
  standalone: true,
  imports: [
    FormsModule,
    TosModalShellComponent,
    TosFileUploadComponent,
    TosStatusBadgeComponent,
  ],
  template: `
    <app-tos-modal-shell
      [open]="open()"
      title="Intelligent CSV Roster & Registration Import"
      subtitle="Select game format, download the exact CSV template, auto-map columns, preview errors & duplicates, then confirm import."
      (closed)="closed.emit()"
    >
      <div class="space-y-4 text-xs">
        <!-- Scope Toggle -->
        <div class="grid grid-cols-2 gap-2 rounded-xl bg-[#F1F5F9] p-1">
          <button
            type="button"
            class="rounded-lg py-1.5 font-bold cursor-pointer transition-colors"
            [class]="scope() === 'TOURNAMENT_CATEGORY' ? 'bg-white text-[#14243A] shadow-xs' : 'text-[#64748B]'"
            (click)="setScope('TOURNAMENT_CATEGORY')"
          >
            Tournament Category Entries
          </button>
          <button
            type="button"
            class="rounded-lg py-1.5 font-bold cursor-pointer transition-colors"
            [class]="scope() === 'DIRECTORY' ? 'bg-white text-[#14243A] shadow-xs' : 'text-[#64748B]'"
            (click)="setScope('DIRECTORY')"
          >
            Org Player Directory Only
          </button>
        </div>

        @if (scope() === 'TOURNAMENT_CATEGORY') {
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="csv-tid" class="block font-semibold text-[#172033] mb-1">1. Select Tournament *</label>
              <select
                id="csv-tid"
                class="tos-input"
                [(ngModel)]="selectedTournamentId"
                (ngModelChange)="onTournamentChanged($event)"
              >
                @for (t of tournaments(); track t.id) {
                  <option [value]="t.id">{{ t.name }} ({{ t.status }})</option>
                }
              </select>
            </div>
            <div>
              <label for="csv-cid" class="block font-semibold text-[#172033] mb-1">2. Select Category / Format *</label>
              <select
                id="csv-cid"
                class="tos-input"
                [(ngModel)]="selectedCategoryId"
                (ngModelChange)="onCategoryChanged($event)"
              >
                @for (c of categories(); track c.id) {
                  <option [value]="c.id">{{ c.name }} ({{ c.discipline }} · {{ c.matchFormat }})</option>
                }
              </select>
            </div>
          </div>

          <!-- Download Sample CSV Banner -->
          <div class="rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] p-3 flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="font-bold text-[#14243A]">
                Template Format: {{ effectiveFormatLabel() }}
              </p>
              <p class="text-[11px] text-[#475569]">
                Includes required/optional headers, YYYY-MM-DD dates, sample phone/emails &amp; partner columns.
              </p>
            </div>
            <div class="flex flex-wrap gap-1.5">
              @if (selectedTournamentId) {
                <a
                  [href]="regApi.getTournamentImportTemplateUrl(orgId(), selectedTournamentId, selectedGameFormat)"
                  download
                  class="tos-btn-primary !min-h-[32px] !py-1 !px-3 !text-xs"
                >
                  ⬇ Download Sample CSV
                </a>
              }
            </div>
          </div>
        } @else {
          <div class="rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] p-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="font-bold text-[#14243A]">Organization Athlete Directory CSV</p>
              <p class="text-[11px] text-[#475569]">Columns: full_name*, email, phone, gender* (MALE/FEMALE/OTHER), club_name</p>
            </div>
            <a
              [href]="regApi.getDirectoryTemplateUrl(orgId())"
              download
              class="tos-btn-primary !min-h-[32px] !py-1 !px-3 !text-xs"
            >
              ⬇ Download Sample CSV
            </a>
          </div>
        }

        <app-tos-file-upload
          label="3. Upload Completed CSV File (.csv)"
          hint="Max 2 MB · Up to 500 records per batch · Formula & XSS injection automatically sanitized"
          accept=".csv,text/csv"
          [maxBytes]="2 * 1024 * 1024"
          (fileSelected)="onFileSelected($event)"
        />

        <!-- Tournament Category Preview & Mapping -->
        @if (scope() === 'TOURNAMENT_CATEGORY' && catSummary(); as sum) {
          <div class="space-y-3">
            <!-- Summary Counters -->
            <div class="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-2">
                <p class="text-[10px] text-[#64748B]">Total</p>
                <p class="text-sm font-extrabold text-[#14243A]">{{ sum.totalRecords }}</p>
              </div>
              <div class="rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                <p class="text-[10px] text-emerald-700">Valid</p>
                <p class="text-sm font-extrabold text-emerald-800">{{ sum.validRecords }}</p>
              </div>
              <div class="rounded-lg border border-red-200 bg-red-50 p-2">
                <p class="text-[10px] text-red-700">Invalid</p>
                <p class="text-sm font-extrabold text-red-800">{{ sum.invalidRecords }}</p>
              </div>
              <div class="rounded-lg border border-amber-200 bg-amber-50 p-2">
                <p class="text-[10px] text-amber-800">Duplicates</p>
                <p class="text-sm font-extrabold text-amber-900">{{ sum.duplicateRecords }}</p>
              </div>
              <div class="rounded-lg border border-blue-200 bg-blue-50 p-2">
                <p class="text-[10px] text-blue-700">Imported</p>
                <p class="text-sm font-extrabold text-blue-900">{{ sum.importedRecords }}</p>
              </div>
              <div class="rounded-lg border border-slate-200 bg-slate-50 p-2">
                <p class="text-[10px] text-[#64748B]">Skipped</p>
                <p class="text-sm font-extrabold text-[#334155]">{{ sum.skippedRecords }}</p>
              </div>
            </div>

            <!-- Auto-Detected Column Mapping with Manual Re-preview -->
            <details class="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
              <summary class="cursor-pointer font-bold text-[#14243A]">
                Detected Column Mapping ({{ mappingKeys().length }} fields auto-matched)
              </summary>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3">
                @for (key of mappingKeys(); track key) {
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-[11px] text-[#475569]">{{ key }}</span>
                    <select
                      class="tos-input !py-1 !text-[11px] w-40"
                      [ngModel]="columnOverrides[key]"
                      (ngModelChange)="updateMapping(key, $event)"
                    >
                      <option value="">-- Unmapped --</option>
                      @for (h of sum.headers; track h) {
                        <option [value]="h">{{ h }}</option>
                      }
                    </select>
                  </div>
                }
              </div>
            </details>

            <!-- Preview Rows Table -->
            <div class="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
              @for (r of sum.rows; track r.rowNumber) {
                <div class="px-3 py-2 flex items-start justify-between gap-2"
                     [class.bg-red-50/40]="r.status === 'ERROR' || r.status === 'SKIPPED'"
                     [class.bg-amber-50/40]="r.status === 'DUPLICATE'">
                  <div class="min-w-0">
                    <p class="font-bold text-[#14243A] truncate">
                      Row {{ r.rowNumber }}:
                      {{ r.teamName ? r.teamName + ' — ' : '' }}
                      {{ r.player1Name || '(blank)' }}
                      @if (r.player2Name) { / {{ r.player2Name }} }
                    </p>
                    <p class="text-[11px] text-[#64748B] truncate">{{ r.message }}</p>
                  </div>
                  <app-tos-status-badge
                    [label]="r.status"
                    [tone]="r.status === 'VALID' || r.status === 'IMPORTED' ? 'success' : (r.status === 'DUPLICATE' ? 'warning' : 'danger')"
                  />
                </div>
              }
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div>
                @if (sum.invalidRecords > 0 || sum.duplicateRecords > 0) {
                  <button
                    type="button"
                    class="tos-btn-secondary !min-h-[34px] !py-1 !text-xs cursor-pointer"
                    (click)="downloadErrorReport(sum.errorReportCsv)"
                  >
                    ⬇ Download Error Report CSV
                  </button>
                }
              </div>
              <div class="flex gap-2">
                <button type="button" class="tos-btn-secondary cursor-pointer" (click)="closed.emit()">Close</button>
                <button
                  type="button"
                  class="tos-btn-primary cursor-pointer"
                  [disabled]="busy() || sum.validRecords === 0"
                  (click)="commitTournamentImport()"
                >
                  {{ busy() ? 'Importing...' : 'Confirm & Import ' + sum.validRecords + ' Valid Entries' }}
                </button>
              </div>
            </div>
          </div>
        }

        <!-- Directory-Only Preview -->
        @if (scope() === 'DIRECTORY' && dirPreview(); as prev) {
          <div class="rounded-xl border border-[#E2E8F0] p-3 bg-[#F8FAFC] flex justify-between">
            <span>Total rows: <strong>{{ prev.totalRows }}</strong></span>
            <span class="text-[#16A34A]">Valid: <strong>{{ prev.validRows }}</strong></span>
            <span class="text-[#DC2626]">Rejected/Dup: <strong>{{ prev.errorRows }}</strong></span>
          </div>

          <ul class="max-h-48 overflow-y-auto divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl">
            @for (r of prev.rows; track r.rowNumber) {
              <li class="px-3 py-2 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="font-semibold text-[#0F172A] truncate">Row {{ r.rowNumber }}: {{ r.fullName || '(blank)' }}</p>
                  <p class="text-[#64748B] truncate">{{ r.message }}</p>
                </div>
                <app-tos-status-badge [label]="r.status" [tone]="r.status === 'VALID' || r.status === 'IMPORTED' ? 'success' : 'danger'" />
              </li>
            }
          </ul>

          <div class="flex justify-end gap-2">
            <button type="button" class="tos-btn-secondary cursor-pointer" (click)="closed.emit()">Close</button>
            <button type="button" class="tos-btn-primary cursor-pointer" [disabled]="busy() || prev.validRows === 0" (click)="commitDirectoryImport()">
              Import {{ prev.validRows }} Valid Players
            </button>
          </div>
        }
      </div>
    </app-tos-modal-shell>
  `,
})
export class MaCsvImportModalComponent {
  protected readonly regApi = inject(PlayerRegistrationService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly toast = inject(TosToastService);

  readonly open = input<boolean>(false);
  readonly orgId = input.required<string>();
  readonly initialTournamentId = input<string | null>(null);
  readonly initialScope = input<CsvImportScope>('TOURNAMENT_CATEGORY');

  readonly closed = output<void>();
  readonly imported = output<void>();

  protected readonly scope = signal<CsvImportScope>('TOURNAMENT_CATEGORY');
  protected readonly tournaments = signal<TournamentSummaryDto[]>([]);
  protected readonly categories = signal<CategoryDto[]>([]);
  protected readonly catSummary = signal<CsvImportSummaryDto | null>(null);
  protected readonly dirPreview = signal<ImportPreviewResponse | null>(null);
  protected readonly busy = signal(false);

  protected selectedTournamentId = '';
  protected selectedCategoryId = '';
  protected selectedGameFormat = 'SINGLES';
  protected selectedFile: File | null = null;
  protected columnOverrides: Record<string, string> = {};

  protected readonly mappingKeys = computed(() => Object.keys(this.catSummary()?.detectedMapping ?? {}));

  constructor() {
    effect(() => {
      if (this.open() && this.orgId()) {
        this.scope.set(this.initialScope());
        this.loadTournaments();
      }
    });
  }

  protected setScope(next: CsvImportScope): void {
    this.scope.set(next);
    this.catSummary.set(null);
    this.dirPreview.set(null);
    if (this.selectedFile) {
      this.onFileSelected(this.selectedFile);
    }
  }

  protected effectiveFormatLabel(): string {
    if (this.selectedGameFormat === 'WRXD') return 'Weight-Run Mixed Doubles (45+ Mixed Pair)';
    if (this.selectedGameFormat === 'WRD') return 'Weight-Run Doubles (45+ Pair)';
    if (this.selectedGameFormat === 'MIXED_DOUBLES') return 'Mixed Doubles (1 Male + 1 Female)';
    if (this.selectedGameFormat === 'DOUBLES') return 'Doubles Team Pair';
    return 'Singles Individual Player';
  }

  private loadTournaments(): void {
    this.tourneyApi.listTournaments(this.orgId()).subscribe((list) => {
      this.tournaments.set(list);
      const preferred = this.initialTournamentId();
      const target = (preferred && list.find((t) => t.id === preferred)?.id) || list[0]?.id || '';
      if (target) {
        this.selectedTournamentId = target;
        this.onTournamentChanged(target);
      }
    });
  }

  protected onTournamentChanged(tid: string): void {
    if (!tid) return;
    this.tourneyApi.getTournament(this.orgId(), tid).subscribe((detail) => {
      this.categories.set(detail.categories ?? []);
      if (detail.categories.length > 0) {
        this.selectedCategoryId = detail.categories[0].id;
        this.onCategoryChanged(this.selectedCategoryId);
      } else {
        this.selectedCategoryId = '';
      }
    });
  }

  protected onCategoryChanged(cid: string): void {
    const cat = this.categories().find((c) => c.id === cid);
    if (!cat) return;
    if (cat.discipline === 'WRXD') {
      this.selectedGameFormat = 'WRXD';
    } else if (cat.discipline === 'WRD') {
      this.selectedGameFormat = 'WRD';
    } else {
      const isDoubles = cat.matchFormat === 'DOUBLES';
      const isMixed = isDoubles && (cat.discipline === 'XD' || cat.gender === 'MIXED' || cat.name.toLowerCase().includes('mixed'));
      this.selectedGameFormat = isMixed ? 'MIXED_DOUBLES' : (isDoubles ? 'DOUBLES' : 'SINGLES');
    }
    this.catSummary.set(null);
    if (this.selectedFile && this.scope() === 'TOURNAMENT_CATEGORY') {
      this.runCategoryPreview();
    }
  }

  protected onFileSelected(file: File): void {
    this.selectedFile = file;
    this.columnOverrides = {};
    if (this.scope() === 'DIRECTORY') {
      this.regApi.previewCsvImport(this.orgId(), file).subscribe({
        next: (res) => this.dirPreview.set(res),
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Invalid CSV file.', tone: 'error' }),
      });
    } else {
      this.runCategoryPreview();
    }
  }

  protected updateMapping(key: string, header: string): void {
    this.columnOverrides = { ...this.columnOverrides, [key]: header };
    this.runCategoryPreview();
  }

  private runCategoryPreview(): void {
    if (!this.selectedFile || !this.selectedTournamentId || !this.selectedCategoryId) return;
    this.regApi
      .previewTournamentCsvImport(
        this.orgId(),
        this.selectedTournamentId,
        this.selectedCategoryId,
        this.selectedGameFormat,
        this.selectedFile,
        this.columnOverrides,
      )
      .subscribe({
        next: (res) => {
          this.catSummary.set(res);
          this.columnOverrides = { ...res.detectedMapping };
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Unable to preview CSV.', tone: 'error' }),
      });
  }

  protected commitTournamentImport(): void {
    if (!this.selectedFile || !this.selectedTournamentId || !this.selectedCategoryId) return;
    this.busy.set(true);
    this.regApi
      .commitTournamentCsvImport(
        this.orgId(),
        this.selectedTournamentId,
        this.selectedCategoryId,
        this.selectedGameFormat,
        this.selectedFile,
        this.columnOverrides,
      )
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          this.catSummary.set(res);
          this.toast.show({
            title: `Imported ${res.importedRecords} entries (${res.skippedRecords} skipped).`,
            tone: 'success',
          });
          this.imported.emit();
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'CSV import failed.', tone: 'error' });
        },
      });
  }

  protected commitDirectoryImport(): void {
    if (!this.selectedFile) return;
    this.busy.set(true);
    this.regApi.commitCsvImport(this.orgId(), this.selectedFile).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.dirPreview.set(res);
        this.toast.show({ title: `Imported ${res.validRows} players cleanly.`, tone: 'success' });
        this.imported.emit();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show({ title: err?.error?.detail ?? 'CSV import failed.', tone: 'error' });
      },
    });
  }

  protected downloadErrorReport(csvText: string): void {
    if (!csvText || typeof Blob === 'undefined') return;
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'csv_import_error_report.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
}
