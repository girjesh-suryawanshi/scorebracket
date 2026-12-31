import { DatePipe, isPlatformBrowser } from '@angular/common';
import {
  Component,
  computed,
  inject,
  input,
  OnDestroy,
  OnInit,
  output,
  PLATFORM_ID,
  signal,
} from '@angular/core';

@Component({
  selector: 'app-ma-registration-countdown-bar',
  standalone: true,
  imports: [DatePipe],
  styles: [
    `
      @keyframes sbShimmerSweep {
        0% {
          transform: translateX(-120%);
        }
        100% {
          transform: translateX(220%);
        }
      }
      .sb-shimmer-track {
        position: relative;
        overflow: hidden;
      }
      .sb-shimmer-beam {
        position: absolute;
        inset: 0 auto 0 0;
        width: 45%;
        background: linear-gradient(
          90deg,
          transparent 0%,
          rgba(20, 184, 166, 0.14) 50%,
          transparent 100%
        );
        animation: sbShimmerSweep 3.2s ease-in-out infinite;
        pointer-events: none;
      }
      .sb-flip-tile {
        position: relative;
        overflow: hidden;
      }
      .sb-flip-tile::after {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        top: 50%;
        height: 1px;
        background: rgba(255, 255, 255, 0.08);
        pointer-events: none;
      }
    `,
  ],
  template: `
    <section
      aria-label="Registration Link & Closing Countdown"
      class="relative overflow-hidden rounded-2xl border bg-white shadow-sm transition-colors"
      [class]="isExpired()
        ? 'border-red-300 bg-gradient-to-br from-red-50/80 via-white to-rose-50/60'
        : (isCritical()
          ? 'border-red-300 bg-gradient-to-br from-rose-50/70 via-white to-amber-50/50'
          : (isUrgent()
            ? 'border-amber-300 bg-gradient-to-br from-amber-50/70 via-white to-orange-50/50'
            : 'border-[#CBD5E1] bg-gradient-to-br from-[#F8FAFC] via-white to-[#F0FDFA]/60'))"
    >
      <!-- Top ScoreBracket Gradient Accent Stripe -->
      <div
        aria-hidden="true"
        class="h-1 w-full bg-gradient-to-r"
        [class]="isExpired() || isCritical()
          ? 'from-[#DC2626] via-[#F59E0B] to-[#DC2626]'
          : (isUrgent()
            ? 'from-[#F59E0B] via-[#FB923C] to-[#2563EB]'
            : 'from-[#2563EB] via-[#14B8A6] to-[#2563EB]')"
      ></div>

      <div class="p-4 sm:p-5 grid gap-5 lg:grid-cols-12 lg:items-center">
        <!-- Left: Animated Official Registration Link & Partner Share -->
        <div class="lg:col-span-7 min-w-0 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                @if (!isExpired()) {
                  <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#14B8A6] opacity-75"></span>
                  <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#16A34A]"></span>
                } @else {
                  <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#DC2626]"></span>
                }
              </span>
              <p class="text-[11px] font-extrabold uppercase tracking-wider text-[#14243A]">
                {{ isExpired() ? 'Registration Link Closed' : 'Live Player Registration Link' }}
              </p>
              @if (!isExpired()) {
                <span class="rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                  Active
                </span>
              }
            </div>
            <span class="text-[11px] text-[#64748B] font-medium hidden sm:inline">
              Share with your Doubles partner or club mates
            </span>
          </div>

          <div
            class="sb-shimmer-track rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs"
          >
            @if (!isExpired()) {
              <span class="sb-shimmer-beam" aria-hidden="true"></span>
            }
            <div class="relative z-10 min-w-0 flex-1 flex items-center gap-2">
              <span class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EFF6FF] text-[#2563EB]" aria-hidden="true">
                <svg viewBox="0 0 20 20" class="h-3.5 w-3.5 fill-current">
                  <path d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z"/>
                </svg>
              </span>
              <a
                [href]="resolvedUrl()"
                target="_blank"
                rel="noopener"
                class="min-w-0 flex-1 truncate text-xs font-mono font-semibold text-[#2563EB] hover:underline"
                [title]="resolvedUrl()"
              >
                {{ resolvedUrl() }}
              </a>
            </div>
            <div class="relative z-10 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="rounded-lg bg-[#14243A] hover:bg-[#1E3A5F] text-white px-3 py-1.5 text-[11px] font-bold cursor-pointer transition-all active:scale-95"
                (click)="copyLink()"
              >
                {{ copied() ? '✓ Copied!' : 'Copy Link' }}
              </button>
              <a
                [href]="whatsappShareUrl()"
                target="_blank"
                rel="noopener"
                aria-label="Share registration link via WhatsApp"
                class="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white px-3 py-1.5 text-[11px] font-bold transition-all active:scale-95"
              >
                <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2m5.82 14.01c-.24.68-1.41 1.3-1.95 1.38-.52.08-1.18.11-1.91-.12-.44-.14-1.01-.33-1.74-.64-3.06-1.32-5.06-4.41-5.21-4.62-.15-.21-1.24-1.65-1.24-3.15s.78-2.24 1.06-2.55c.28-.31.61-.39.81-.39.2 0 .41 0 .59.01.19.01.44-.07.69.53.26.62.88 2.15.96 2.31.08.16.13.35.02.56-.1.21-.15.34-.3.52-.15.18-.32.4-.46.54-.15.15-.31.32-.13.63.18.31.8 1.32 1.72 2.14 1.18 1.05 2.18 1.38 2.49 1.54.31.15.49.13.67-.08.18-.21.77-.9.98-1.21.21-.31.42-.26.7-.15.28.1 1.79.84 2.1.99.31.15.51.23.59.36.08.13.08.76-.16 1.44Z"/>
                </svg>
                <span>Share</span>
              </a>
            </div>
          </div>
        </div>

        <!-- Right: Broadcast Scoreboard Countdown Flip-Tiles -->
        <div class="lg:col-span-5 lg:border-l lg:border-slate-200/90 lg:pl-5 flex flex-col items-start lg:items-end justify-center gap-2.5">
          @if (effectiveClosingDate(); as targetDate) {
            <div class="w-full flex flex-wrap items-center justify-between lg:justify-end gap-2">
              <span
                class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                [class]="isExpired()
                  ? 'bg-red-100 text-[#DC2626]'
                  : (isCritical()
                    ? 'bg-red-100 text-[#B91C1C]'
                    : (isUrgent() ? 'bg-amber-100 text-[#B45309]' : 'bg-[#EFF6FF] text-[#1D4ED8]'))"
              >
                {{ countdownLabel() }}
              </span>
              <span class="text-[11px] font-semibold text-[#475569]">
                {{ targetDate | date:'dd MMM yyyy · hh:mm a' }}
              </span>
            </div>

            <div class="grid grid-cols-4 gap-2 w-full sm:w-auto" role="timer" aria-live="off">
              @for (unit of countdownUnits(); track unit.label) {
                <div
                  class="sb-flip-tile rounded-xl px-2.5 py-2 text-center min-w-[60px] shadow-sm transition-transform"
                  [class]="isExpired()
                    ? 'bg-[#7F1D1D] text-white'
                    : (isCritical()
                      ? 'bg-[#991B1B] text-white ring-1 ring-red-300'
                      : (isUrgent()
                        ? 'bg-[#14243A] text-white ring-1 ring-amber-400/70'
                        : (unit.label === 'Sec'
                          ? 'bg-[#0F2942] text-white ring-1 ring-[#14B8A6]/60'
                          : 'bg-[#14243A] text-white')))"
                >
                  <div
                    class="text-lg sm:text-xl font-black font-mono tabular-nums leading-none tracking-tight"
                    [class.text-[#5EEAD4]]="!isExpired() && !isCritical() && unit.label === 'Sec'"
                    [class.animate-pulse]="!isExpired() && unit.label === 'Sec'"
                  >
                    {{ unit.value }}
                  </div>
                  <div class="mt-1 text-[9px] font-bold uppercase tracking-widest text-slate-300">
                    {{ unit.label }}
                  </div>
                </div>
              }
            </div>
          } @else {
            <div class="w-full rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-left lg:text-right space-y-0.5">
              <p class="text-[11px] font-extrabold uppercase tracking-wider text-[#16A34A]">
                ● Entries Open Now
              </p>
              <p class="text-xs font-medium text-[#334155]">
                Rolling registration · Submit before category slots fill up
              </p>
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class MaRegistrationCountdownBarComponent implements OnInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);

  readonly closesAt = input<string | null | undefined>(null);
  readonly expiresAt = input<string | null | undefined>(null);
  readonly tournamentClosesAt = input<string | null | undefined>(null);
  readonly tournamentStartDate = input<string | null | undefined>(null);
  readonly tournamentName = input<string>('Badminton Tournament');
  readonly customUrl = input<string | null | undefined>(null);

  readonly closingReached = output<void>();

  protected readonly nowMs = signal(Date.now());
  protected readonly copied = signal(false);
  private intervalId?: ReturnType<typeof setInterval>;
  private emittedExpired = false;

  protected readonly resolvedUrl = computed(() => {
    const custom = this.customUrl()?.trim();
    if (custom) return custom;
    if (isPlatformBrowser(this.platformId)) {
      return window.location.href;
    }
    return 'https://scorebracket.com';
  });

  protected readonly hasExplicitClosingDate = computed(() => {
    return [this.closesAt(), this.expiresAt(), this.tournamentClosesAt()]
      .some((v) => !!v && !Number.isNaN(Date.parse(v)));
  });

  protected readonly effectiveClosingDate = computed<Date | null>(() => {
    const candidates = [this.closesAt(), this.expiresAt(), this.tournamentClosesAt()]
      .filter((v): v is string => !!v && !Number.isNaN(Date.parse(v)))
      .map((v) => new Date(v));
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.getTime() - b.getTime());
      return candidates[0];
    }
    const start = this.tournamentStartDate()?.trim();
    if (start) {
      const parsedStart = new Date(`${start}T09:00:00`);
      if (!Number.isNaN(parsedStart.getTime()) && parsedStart.getTime() > Date.now()) {
        return parsedStart;
      }
    }
    return null;
  });

  protected readonly countdownLabel = computed(() => {
    if (this.isExpired()) return 'Registration Closed';
    if (!this.hasExplicitClosingDate()) return '⏱ Registration Open Until Event Starts';
    return this.isUrgent() ? '⏳ Closing Soon' : '⏱ Registration Closes In';
  });

  protected readonly remainingMs = computed(() => {
    const target = this.effectiveClosingDate();
    if (!target) return Number.POSITIVE_INFINITY;
    return Math.max(0, target.getTime() - this.nowMs());
  });

  protected readonly isExpired = computed(() => {
    const target = this.effectiveClosingDate();
    return !!target && this.remainingMs() <= 0;
  });

  protected readonly isUrgent = computed(() => {
    const ms = this.remainingMs();
    return Number.isFinite(ms) && ms > 0 && ms <= 48 * 60 * 60 * 1000;
  });

  protected readonly isCritical = computed(() => {
    const ms = this.remainingMs();
    return Number.isFinite(ms) && ms > 0 && ms <= 6 * 60 * 60 * 1000;
  });

  protected readonly countdownUnits = computed(() => {
    const totalSec = Math.floor(Math.max(0, this.remainingMs()) / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return [
      { label: 'Days', value: String(days).padStart(2, '0') },
      { label: 'Hrs', value: String(hours).padStart(2, '0') },
      { label: 'Min', value: String(mins).padStart(2, '0') },
      { label: 'Sec', value: String(secs).padStart(2, '0') },
    ];
  });

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.intervalId = setInterval(() => {
        this.nowMs.set(Date.now());
        if (this.isExpired() && !this.emittedExpired) {
          this.emittedExpired = true;
          this.closingReached.emit();
        }
      }, 1000);
    }
  }

  ngOnDestroy(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }

  protected copyLink(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const url = this.resolvedUrl();
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).then(() => {
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 2000);
      });
    }
  }

  protected whatsappShareUrl(): string {
    const msg = `Register now for ${this.tournamentName()} on ScoreBracket: ${this.resolvedUrl()}`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }
}
