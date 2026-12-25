import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { DashboardTournamentItemDto } from '../../core/org/organization-admin.service';

interface HelpShortcut {
  label: string;
  route: string;
}

interface HelpFaq {
  q: string;
  a: string;
}

interface HelpTopic {
  key: string;
  badge: string;
  title: string;
  summary: string;
  steps: string[];
  buttonsGuide: { name: string; desc: string }[];
  faqs: HelpFaq[];
  shortcuts: HelpShortcut[];
}

const DISMISSED_KEY = 'ma_help_dismissed_tips_v1';

@Component({
  selector: 'app-ma-floating-help',
  standalone: true,
  imports: [RouterLink],
  template: `
    <!-- Persistent Floating Help Trigger -->
    <div class="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2 print:hidden">
      @if (open()) {
        <aside
          class="w-[calc(100vw-1.5rem)] sm:w-[400px] max-h-[78dvh] sm:max-h-[80vh] flex flex-col rounded-2xl border border-[#CBD5E1] bg-white shadow-[0_24px_60px_-12px_rgba(20,36,58,0.28)] overflow-hidden ma-animate-enter"
          role="dialog"
          aria-label="Contextual MatchArena Help Assistant"
        >
          <!-- Header -->
          <div class="bg-[#14243A] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-[#5EEAD4]">
                {{ topic().badge }}
              </span>
              <h2 class="text-sm font-extrabold leading-snug">{{ topic().title }}</h2>
            </div>
            <button
              type="button"
              class="h-11 w-11 sm:h-8 sm:w-8 shrink-0 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm cursor-pointer"
              aria-label="Close help drawer"
              (click)="open.set(false)"
            >
              ✕
            </button>
          </div>

          <!-- Body -->
          <div class="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-[#172033]">
            <p class="leading-relaxed text-[#475569]">{{ topic().summary }}</p>

            <!-- Active Tournament Contextual Alert -->
            @if (activeTournament(); as t) {
              <div class="rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] p-3 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">Next Recommended Action</span>
                  <span class="text-[10px] font-bold text-[#14243A]">{{ t.completionPercent }}% Complete</span>
                </div>
                <p class="font-bold text-[#14243A]">{{ t.name }}</p>
                <a
                  [routerLink]="t.nextActionRoute"
                  (click)="open.set(false)"
                  class="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline"
                >
                  {{ t.nextActionLabel }} →
                </a>
              </div>
            }

            <!-- Dismissible Tip Banner -->
            @if (!isTipDismissed(topic().key)) {
              <div class="rounded-xl border border-teal-200 bg-teal-50/70 p-3 flex items-start justify-between gap-2">
                <p class="text-[11px] text-teal-950">
                  <strong>Pro Tip:</strong> Follow the guided checklist below or jump straight to a related workflow using the quick shortcuts.
                </p>
                <button
                  type="button"
                  class="text-[10px] font-bold text-teal-800 hover:underline shrink-0 cursor-pointer"
                  (click)="dismissTip(topic().key)"
                >
                  Dismiss
                </button>
              </div>
            }

            <!-- Step-by-step Instructions -->
            <div class="space-y-1.5">
              <h3 class="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Step-by-Step Guide</h3>
              <ol class="space-y-1.5 list-decimal list-inside text-[#1E293B]">
                @for (step of topic().steps; track step) {
                  <li class="leading-relaxed">{{ step }}</li>
                }
              </ol>
            </div>

            <!-- Important Buttons Explained -->
            <div class="space-y-1.5">
              <h3 class="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Key Actions on This Screen</h3>
              <div class="space-y-1.5">
                @for (b of topic().buttonsGuide; track b.name) {
                  <div class="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2">
                    <p class="font-bold text-[#14243A]">{{ b.name }}</p>
                    <p class="text-[11px] text-[#64748B]">{{ b.desc }}</p>
                  </div>
                }
              </div>
            </div>

            <!-- FAQs -->
            <div class="space-y-1.5">
              <h3 class="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Quick FAQs</h3>
              <div class="space-y-1.5">
                @for (faq of topic().faqs; track faq.q) {
                  <details class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                    <summary class="cursor-pointer font-semibold text-[#14243A]">{{ faq.q }}</summary>
                    <p class="mt-1.5 text-[11px] text-[#475569] leading-relaxed">{{ faq.a }}</p>
                  </details>
                }
              </div>
            </div>

            <!-- Shortcuts -->
            @if (topic().shortcuts.length > 0) {
              <div class="space-y-1.5 pt-1">
                <h3 class="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Quick Shortcuts</h3>
                <div class="flex flex-wrap gap-1.5">
                  @for (sc of topic().shortcuts; track sc.route + sc.label) {
                    <a
                      [routerLink]="sc.route"
                      (click)="open.set(false)"
                      class="rounded-lg border border-[#2563EB]/30 bg-[#EFF6FF] px-2.5 py-1.5 text-[11px] font-bold text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors"
                    >
                      {{ sc.label }} →
                    </a>
                  }
                </div>
              </div>
            }
          </div>
        </aside>
      }

      <button
        type="button"
        class="inline-flex h-11 w-11 sm:h-auto sm:w-auto items-center justify-center gap-2 rounded-full bg-[#14243A] hover:bg-[#2563EB] text-white sm:px-4 sm:py-2.5 text-xs font-extrabold shadow-[0_12px_28px_-6px_rgba(20,36,58,0.45)] border border-white/15 cursor-pointer transition-colors"
        [attr.aria-expanded]="open()"
        aria-label="Open MatchArena Contextual Help Assistant"
        (click)="open.set(!open())"
      >
        <span class="inline-flex h-6 w-6 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-[#14B8A6] text-[#14243A] font-black">?</span>
        <span class="hidden sm:inline">{{ open() ? 'Close Help' : 'Help & Guide' }}</span>
      </button>
    </div>
  `,
})
export class MaFloatingHelpComponent implements OnInit {
  private readonly router = inject(Router);

