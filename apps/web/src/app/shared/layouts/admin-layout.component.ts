import { isPlatformBrowser } from '@angular/common';
import { Component, computed, effect, HostListener, inject, input, OnDestroy, OnInit, output, PLATFORM_ID, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import {
  DashboardTournamentItemDto,
  OrganizationAdminService,
  SearchHitDto,
} from '../../core/org/organization-admin.service';
import { TournamentWorkflowStateService } from '../../core/tournaments/tournament-workflow-state.service';
import { MaFloatingHelpComponent } from '../ui/ma-floating-help.component';
import { MaSportBadgeComponent } from '../ui/ma-sport-badge.component';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';
import { TosModalShellComponent } from '../ui/tos-modal.component';

export type NavSection = 'main' | 'tournament' | 'organization' | 'billing';

export interface AdminNavItem {
  id: string;
  label: string;
  route: string;
  icon?: string;
  section?: NavSection;
  permission?: string;
  badge?: string;
  comingSoon?: boolean;
}

export interface WorkflowStepItem {
  number: number;
  label: string;
  route: string;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'ACTION_REQUIRED' | 'WAITING' | 'NOT_STARTED';
  description?: string;
  blockedReason?: string;
}

export const DEFAULT_ADMIN_NAV: AdminNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', route: '/app/dashboard', icon: '📊', section: 'main' },
  { id: 'tournaments', label: 'My Tournaments', route: '/app/tournaments', icon: '🏆', section: 'main' },
  { id: 'players', label: 'Players', route: '/app/players', icon: '🏸', section: 'main' },
  { id: 'scoring', label: 'Live Scoring', route: '/app/scoring', icon: '📡', section: 'main' },
  { id: 'venues', label: 'Venues & Courts', route: '/app/venues', icon: '🏟', section: 'organization' },
  { id: 'organizations', label: 'Organization Profile', route: '/app/organizations', icon: '🏢', section: 'organization' },
  { id: 'team', label: 'Members & Roles', route: '/app/team', icon: '👥', section: 'organization', permission: 'org.manage' },
  { id: 'analytics', label: 'Reports & Analytics', route: '/app/analytics', icon: '📈', section: 'organization' },
  { id: 'payments', label: 'Payments & Billing', route: '/app/payments', icon: '💳', section: 'billing', permission: 'finance.view' },
  { id: 'plans', label: 'Subscription & Plans', route: '/app/billing/plans', icon: '💎', section: 'billing' },
  { id: 'notifications', label: 'Notifications', route: '/app/notifications', icon: '🔔', section: 'billing' },
  { id: 'settings', label: 'Settings', route: '/app/settings', icon: '⚙', section: 'billing', permission: 'org.manage' },
];

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TosBrandLogoComponent,
    TosModalShellComponent,
    MaSportBadgeComponent,
    MaFloatingHelpComponent,
  ],
  template: `
    <div class="min-h-dvh flex bg-[#F5F7FA] text-[#172033]">
      @if (mobileDrawerOpen()) {
        <div
          class="fixed inset-0 z-40 bg-[#14243A]/60 backdrop-blur-[1px] lg:hidden"
          (click)="mobileDrawerOpen.set(false)"
          aria-hidden="true"
        ></div>
      }

      <!-- Sidebar -->
      <aside
        [class]="
          (mobileDrawerOpen() ? 'flex translate-x-0 ' : 'hidden lg:flex ') +
          'fixed lg:sticky top-0 left-0 z-50 h-dvh pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] bg-[#14243A] text-white flex-col border-r border-white/10 transition-all duration-200 shrink-0 max-w-[85vw]'
        "
        [style.width.px]="collapsed() ? 76 : 268"
        aria-label="Workspace sidebar"
      >
        <div class="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
          <a routerLink="/app/dashboard" class="overflow-hidden" (click)="mobileDrawerOpen.set(false)">
            <app-tos-brand-logo theme="dark" [showWordmark]="!collapsed()" subtitle="Badminton Organizer" />
          </a>
          <button
            type="button"
            class="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 cursor-pointer text-xs"
            [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
            (click)="collapsed.set(!collapsed())"
          >
            {{ collapsed() ? '»' : '«' }}
          </button>
          <button
            type="button"
            class="lg:hidden h-11 w-11 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer text-sm flex"
            aria-label="Close navigation drawer"
            (click)="mobileDrawerOpen.set(false)"
          >
            ✕
          </button>
        </div>

        <nav class="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          @for (group of navGroups(); track group.key) {
            <div class="space-y-1">
              @if (!collapsed() && group.title) {
                <p class="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {{ group.title }}
                </p>
              }
              @for (item of group.items; track item.id) {
                @if (item.comingSoon) {
                  <div
                    class="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-400/75 cursor-not-allowed select-none"
                    aria-disabled="true"
                  >
                    <span class="flex items-center gap-2.5 min-w-0">
                      <span class="text-sm shrink-0" aria-hidden="true">{{ item.icon || '•' }}</span>
                      @if (!collapsed()) {
                        <span class="truncate">{{ item.label }}</span>
                      }
                    </span>
                    @if (!collapsed() && item.badge) {
                      <span class="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 shrink-0">
                        {{ item.badge }}
                      </span>
                    }
                  </div>
                } @else {
                  <a
                    [routerLink]="item.route"
                    routerLinkActive="bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-sm"
                    class="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                    (click)="mobileDrawerOpen.set(false)"
                  >
                    <span class="flex items-center gap-2.5 min-w-0">
                      <span class="text-sm shrink-0" aria-hidden="true">{{ item.icon || '•' }}</span>
                      @if (!collapsed()) {
                        <span class="truncate">{{ item.label }}</span>
                      }
                    </span>
                    @if (!collapsed() && item.badge) {
                      <span class="rounded bg-[#2563EB]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#5EEAD4] shrink-0">
                        {{ item.badge }}
                      </span>
                    }
                  </a>
                }
              }
            </div>
          }

          <!-- Guided 14-Stage Tournament Workflow (Synchronized live via TournamentWorkflowStateService) -->
          @if (!collapsed() && activeWorkflowTournament(); as wt) {
            <div class="rounded-xl border border-white/15 bg-white/5 p-3 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#5EEAD4]">
                  <span class="h-1.5 w-1.5 rounded-full bg-[#14B8A6] motion-safe:animate-pulse"></span>
                  Guided Workflow
                </span>
                <span class="text-[10px] font-extrabold text-white tabular-nums transition-all duration-300">{{ wt.completionPercent }}%</span>
              </div>
              <p class="text-xs font-bold text-white truncate" [title]="wt.name">{{ wt.name }}</p>
              <div class="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  class="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#14B8A6] transition-all duration-500 ease-out"
                  [style.width.%]="wt.completionPercent"
                ></div>
              </div>

              <a
                [routerLink]="wt.nextActionRoute"
                class="block rounded-lg bg-[#2563EB]/90 hover:bg-[#2563EB] px-2.5 py-2 text-[11px] font-semibold text-white transition-all shadow-sm"
                (click)="mobileDrawerOpen.set(false)"
              >
                <span class="block text-[9px] uppercase tracking-wider text-blue-100/90">Next Recommended Action</span>
                <span>{{ wt.nextActionLabel }} →</span>
              </a>

              <ul class="space-y-1 pt-1 max-h-64 overflow-y-auto pr-1">
                @for (step of workflowSteps(); track step.number) {
                  <li class="relative">
                    <a
                      [routerLink]="step.route"
                      routerLinkActive="bg-white/15 text-white font-semibold"
                      [title]="step.blockedReason || step.description || step.label"
                      class="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                      (click)="mobileDrawerOpen.set(false)"
                    >
                      <span class="flex items-center gap-2 min-w-0">
                        <span
                          class="h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 transition-transform duration-300"
                          [class]="
                            step.status === 'COMPLETED'
                              ? 'bg-[#16A34A] text-white'
                              : step.status === 'ACTION_REQUIRED'
                                ? 'bg-[#F59E0B] text-black motion-safe:ring-2 motion-safe:ring-amber-300/60'
                                : step.status === 'IN_PROGRESS'
                                  ? 'bg-[#2563EB] text-white motion-safe:ring-2 motion-safe:ring-blue-400/50'
                                  : 'bg-white/15 text-slate-300'
                          "
                        >
                          {{ step.status === 'COMPLETED' ? '✓' : step.number }}
                        </span>
                        <span class="truncate">{{ step.label }}</span>
                      </span>
                      @if (step.status === 'ACTION_REQUIRED') {
                        <span class="text-[9px] font-bold text-[#FBBF24] shrink-0">Action</span>
                      } @else if (step.status === 'IN_PROGRESS') {
                        <span class="text-[9px] font-bold text-[#60A5FA] shrink-0">Live</span>
                      } @else if (step.status === 'WAITING') {
                        <span class="text-[9px] text-slate-400 shrink-0">Wait</span>
                      }
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
        </nav>

        @if (!collapsed()) {
          <div class="p-3 m-3 rounded-xl bg-white/5 border border-white/10 text-xs space-y-2 shrink-0">
            <app-ma-sport-badge variant="dark" [showTagline]="true" />
            <p class="text-[11px] text-slate-300 leading-relaxed">
              Manage brackets, courts, live scoring &amp; branded certificates.
            </p>
            <a routerLink="/app/billing/plans" (click)="mobileDrawerOpen.set(false)" class="inline-block text-[#5EEAD4] font-semibold hover:underline py-1">
              Subscription &amp; Plans →
            </a>
            <!-- Mobile-accessible quick workspace search & logout so small screens are never locked out -->
            <div class="sm:hidden pt-2 mt-1 border-t border-white/10 grid grid-cols-2 gap-2">
              <button
                type="button"
                class="min-h-[44px] rounded-lg bg-white/10 hover:bg-white/20 px-2.5 text-xs font-semibold text-white cursor-pointer"
                (click)="mobileDrawerOpen.set(false); openSearch()"
              >
                🔍 Search
              </button>
              <button
                type="button"
                class="min-h-[44px] rounded-lg bg-red-500/20 border border-red-400/30 hover:bg-red-500/30 px-2.5 text-xs font-semibold text-red-100 cursor-pointer"
                (click)="mobileDrawerOpen.set(false); onLogout()"
              >
                Log out
              </button>
            </div>
          </div>
        }
      </aside>

      <!-- Main column -->
      <div class="flex-1 min-w-0 flex flex-col">
        <header class="sticky top-0 z-30 min-h-16 pt-[env(safe-area-inset-top)] bg-white border-b border-[#E2E8F0] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              class="lg:hidden h-11 w-11 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#172033] cursor-pointer shrink-0 hover:bg-[#F8FAFC]"
              aria-label="Open navigation drawer"
              (click)="mobileDrawerOpen.set(true)"
            >
              ☰
            </button>
            <div class="min-w-0">
              <p class="text-sm font-bold text-[#14243A] truncate">{{ headerTitle() }}</p>
              <a routerLink="/app/organizations" class="text-xs text-[#64748B] hover:text-[#2563EB] truncate block">
                {{ orgName() }} ▾
              </a>
            </div>
          </div>

          <div class="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              class="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B] hover:border-slate-300 cursor-pointer"
              (click)="openSearch()"
            >
              <span>Search members, tournaments...</span>
              <kbd class="rounded bg-white px-1.5 py-0.5 text-[10px] border border-[#E2E8F0] font-mono">⌘K</kbd>
            </button>

            <a
              routerLink="/app/notifications"
              class="relative h-11 w-11 lg:h-9 lg:w-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-sm hover:bg-[#F8FAFC]"
              aria-label="Notifications"
            >
              🔔
              @if (unreadCount() > 0) {
                <span
                  class="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center"
                >
                  {{ unreadCount() > 9 ? '9+' : unreadCount() }}
                </span>
              }
            </a>

            <div class="flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
              <div class="h-8 w-8 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {{ userInitials() }}
              </div>
              <div class="hidden md:block leading-tight">
                <p class="text-xs font-semibold text-[#172033]">{{ userName() }}</p>
                <p class="text-[11px] text-[#64748B]">{{ userRole() }}</p>
              </div>
              <button
                type="button"
                class="hidden sm:inline-flex ml-1 rounded-md border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033] cursor-pointer"
                (click)="onLogout()"
              >
                Log out
              </button>
            </div>
          </div>
        </header>

        <main class="flex-1 min-w-0 px-3 py-4 pb-20 sm:p-6 lg:pb-6 overflow-x-clip">
          <ng-content />
          <router-outlet />
        </main>
      </div>
    </div>

    <app-ma-floating-help [activeTournament]="activeWorkflowTournament()" />

    <app-tos-modal-shell
      [open]="searchOpen()"
      title="Search Workspace"
      subtitle="Search active organization members, settings, tournaments, and players"
      (closed)="searchOpen.set(false)"
    >
      <div class="space-y-4">
        <input
          type="search"
          class="tos-input"
          placeholder="Type name, email, or module..."
          [(ngModel)]="searchQuery"
          (ngModelChange)="runSearch($event)"
          aria-label="Global workspace search input"
        />

        @if (searchLoading()) {
          <p class="text-xs text-[#64748B]">Searching workspace...</p>
        } @else if (searchHits().length === 0) {
          <p class="text-xs text-[#64748B]">No matching records in the active organization.</p>
        } @else {
          <ul class="divide-y divide-[#E2E8F0] max-h-72 overflow-y-auto">
            @for (hit of searchHits(); track hit.id + hit.type) {
              <li>
                <button
                  type="button"
                  class="w-full text-left py-2.5 px-2 rounded-lg hover:bg-[#F8FAFC] flex items-center justify-between gap-3 cursor-pointer"
                  (click)="navigateHit(hit.route)"
                >
                  <div class="min-w-0">
                    <p class="text-sm font-semibold text-[#172033] truncate">{{ hit.title }}</p>
                    @if (hit.subtitle) {
                      <p class="text-xs text-[#64748B] truncate">{{ hit.subtitle }}</p>
                    }
                  </div>
                  <span class="text-[10px] font-semibold uppercase tracking-wide rounded bg-[#EFF6FF] text-[#2563EB] px-2 py-0.5 shrink-0">
                    {{ hit.type }}
                  </span>
                </button>
              </li>
            }
          </ul>
        }
      </div>
    </app-tos-modal-shell>
  `,
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly orgAdmin = inject(OrganizationAdminService);
  private readonly workflowState = inject(TournamentWorkflowStateService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  readonly navItems = input<AdminNavItem[]>(DEFAULT_ADMIN_NAV);
  readonly headerTitle = input<string>('Dashboard');
  readonly orgName = input<string>('Organization Workspace');
  readonly userName = input<string>('Organizer');
  readonly userRole = input<string>('Organization Admin');
  readonly userInitials = input<string>('MA');
  readonly unreadCount = input<number>(0);

  readonly searchTriggered = output<void>();

  protected readonly collapsed = signal(false);
  protected readonly mobileDrawerOpen = signal(false);
  protected readonly searchOpen = signal(false);
  protected readonly searchLoading = signal(false);
  protected readonly searchHits = signal<SearchHitDto[]>([]);
  protected readonly orgTournaments = this.workflowState.orgTournaments;
  protected readonly routeTournamentId = signal<string | null>(null);
  protected searchQuery = '';

  constructor() {
    effect(() => {
      const orgId = this.auth.activeOrganization()?.id;
      if (orgId) {
        this.workflowState.ensureLoaded(orgId);
      }
    });
    effect(() => {
      const drawerOpen = this.mobileDrawerOpen();
      if (isPlatformBrowser(this.platformId)) {
        document.body.style.overflow = drawerOpen ? 'hidden' : '';
      }
    });
  }

  ngOnDestroy(): void {
    if (isPlatformBrowser(this.platformId)) {
      document.body.style.overflow = '';
    }
  }

  ngOnInit(): void {
    this.syncRouteTournamentId(this.router.url);
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      this.syncRouteTournamentId(e.urlAfterRedirects);
      this.workflowState.ensureLoaded();
    });
  }

  private syncRouteTournamentId(url: string): void {
    const m = url.match(/\/app\/tournaments\/([0-9a-fA-F-]{36})/);
    this.routeTournamentId.set(m ? m[1] : null);
  }

  protected readonly navGroups = computed(() => {
    const items = this.navItems().filter((i) => !i.permission || this.auth.hasPermission(i.permission));
    const hasSections = items.some((i) => !!i.section);
    if (!hasSections) {
      return [{ key: 'default', title: '', items }];
    }
    const defs: { key: NavSection; title: string }[] = [
      { key: 'main', title: 'Main Navigation' },
      { key: 'organization', title: 'Organization Management' },
      { key: 'billing', title: 'Account & Billing' },
    ];
    return defs
      .map((d) => ({
        key: d.key,
        title: d.title,
        items: items.filter((i) => (i.section ?? 'main') === d.key),
      }))
      .filter((g) => g.items.length > 0);
  });

  protected readonly activeWorkflowTournament = computed<DashboardTournamentItemDto | null>(() => {
    const list = this.orgTournaments();
    if (list.length === 0) return null;
    const rid = this.routeTournamentId();
    if (rid) {
      return list.find((t) => t.id === rid) ?? list[0];
    }
    return list[0];
  });

  protected readonly workflowSteps = computed<WorkflowStepItem[]>(() => {
    const t = this.activeWorkflowTournament();
    if (!t) return [];
    const tid = t.id;
    const isPublished = t.status !== 'DRAFT';
    const hasCats = t.categoryCount > 0;
    const hasFormFields = (t.formFieldCount ?? 0) > 0;
    const regOpened = t.status === 'REGISTRATION_OPEN' || t.status === 'REGISTRATION_CLOSED' || t.status === 'CHECK_IN_OPEN' || t.status === 'DRAW_PUBLISHED' || t.status === 'SCHEDULED' || t.status === 'IN_PROGRESS' || t.status === 'COMPLETED';
    const hasRegs = t.registeredCount > 0;
    const checkInEnabled = t.checkInEnabled !== false;
    const hasCheckIn = t.checkedInCount > 0;
    const hasDraw = t.drawCount > 0;
    const hasSched = t.scheduledCount > 0;
    const scoringActive = t.liveMatchesCount > 0 || t.completedMatchesCount > 0;
    const allMatchesDone = t.matchesCount > 0 && t.completedMatchesCount >= t.matchesCount;
    const isCompleted = t.status === 'COMPLETED';
    const hasCerts = t.certificatesCount > 0;

    const raw: Omit<WorkflowStepItem, 'number'>[] = [
      { label: 'Create Tournament', route: `/app/tournaments/${tid}/wizard`, status: 'COMPLETED', description: 'Tournament basics created' },
      { label: 'Sports & Categories', route: `/app/tournaments/${tid}/categories`, status: hasCats ? 'COMPLETED' : 'ACTION_REQUIRED', description: 'Define competition events' },
      { label: 'Rules & Eligibility', route: `/app/tournaments/${tid}/staff-rules`, status: hasCats ? 'COMPLETED' : 'WAITING', description: 'Scoring preset & entry limits' },
      { label: 'Configure Registration', route: `/app/tournaments/${tid}/form-builder`, status: hasFormFields || isPublished ? 'COMPLETED' : hasCats ? 'IN_PROGRESS' : 'WAITING', description: 'Registration fields & rules' },
      { label: 'Publish Registration', route: `/app/tournaments/${tid}/overview`, status: regOpened ? 'COMPLETED' : isPublished ? 'ACTION_REQUIRED' : 'WAITING', description: 'Open public link & QR registration' },
      { label: 'Review & Approve', route: `/app/tournaments/${tid}/registrations`, status: t.pendingCount > 0 ? 'ACTION_REQUIRED' : hasRegs ? 'COMPLETED' : regOpened ? 'IN_PROGRESS' : 'WAITING', description: 'Verify players & approve entries' },
      { label: 'Generate Draws', route: `/app/tournaments/${tid}/draws`, status: hasDraw ? 'COMPLETED' : hasRegs ? 'ACTION_REQUIRED' : 'WAITING', description: 'Create & publish brackets' },
      { label: 'Create Schedule', route: `/app/tournaments/${tid}/scheduling`, status: hasSched ? 'COMPLETED' : hasDraw ? 'ACTION_REQUIRED' : 'WAITING', description: 'Allocate courts & match slots' },
      ...(checkInEnabled ? [{
        label: 'Manage Check-In',
        route: `/app/tournaments/${tid}/check-in`,
        status: (hasCheckIn ? 'COMPLETED' : hasSched || hasRegs ? 'IN_PROGRESS' : 'WAITING') as WorkflowStepItem['status'],
        description: 'Optional QR venue attendance check-in',
      }] : []),
      { label: 'Start Matches & Score', route: `/app/tournaments/${tid}/operations`, status: scoringActive ? 'COMPLETED' : hasSched ? 'ACTION_REQUIRED' : 'WAITING', description: 'Call matches & assign umpires' },
      { label: 'Live Scoring', route: '/app/scoring', status: allMatchesDone ? 'COMPLETED' : scoringActive ? 'IN_PROGRESS' : hasSched ? 'NOT_STARTED' : 'WAITING', description: 'Real-time match scoring' },
      { label: 'Results & Standings', route: `/app/tournaments/${tid}/results`, status: isCompleted ? 'COMPLETED' : allMatchesDone ? 'ACTION_REQUIRED' : 'WAITING', description: 'Finalize podium & rankings' },
      { label: 'Certificates', route: `/app/tournaments/${tid}/certificates`, status: hasCerts ? 'COMPLETED' : isCompleted ? 'ACTION_REQUIRED' : 'WAITING', description: 'Generate & issue player certificates' },
      { label: 'Close Tournament', route: `/app/tournaments/${tid}/overview`, status: isCompleted && hasCerts ? 'COMPLETED' : isCompleted ? 'IN_PROGRESS' : 'WAITING', description: 'Complete & archive tournament' },
    ];
    return raw.map((step, i) => ({ ...step, number: i + 1 }));
  });

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.openSearch();
    }
  }

  protected openSearch(): void {
    this.searchTriggered.emit();
    this.searchOpen.set(true);
    this.runSearch(this.searchQuery);
  }

  protected runSearch(q: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) return;
    this.searchLoading.set(true);
    this.orgAdmin.searchWorkspace(orgId, q).subscribe({
      next: (hits) => {
        this.searchHits.set(hits);
        this.searchLoading.set(false);
      },
      error: () => this.searchLoading.set(false),
    });
  }

  protected navigateHit(route: string): void {
    this.searchOpen.set(false);
    void this.router.navigateByUrl(route);
  }

  protected onLogout(): void {
    this.auth.logout().subscribe({
      next: () => void this.router.navigateByUrl('/auth/login'),
      error: () => {
        this.auth.clearLocalSession();
        void this.router.navigateByUrl('/auth/login');
      },
    });
  }
}
