import { afterNextRender, Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';

interface SystemInfo {
  application: string;
  apiVersion: string;
  activeProfiles: string[];
  databaseStatus: string;
  redisStatus: string;
  serverTimeUtc: string;
}

interface SportSummary {
  id: string;
  code: string;
  name: string;
  enabled: boolean;
}

@Component({
  selector: 'app-foundation-page',
  standalone: true,
  template: `
    <main class="min-h-screen bg-[#F5F7FC] text-[#0F172A] flex items-center justify-center p-6">
      <section class="w-full max-w-2xl rounded-xl bg-white border border-[#E2E8F0] shadow-sm p-8 space-y-6">
        <div class="flex items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-[#0755FF]">Phase 01 · Project Foundation</p>
            <h1 class="text-2xl font-bold text-[#06182F] mt-1">TournamentOS Foundation</h1>
          </div>
          <span
            class="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium"
            [class.bg-emerald-50]="apiStatus() === 'connected'"
            [class.text-emerald-700]="apiStatus() === 'connected'"
            [class.bg-amber-50]="apiStatus() !== 'connected'"
            [class.text-amber-700]="apiStatus() !== 'connected'"
          >
            API: {{ apiStatus() }}
          </span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="rounded-lg border border-[#E2E8F0] p-4 bg-[#F8FAFC]">
            <p class="text-xs font-medium text-[#64748B]">Database (PostgreSQL)</p>
            <p class="text-lg font-semibold text-[#06182F] mt-1">
              {{ systemInfo()?.databaseStatus ?? 'Checking…' }}
            </p>
          </div>
          <div class="rounded-lg border border-[#E2E8F0] p-4 bg-[#F8FAFC]">
            <p class="text-xs font-medium text-[#64748B]">Cache (Redis)</p>
            <p class="text-lg font-semibold text-[#06182F] mt-1">
              {{ systemInfo()?.redisStatus ?? 'Checking…' }}
            </p>
          </div>
        </div>

        <div class="rounded-lg border border-[#E2E8F0] p-4">
          <p class="text-xs font-medium text-[#64748B] mb-2">Registered Sports</p>
          @if (sports().length > 0) {
            <ul class="space-y-1">
              @for (sport of sports(); track sport.id) {
                <li class="text-sm font-medium text-[#0F172A]">
                  {{ sport.name }} ({{ sport.code }})
                </li>
              }
            </ul>
          } @else {
            <p class="text-sm text-[#64748B]">Waiting for backend API connection.</p>
          }
        </div>
      </section>
    </main>
  `,
})
export class FoundationPage {
  private readonly http = inject(HttpClient);

  protected readonly systemInfo = signal<SystemInfo | null>(null);
  protected readonly sports = signal<SportSummary[]>([]);
  protected readonly apiStatus = signal<'checking' | 'connected' | 'unreachable'>('checking');

  constructor() {
    afterNextRender(() => {
      this.http.get<SystemInfo>('/api/v1/system/info').subscribe({
        next: (info) => {
          this.systemInfo.set(info);
          this.apiStatus.set('connected');
        },
        error: () => {
          this.apiStatus.set('unreachable');
        },
      });

      this.http.get<SportSummary[]>('/api/v1/public/sports').subscribe({
        next: (list) => this.sports.set(list),
        error: () => this.sports.set([]),
      });
    });
  }
}
