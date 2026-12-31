import { DOCUMENT } from '@angular/common';
import { Component, inject, Input, OnChanges, signal, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PublicAccessLinkDto, TournamentApiService } from '../../core/tournaments/tournament.service';
import { TosStatusBadgeComponent } from './tos-status-badge.component';
import { TosToastService } from './tos-toast.component';

type LinkKind = 'REGISTRATION' | 'LIVE_SCORING';

@Component({
  selector: 'app-public-share-links-card',
  standalone: true,
  imports: [FormsModule, TosStatusBadgeComponent],
  template: `
    <div class="tos-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold text-[#0F172A]">{{ title }}</h3>
          <p class="text-xs text-[#64748B]">
            Generate secure tokenized URLs &amp; QR codes with start/expiry validity controls and instant revocation.
          </p>
        </div>
        <button
          type="button"
          class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer"
          (click)="reload()"
          [disabled]="loading()"
        >
          Refresh Links
        </button>
      </div>

      <div [class]="mode === 'BOTH' ? 'grid gap-4 lg:grid-cols-2' : 'grid gap-4'">
        @if (mode === 'BOTH' || mode === 'REGISTRATION') {
          <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-[#0755FF]">Public Registration Link</p>
                <p class="text-xs text-[#64748B]">Players register without creating an organizer account.</p>
              </div>
              @if (regLink(); as rl) {
                <app-tos-status-badge [label]="rl.active ? 'ACTIVE' : 'INACTIVE'" [tone]="rl.active ? 'success' : 'neutral'" />
              } @else {
                <app-tos-status-badge label="NOT GENERATED" tone="neutral" />
              }
            </div>

            @if (regLink(); as rl) {
              <div class="rounded-lg border border-[#CBD5E1] bg-white p-2.5 flex items-center justify-between gap-2">
                <span class="text-xs font-mono text-[#0F172A] truncate">{{ fullShareUrl(rl) }}</span>
                <span class="text-[11px] font-semibold text-[#64748B] shrink-0">{{ rl.accessCount }} hits</span>
              </div>
              <div class="flex flex-wrap gap-2">
                <button type="button" class="tos-btn-primary text-xs px-3 py-1.5 cursor-pointer" (click)="copyUrl(rl)">
                  Copy Link
                </button>
                <button type="button" class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer" (click)="shareUrl(rl)">
                  Share
                </button>
                <a [href]="fullShareUrl(rl)" target="_blank" rel="noopener" class="tos-btn-secondary text-xs px-3 py-1.5">
                  Open Form ↗
                </a>
                <a [href]="qrUrl('REGISTRATION')" download="registration-qr.png" class="tos-btn-secondary text-xs px-3 py-1.5">
                  Download QR PNG
                </a>
                <button type="button" class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer" (click)="toggleQrPreview('REGISTRATION')">
                  {{ previewQrType() === 'REGISTRATION' ? 'Hide QR' : 'Show QR' }}
                </button>
              </div>

              @if (previewQrType() === 'REGISTRATION') {
                <div class="rounded-lg border border-[#E2E8F0] bg-white p-3 flex items-center gap-4">
                  <img [src]="qrUrl('REGISTRATION')" alt="Registration QR Code" class="w-28 h-28 rounded border border-[#E2E8F0]" />
                  <div class="text-xs text-[#475569] space-y-1">
                    <p class="font-bold text-[#0F172A]">Scan on Mobile to Register</p>
                    <p>Print on venue posters or share directly on WhatsApp.</p>
                  </div>
                </div>
              }

              <div class="pt-2 border-t border-[#E2E8F0] space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                    <input type="checkbox" [checked]="rl.active" (change)="toggleActive('REGISTRATION', !rl.active)" />
                    Link Active
                  </label>
                  <div class="flex gap-2">
                    <button type="button" class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer" (click)="toggleConfig('REGISTRATION')">
                      {{ editingType() === 'REGISTRATION' ? 'Close Validity Settings' : 'Configure Validity & Dates' }}
                    </button>
                    <button type="button" class="text-xs font-semibold text-[#B45309] hover:underline cursor-pointer" (click)="regenerate('REGISTRATION')">
                      Regenerate
                    </button>
                    <button type="button" class="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer" (click)="revoke('REGISTRATION')">
                      Revoke
                    </button>
                  </div>
                </div>

                @if (editingType() === 'REGISTRATION') {
                  <div class="rounded-lg bg-white border border-[#E2E8F0] p-3 grid gap-2 sm:grid-cols-3 text-xs">
                    <div>
                      <label for="reg-link-start" class="block font-semibold text-[#475569] mb-1">Starts At</label>
                      <input id="reg-link-start" type="datetime-local" [(ngModel)]="cfgStartsAt" class="w-full rounded border border-[#CBD5E1] px-2 py-1.5" />
                    </div>
                    <div>
                      <label for="reg-link-exp" class="block font-semibold text-[#475569] mb-1">Expires At</label>
                      <input id="reg-link-exp" type="datetime-local" [(ngModel)]="cfgExpiresAt" class="w-full rounded border border-[#CBD5E1] px-2 py-1.5" />
                    </div>
                    <div>
                      <label for="reg-link-close" class="block font-semibold text-[#475569] mb-1">Registration Closes At</label>
                      <input id="reg-link-close" type="datetime-local" [(ngModel)]="cfgClosesAt" class="w-full rounded border border-[#CBD5E1] px-2 py-1.5" />
                    </div>
                    <div class="sm:col-span-3 flex justify-end gap-2 pt-1">
                      <button type="button" class="tos-btn-primary text-xs px-3 py-1.5 cursor-pointer" (click)="saveConfig('REGISTRATION', rl.active)">
                        Save Link Validity
                      </button>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <button type="button" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer" (click)="ensure('REGISTRATION')">
                Generate Public Registration Link &amp; QR
              </button>
            }
          </div>
        }

        @if (mode === 'BOTH' || mode === 'LIVE_SCORING') {
          <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-[#0EA5E9]">Public Live Scoring Link</p>
                <p class="text-xs text-[#64748B]">Read-only spectator scoreboard with real-time updates &amp; zero PII.</p>
              </div>
              @if (liveLink(); as ll) {
                <app-tos-status-badge [label]="ll.active ? 'ACTIVE' : 'INACTIVE'" [tone]="ll.active ? 'live' : 'neutral'" />
              } @else {
                <app-tos-status-badge label="NOT GENERATED" tone="neutral" />
              }
            </div>

            @if (liveLink(); as ll) {
              <div class="rounded-lg border border-[#CBD5E1] bg-white p-2.5 flex items-center justify-between gap-2">
                <span class="text-xs font-mono text-[#0F172A] truncate">{{ fullShareUrl(ll) }}</span>
                <span class="text-[11px] font-semibold text-[#64748B] shrink-0">{{ ll.accessCount }} views</span>
              </div>
              <div class="flex flex-wrap gap-2">
                <button type="button" class="tos-btn-primary text-xs px-3 py-1.5 cursor-pointer" (click)="copyUrl(ll)">
                  Copy Link
                </button>
                <button type="button" class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer" (click)="shareUrl(ll)">
                  Share
                </button>
                <a [href]="fullShareUrl(ll)" target="_blank" rel="noopener" class="tos-btn-secondary text-xs px-3 py-1.5">
                  Open Live Board ↗
                </a>
                <a [href]="fullShareUrl(ll) + '/tv'" target="_blank" rel="noopener" class="tos-btn-secondary text-xs px-3 py-1.5">
                  Arena TV ↗
                </a>
                <a [href]="fullShareUrl(ll) + '/overlay'" target="_blank" rel="noopener" class="tos-btn-secondary text-xs px-3 py-1.5">
                  OBS Overlay ↗
                </a>
                <a [href]="qrUrl('LIVE_SCORING')" download="live-scoring-qr.png" class="tos-btn-secondary text-xs px-3 py-1.5">
                  Download QR PNG
                </a>
                <button type="button" class="tos-btn-secondary text-xs px-3 py-1.5 cursor-pointer" (click)="toggleQrPreview('LIVE_SCORING')">
                  {{ previewQrType() === 'LIVE_SCORING' ? 'Hide QR' : 'Show QR' }}
                </button>
              </div>

              @if (previewQrType() === 'LIVE_SCORING') {
                <div class="rounded-lg border border-[#E2E8F0] bg-white p-3 flex items-center gap-4">
                  <img [src]="qrUrl('LIVE_SCORING')" alt="Live Scoring QR Code" class="w-28 h-28 rounded border border-[#E2E8F0]" />
                  <div class="text-xs text-[#475569] space-y-1">
                    <p class="font-bold text-[#0F172A]">Scan for Live Match Scores</p>
                    <p>Auto-refreshes via Server-Sent Events without login.</p>
                  </div>
                </div>
              }

              <div class="pt-2 border-t border-[#E2E8F0] space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                    <input type="checkbox" [checked]="ll.active" (change)="toggleActive('LIVE_SCORING', !ll.active)" />
                    Link Active
                  </label>
                  <div class="flex gap-2">
                    <button type="button" class="text-xs font-semibold text-[#0755FF] hover:underline cursor-pointer" (click)="toggleConfig('LIVE_SCORING')">
                      {{ editingType() === 'LIVE_SCORING' ? 'Close Validity Settings' : 'Configure Validity & Dates' }}
                    </button>
                    <button type="button" class="text-xs font-semibold text-[#B45309] hover:underline cursor-pointer" (click)="regenerate('LIVE_SCORING')">
                      Regenerate
                    </button>
                    <button type="button" class="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer" (click)="revoke('LIVE_SCORING')">
                      Revoke
                    </button>
                  </div>
                </div>

                @if (editingType() === 'LIVE_SCORING') {
                  <div class="rounded-lg bg-white border border-[#E2E8F0] p-3 grid gap-2 sm:grid-cols-2 text-xs">
                    <div>
                      <label for="live-link-start" class="block font-semibold text-[#475569] mb-1">Starts At</label>
                      <input id="live-link-start" type="datetime-local" [(ngModel)]="cfgStartsAt" class="w-full rounded border border-[#CBD5E1] px-2 py-1.5" />
                    </div>
                    <div>
                      <label for="live-link-exp" class="block font-semibold text-[#475569] mb-1">Expires At</label>
                      <input id="live-link-exp" type="datetime-local" [(ngModel)]="cfgExpiresAt" class="w-full rounded border border-[#CBD5E1] px-2 py-1.5" />
                    </div>
                    <div class="sm:col-span-2 flex justify-end gap-2 pt-1">
                      <button type="button" class="tos-btn-primary text-xs px-3 py-1.5 cursor-pointer" (click)="saveConfig('LIVE_SCORING', ll.active)">
                        Save Link Validity
                      </button>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <button type="button" class="tos-btn-primary text-xs px-4 py-2 cursor-pointer" (click)="ensure('LIVE_SCORING')">
                Generate Public Live Scoring Link &amp; QR
              </button>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class PublicShareLinksCardComponent implements OnChanges {
  private readonly tourneyApi = inject(TournamentApiService);
  private readonly toast = inject(TosToastService);
  private readonly doc = inject(DOCUMENT);

  @Input({ required: true }) orgId = '';
  @Input({ required: true }) tournamentId = '';
  @Input() tournamentStatus = '';
  @Input() mode: 'BOTH' | 'REGISTRATION' | 'LIVE_SCORING' = 'BOTH';
  @Input() title = 'Public Share Links & QR Codes';

  protected readonly loading = signal(false);
  protected readonly links = signal<PublicAccessLinkDto[]>([]);
  protected readonly editingType = signal<LinkKind | null>(null);
  protected readonly previewQrType = signal<LinkKind | null>(null);

  protected cfgStartsAt = '';
  protected cfgExpiresAt = '';
  protected cfgClosesAt = '';

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['orgId'] || changes['tournamentId'] || changes['tournamentStatus']) && this.orgId && this.tournamentId) {
      this.reload();
    }
  }

  protected regLink(): PublicAccessLinkDto | undefined {
    return this.links().find((l) => l.linkType === 'REGISTRATION');
  }

  protected liveLink(): PublicAccessLinkDto | undefined {
    return this.links().find((l) => l.linkType === 'LIVE_SCORING');
  }

  protected reload(): void {
    if (!this.orgId || !this.tournamentId) return;
    this.loading.set(true);
    this.tourneyApi.listPublicLinks(this.orgId, this.tournamentId).subscribe({
      next: (list) => {
        this.links.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected fullShareUrl(link: PublicAccessLinkDto): string {
    return this.origin() + link.sharePath;
  }

  protected qrUrl(type: LinkKind): string {
    return this.tourneyApi.getPublicLinkQrUrl(this.orgId, this.tournamentId, type, this.origin());
  }

  protected toggleQrPreview(type: LinkKind): void {
    this.previewQrType.set(this.previewQrType() === type ? null : type);
  }

  protected ensure(type: LinkKind): void {
    this.tourneyApi.ensurePublicLink(this.orgId, this.tournamentId, type).subscribe({
      next: (dto) => {
        this.upsertLink(dto);
        this.toast.show({ title: 'Public link & QR generated.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to create public link.', tone: 'error' }),
    });
  }

  protected toggleActive(type: LinkKind, nextActive: boolean): void {
    this.tourneyApi.updatePublicLinkConfig(this.orgId, this.tournamentId, type, { active: nextActive }).subscribe({
      next: (dto) => {
        this.upsertLink(dto);
        this.toast.show({ title: nextActive ? 'Public link activated.' : 'Public link deactivated.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Failed to update link.', tone: 'error' }),
    });
  }

  protected toggleConfig(type: LinkKind): void {
    if (this.editingType() === type) {
      this.editingType.set(null);
      return;
    }
    const existing = type === 'REGISTRATION' ? this.regLink() : this.liveLink();
    this.cfgStartsAt = this.toLocalInput(existing?.startsAt ?? null);
    this.cfgExpiresAt = this.toLocalInput(existing?.expiresAt ?? null);
    this.cfgClosesAt = this.toLocalInput(existing?.closesAt ?? null);
    this.editingType.set(type);
  }

  protected saveConfig(type: LinkKind, active: boolean): void {
    this.tourneyApi
      .updatePublicLinkConfig(this.orgId, this.tournamentId, type, {
        active,
        startsAt: this.fromLocalInput(this.cfgStartsAt),
        expiresAt: this.fromLocalInput(this.cfgExpiresAt),
        closesAt: type === 'REGISTRATION' ? this.fromLocalInput(this.cfgClosesAt) : null,
      })
      .subscribe({
        next: (dto) => {
          this.upsertLink(dto);
          this.editingType.set(null);
          this.toast.show({ title: 'Public link validity updated.', tone: 'success' });
        },
        error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Invalid validity dates.', tone: 'error' }),
      });
  }

  protected regenerate(type: LinkKind): void {
    this.tourneyApi.regeneratePublicLink(this.orgId, this.tournamentId, type).subscribe({
      next: (dto) => {
        this.upsertLink(dto);
        this.toast.show({ title: 'New token & QR generated. Previous link revoked.', tone: 'success' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Regeneration failed.', tone: 'error' }),
    });
  }

  protected revoke(type: LinkKind): void {
    this.tourneyApi.revokePublicLink(this.orgId, this.tournamentId, type).subscribe({
      next: () => {
        this.links.update((curr) => curr.filter((l) => l.linkType !== type));
        if (this.previewQrType() === type) this.previewQrType.set(null);
        if (this.editingType() === type) this.editingType.set(null);
        this.toast.show({ title: 'Public link permanently revoked.', tone: 'warning' });
      },
      error: (err) => this.toast.show({ title: err?.error?.detail ?? 'Revoke failed.', tone: 'error' }),
    });
  }

  protected copyUrl(link: PublicAccessLinkDto): void {
    const url = this.fullShareUrl(link);
    const nav = this.doc.defaultView?.navigator;
    if (nav?.clipboard) {
      void nav.clipboard.writeText(url);
    }
    this.toast.show({ title: 'Public link copied to clipboard.', tone: 'success' });
  }

  protected shareUrl(link: PublicAccessLinkDto): void {
    const url = this.fullShareUrl(link);
    const nav = this.doc.defaultView?.navigator;
    if (nav && typeof nav.share === 'function') {
      void nav.share({ title: 'ScoreBracket Link', url }).catch(() => this.copyUrl(link));
      return;
    }
    this.copyUrl(link);
  }

  private upsertLink(dto: PublicAccessLinkDto): void {
    this.links.update((list) => {
      const rest = list.filter((l) => l.linkType !== dto.linkType);
      return [...rest, dto];
    });
  }

  private origin(): string {
    return this.doc.defaultView?.location?.origin ?? 'http://localhost:4201';
  }

  private toLocalInput(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  private fromLocalInput(val: string): string | null {
    if (!val || !val.trim()) return null;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
}
