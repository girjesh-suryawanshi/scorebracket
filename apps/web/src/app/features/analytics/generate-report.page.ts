import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AnalyticsReportsApiService } from '../../core/analytics/analytics-reports.service';
import { AuthService } from '../../core/auth/auth.service';
import { TournamentApiService, TournamentSummaryDto } from '../../core/tournaments/tournament.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-generate-report-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AdminLayoutComponent],
  template: `
    <app-admin-layout
      headerTitle="Generate Report"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
    >
      <div class="max-w-4xl mx-auto space-y-5">
        <section class="rounded-2xl bg-gradient-to-r from-[#06182F] via-[#0B2D5B] to-[#0755FF] text-white p-5 flex items-center justify-between gap-4">
          <div>
            <p class="text-xs text-[#00DCE5] font-semibold">Async Export Queue (PDFBox · Apache POI XLSX · Formula-Safe CSV)</p>
            <h1 class="text-2xl font-bold">Generate Tournament Report</h1>
          </div>
          <a routerLink="/app/analytics" class="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold">
            ← Analytics
          </a>
        </section>

        <form [formGroup]="form" (ngSubmit)="submit()" class="tos-card p-6 space-y-4 text-sm">
          <div>
            <label for="rep-type" class="block text-xs font-semibold text-[#334155] mb-1">Report Type</label>
            <select id="rep-type" formControlName="reportType" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
              <option value="PLAYER_TOURNAMENT_SUMMARY">Player Tournament Summary (Entries, Check-In &amp; Results)</option>
              <option value="TOURNAMENT_SUMMARY">Tournament Summary</option>
              <option value="RESULTS_WINNERS">Results &amp; Winners</option>
              <option value="PLAYER_LIST">Player Directory</option>
              <option value="MATCH_SCHEDULE">Match Schedule</option>
              <option value="PAYMENTS">Payments Ledger Summary</option>
            </select>
          </div>

          <div class="grid sm:grid-cols-2 gap-4">
            <div>
              <label for="rep-tourney" class="block text-xs font-semibold text-[#334155] mb-1">Tournament Scope</label>
              <select id="rep-tourney" formControlName="tournamentId" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
                <option value="">Organization-Wide</option>
                @for (t of tournaments(); track t.id) {
                  <option [value]="t.id">{{ t.name }}</option>
                }
              </select>
            </div>
            <div>
              <label for="rep-format" class="block text-xs font-semibold text-[#334155] mb-1">Export Format</label>
              <select id="rep-format" formControlName="format" class="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm">
                <option value="PDF">PDF (.pdf)</option>
                <option value="XLSX">Excel (.xlsx)</option>
                <option value="CSV">CSV (.csv)</option>
              </select>
            </div>
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <a routerLink="/app/analytics" class="tos-btn-secondary px-4 py-2 text-xs">Cancel</a>
            <button type="submit" [disabled]="form.invalid || busy()" class="tos-btn-primary px-5 py-2 text-xs cursor-pointer">
              {{ busy() ? 'Queueing...' : 'Queue & View Report' }}
            </button>
          </div>
        </form>
      </div>
    </app-admin-layout>
  `,
})
export class GenerateReportPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AnalyticsReportsApiService);
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(TosToastService);

  protected readonly tournaments = signal<TournamentSummaryDto[]>([]);
  protected readonly busy = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    reportType: ['TOURNAMENT_SUMMARY', Validators.required],
    tournamentId: [''],
    format: ['XLSX', Validators.required],
  });

  ngOnInit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.tourneyApi.listTournaments(orgId).subscribe((ts) => this.tournaments.set(ts));
  }

  protected submit(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId || this.form.invalid) return;
    this.busy.set(true);
    const raw = this.form.getRawValue();
    this.api
      .enqueueReport(orgId, {
        reportType: raw.reportType,
        format: raw.format,
        tournamentId: raw.tournamentId || null,
      })
      .subscribe({
        next: (job) => {
          this.busy.set(false);
          this.toast.show({ title: `Report ${job.reportType} queued.`, tone: 'success' });
          void this.router.navigate(['/app/reports', job.id]);
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show({ title: err?.error?.detail ?? 'Failed to enqueue report.', tone: 'error' });
        },
      });
  }
}