  readonly activeTournament = input<DashboardTournamentItemDto | null>(null);

  protected readonly open = signal(false);
  protected readonly currentUrl = signal('');
  private readonly dismissed = signal<Record<string, boolean>>({});

  ngOnInit(): void {
    this.currentUrl.set(this.router.url);
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      this.currentUrl.set(e.urlAfterRedirects);
    });
    try {
      const raw = localStorage.getItem(DISMISSED_KEY);
      if (raw) this.dismissed.set(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      // ignore storage errors
    }
  }

  protected isTipDismissed(key: string): boolean {
    return !!this.dismissed()[key];
  }

  protected dismissTip(key: string): void {
    const next = { ...this.dismissed(), [key]: true };
    this.dismissed.set(next);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  protected readonly topic = computed<HelpTopic>(() => {
    const url = this.currentUrl();
    const tid = this.activeTournament()?.id ?? url.match(/\/app\/tournaments\/([0-9a-fA-F-]{36})/)?.[1] ?? '';

    if (url.includes('/draws')) {
      return {
        key: 'draws',
        badge: 'Draw Management Guide',
        title: 'Intelligent Draws & Printable Brackets',
        summary: 'Generate balanced Knockout, Round Robin, or Group + Knockout draws from approved eligible entrants, drag-and-drop slots, and print official A4/A3 PDF draw sheets.',
        steps: [
          'Select your category on the left to inspect Registration Readiness & incomplete doubles warnings.',
          'Optional: Click Auto-Seed Top Contenders in the Seeding tab so top players sit in opposite halves.',
          'Pick Knockout, Round Robin, or Group + Knockout and click Generate Draw (or Blank Bracket for manual placement).',
          'Review BYEs and swap slots before clicking Publish Draw, then download A4/A3 Draw PDF.',
        ],
        buttonsGuide: [
          { name: 'Generate Draw', desc: 'Builds an audited deterministic draw respecting seeds, club separation, and automatic BYEs.' },
          { name: 'Publish Draw', desc: 'Locks the draw and enables match scheduling and live scoring.' },
          { name: 'Download Draw PDF', desc: 'Exports clean print-ready A4 or A3 bracket & fixture PDFs from saved backend data.' },
        ],
        faqs: [
          { q: 'Why is a participant missing from my draw?', a: 'Only APPROVED entries with complete doubles teams appear. Check Pending or Incomplete entries in Readiness.' },
          { q: 'Can I edit a published draw?', a: 'Yes — click Unlock Published Draw with an audit reason. Completed or live matches remain protected.' },
        ],
        shortcuts: tid
          ? [
              { label: 'Review Registrations', route: `/app/tournaments/${tid}/registrations` },
              { label: 'Create Schedule', route: `/app/tournaments/${tid}/scheduling` },
            ]
          : [],
      };
    }

    if (url.includes('/players') || url.includes('/registrations') || url.includes('/check-in') || url.includes('/form-builder')) {
      return {
        key: 'players',
        badge: 'Players & Registration Guide',
        title: 'Smart Categories, Doubles & CSV Import',
        summary: 'Manage Singles, Doubles, and Mixed Doubles participants, validate CSV imports cleanly, approve waitlist promotions, and check in players via QR pass.',
        steps: [
          'Use + Add Player or + Add Doubles Team to manually add athletes or confirmed pairs.',
          'For bulk rosters, click Import CSV, download the exact Sample CSV template, upload, preview errors, and confirm import.',
          'Ensure Mixed Doubles pairs include 1 Male + 1 Female and every minor has guardian consent recorded.',
          'Share your public Registration Link & QR code from the Registrations workspace.',
        ],
        buttonsGuide: [
          { name: 'Download Sample CSV', desc: 'Downloads pre-formatted headers and sample rows for Singles, Doubles, or Mixed Doubles.' },
          { name: 'Edit Team', desc: 'Update doubles/mixed-doubles partner assignments or team name prior to draw publication.' },
        ],
        faqs: [
          { q: 'What happens to invalid or duplicate CSV rows?', a: 'Valid rows import cleanly while invalid/duplicate rows are listed in the preview and downloadable error report CSV.' },
          { q: 'Can incomplete doubles enter a draw?', a: 'No — entries in Seeking Partner status stay out of draws until paired.' },
        ],
        shortcuts: tid
          ? [
              { label: 'Tournament Registrations', route: `/app/tournaments/${tid}/registrations` },
              { label: 'QR Check-In Desk', route: `/app/tournaments/${tid}/check-in` },
              { label: 'Draw Management', route: `/app/tournaments/${tid}/draws` },
            ]
          : [{ label: 'Players Directory', route: '/app/players' }],
      };
    }

    if (url.includes('/scoring') || url.includes('/operations') || url.includes('/umpire') || url.includes('/court-display')) {
      return {
        key: 'scoring',
        badge: 'Scoring & Match Operations Guide',
        title: 'Live BWF Scoring & Score Sheet PDFs',
        summary: 'Run real-time 21-point rally scoring, track shuttle usage, print official blank or completed Score Sheet PDFs, and share read-only spectator links.',
        steps: [
          'Verify player check-in and assign courts in Match Operations or Scheduling.',
          'Download a Blank Score Sheet PDF anytime for court officials, or click Start Scoring to go live.',
          'Tap +1 Point per rally — service box side, interval at 11, and winner progression update automatically.',
          'After completion, download the Completed Score Sheet PDF with final scores and match winner.',
        ],
        buttonsGuide: [
          { name: 'Download Score Sheet PDF', desc: 'Exports printable A4 badminton scoring grid (blank before match, filled after scoring).' },
          { name: 'Undo Point', desc: 'Safely reverses the latest scoring command with optimistic concurrency protection.' },
        ],
        faqs: [
          { q: 'Can spectators alter scores via the public live link?', a: 'No. Public live scoring links are strictly read-only and hide private emails/phones.' },
        ],
        shortcuts: tid
          ? [
              { label: 'Match Command Center', route: `/app/tournaments/${tid}/operations` },
              { label: 'Live Scoring Console', route: '/app/scoring' },
              { label: 'Publish Results', route: `/app/tournaments/${tid}/results` },
            ]
          : [{ label: 'Live Scoring Console', route: '/app/scoring' }],
      };
    }

    if (url.includes('/scheduling') || url.includes('/venues')) {
      return {
        key: 'scheduling',
        badge: 'Scheduling & Venues Guide',
        title: 'Court Allocation & Conflict-Free Timing',
        summary: 'Configure venues and courts, run automatic rest-window scheduling, drag matches to alternate court slots, and publish court assignments.',
        steps: [
          'Add your venue and court count in Venues & Courts.',
          'Open Scheduling, select start windows and rest buffers, then run Auto-Schedule.',
          'Publish the schedule so players see match timings and court numbers.',
        ],
        buttonsGuide: [
          { name: 'Auto-Schedule Matches', desc: 'Assigns courts without double-booking players or courts.' },
        ],
        faqs: [
          { q: 'How are rest times protected?', a: 'Database exclusion locks and scheduler buffers prevent back-to-back player overlap.' },
        ],
        shortcuts: [
          { label: 'Venues & Courts', route: '/app/venues' },
          ...(tid ? [{ label: 'Match Operations', route: `/app/tournaments/${tid}/operations` }] : []),
        ],
      };
    }

    if (url.includes('/results') || url.includes('/certificates')) {
      return {
        key: 'certificates',
        badge: 'Results & Certificates Guide',
        title: 'Standings Finalization & Branded PDF Certificates',
        summary: 'Verify category podium standings, pick Winner/Runner-Up/Participation templates, customize logos & signatures, and download bulk ZIP or individual verified PDFs.',
        steps: [
          'Confirm all category matches are completed and finalize podium standings.',
          'Choose distinct templates for Winner, Runner-Up, and Participation certificates.',
          'Click Save Branded Template, preview the A4 layout, and issue certificates.',
        ],
        buttonsGuide: [
          { name: 'Issue Podium Certificates', desc: 'Generates verifiable QR-coded PDFs for Gold, Silver, Bronze & participants.' },
          { name: 'Download Bulk ZIP', desc: 'Downloads all issued PDF certificates together in one archive.' },
        ],
        faqs: [
          { q: 'How does certificate verification work?', a: 'Every PDF carries a unique verification code & QR URL linking to the public /verify/ page.' },
        ],
        shortcuts: tid
          ? [
              { label: 'Results & Standings', route: `/app/tournaments/${tid}/results` },
              { label: 'Certificate Studio', route: `/app/tournaments/${tid}/certificates` },
            ]
          : [],
      };
    }

    return {
      key: 'dashboard',
      badge: 'Organizer Assistant',
      title: 'MatchArena Quick Start & Tournament Lifecycle',
      summary: 'Follow the 12-step guided workflow in your left sidebar to launch badminton tournaments effortlessly from creation through certificates.',
      steps: [
        'Click + Create Tournament to launch the 8-step guided tournament wizard.',
        'Configure Singles, Doubles, or Mixed Doubles categories and custom registration forms.',
        'Share the generated public registration link & QR code, approve players, and generate draws.',
        'Schedule courts, run live BWF scoring, finalize results, and issue verified PDF certificates.',
      ],
      buttonsGuide: [
        { name: 'Create Tournament', desc: 'Opens the 8-step guided setup wizard with automatic draft saving.' },
        { name: 'Guided Workflow (Sidebar)', desc: 'Shows what step is completed vs what requires your action next.' },
      ],
      faqs: [
        { q: 'How do I organize free or 45+ Weight Runner events?', a: 'Set entry fee to ₹0 on any category, and choose the Weight Runner (Age > 45) preset in Categories.' },
        { q: 'How do I quickly search anywhere?', a: 'Press Ctrl+K / ⌘K or use the top search bar to jump to any tournament, player, or member.' },
      ],
      shortcuts: [
        { label: 'Create Tournament', route: '/app/tournaments/new' },
        { label: 'My Tournaments', route: '/app/tournaments' },
        { label: 'Players Directory', route: '/app/players' },
        { label: 'Live Scoring', route: '/app/scoring' },
      ],
    };
  });
}
