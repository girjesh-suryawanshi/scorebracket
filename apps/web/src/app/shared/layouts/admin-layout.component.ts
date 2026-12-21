import { Component, HostListener, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { OrganizationAdminService, SearchHitDto } from '../../core/org/organization-admin.service';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';
import { TosModalShellComponent } from '../ui/tos-modal.component';

export interface AdminNavItem {
  id: string;
  label: string;
  route: string;
  badge?: string;
  comingSoon?: boolean;
}

export const DEFAULT_ADMIN_NAV: AdminNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', route: '/app/dashboard' },
  { id: 'organizations', label: 'My Organizations', route: '/app/organizations' },
  { id: 'tournaments', label: 'Tournaments', route: '/app/tournaments' },
  { id: 'players', label: 'Players', route: '/app/players' },
  { id: 'venues', label: 'Venues & Courts', route: '/app/venues' },
  { id: 'scoring', label: 'Live Scoring', route: '/app/scoring' },
  { id: 'payments', label: 'Payments & Billing', route: '/app/payments' },
  { id: 'analytics', label: 'Analytics & Reports', route: '/app/analytics' },
  { id: 'team', label: 'Team & Roles', route: '/app/team' },
  { id: 'notifications', label: 'Notifications', route: '/app/notifications' },
  { id: 'settings', label: 'Settings', route: '/app/settings' },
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
  ],
  template: `
    <div class="min-h-screen flex bg-[#F5F7FC] text-[#0F172A]">
      <!-- Mobile drawer backdrop -->
      @if (mobileDrawerOpen()) {
        <div
          class="fixed inset-0 z-40 bg-[#06182F]/60 lg:hidden"
          (click)="mobileDrawerOpen.set(false)"
          aria-hidden="true"
        ></div>
      }

      <!-- Sidebar (hidden on mobile unless drawer open; fixed sticky 256/72px on desktop) -->
      <aside
        [class]="
          (mobileDrawerOpen() ? 'flex translate-x-0 ' : 'hidden lg:flex ') +
          'fixed lg:sticky top-0 left-0 z-50 h-screen bg-[#06182F] text-white flex-col border-r border-white/10 transition-all duration-200 shrink-0'
        "
        [style.width.px]="collapsed() ? 72 : 256"
        aria-label="Workspace sidebar"
      >
        <div class="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <a routerLink="/app/dashboard" class="overflow-hidden">
            <app-tos-brand-logo theme="dark" [showWordmark]="!collapsed()" subtitle="Sports Tournament Management" />
          </a>
          <button
            type="button"
            class="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 cursor-pointer text-xs"
            [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
            (click)="collapsed.set(!collapsed())"
          >
            {{ collapsed() ? '»' : '«' }}
          </button>
          <button
            type="button"
            class="lg:hidden h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 cursor-pointer text-xs flex"
            aria-label="Close navigation drawer"
            (click)="mobileDrawerOpen.set(false)"
          >
            ✕
          </button>
        </div>

        <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          @for (item of navItems(); track item.id) {
            @if (item.comingSoon) {
              <div
                class="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400/75 cursor-not-allowed select-none"
                aria-disabled="true"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span class="h-2 w-2 rounded-full bg-slate-500 shrink-0" aria-hidden="true"></span>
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
                routerLinkActive="bg-gradient-to-r from-[#0755FF] to-[#4F20F5] text-white shadow-sm"
                class="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                (click)="mobileDrawerOpen.set(false)"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span class="h-2 w-2 rounded-full bg-[#00DCE5] shrink-0" aria-hidden="true"></span>
                  @if (!collapsed()) {
                    <span class="truncate">{{ item.label }}</span>
                  }
                </span>
                @if (!collapsed() && item.badge) {
                  <span class="rounded bg-[#0755FF]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#00DCE5] shrink-0">
                    {{ item.badge }}
                  </span>
                }
              </a>
            }
          }
        </nav>

        @if (!collapsed()) {
          <div class="p-3 m-3 rounded-xl bg-white/5 border border-white/10 text-xs space-y-2">
            <p class="font-semibold text-white">TournamentOS Workspace</p>
            <p class="text-slate-300 leading-relaxed">Manage brackets, courts, and live scoring in one place.</p>
            <a routerLink="/app/billing/plans" class="inline-block text-[#00DCE5] font-semibold hover:underline">
              Subscription &amp; Plans →
            </a>
          </div>
        }
      </aside>

      <!-- Main column -->
      <div class="flex-1 min-w-0 flex flex-col">
        <!-- Header (64px) -->
        <header class="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div class="flex items-center gap-3 min-w-0">
            <button
              type="button"
              class="lg:hidden h-9 w-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer shrink-0"
              aria-label="Open navigation drawer"
              (click)="mobileDrawerOpen.set(true)"
            >
              ☰
            </button>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-[#0F172A] truncate">{{ headerTitle() }}</p>
              <a routerLink="/app/organizations" class="text-xs text-[#64748B] hover:text-[#0755FF] truncate block">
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
              class="relative h-9 w-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-sm hover:bg-[#F8FAFC]"
              aria-label="Notifications"
            >
              🔔
              @if (unreadCount() > 0) {
                <span
                  class="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center"
                >
                  {{ unreadCount() > 9 ? '9+' : unreadCount() }}
                </span>
              }
            </a>

            <div class="flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
              <div class="h-8 w-8 rounded-full bg-[#0755FF] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {{ userInitials() }}
              </div>
              <div class="hidden md:block leading-tight">
                <p class="text-xs font-semibold text-[#0F172A]">{{ userName() }}</p>
                <p class="text-[11px] text-[#64748B]">{{ userRole() }}</p>
              </div>
              <button
                type="button"
                class="hidden sm:inline-flex ml-1 rounded-md border border-[#E2E8F0] px-2 py-1 text-[11px] font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
                (click)="onLogout()"
              >
                Log out
              </button>
            </div>
          </div>
        </header>

        <main class="flex-1 min-w-0 p-4 sm:p-6 overflow-x-clip">
          <ng-content />
          <router-outlet />
        </main>
      </div>
    </div>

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
                    <p class="text-sm font-semibold text-[#0F172A] truncate">{{ hit.title }}</p>
                    @if (hit.subtitle) {
                      <p class="text-xs text-[#64748B] truncate">{{ hit.subtitle }}</p>
                    }
                  </div>
                  <span class="text-[10px] font-semibold uppercase tracking-wide rounded bg-[#EFF6FF] text-[#0755FF] px-2 py-0.5 shrink-0">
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
export class AdminLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly orgAdmin = inject(OrganizationAdminService);
  private readonly router = inject(Router);

  readonly navItems = input<AdminNavItem[]>(DEFAULT_ADMIN_NAV);
  readonly headerTitle = input<string>('Dashboard');
  readonly orgName = input<string>('Organization Workspace');
  readonly userName = input<string>('Organizer');
  readonly userRole = input<string>('Organization Admin');
  readonly userInitials = input<string>('TO');
  readonly unreadCount = input<number>(0);

  readonly searchTriggered = output<void>();

  protected readonly collapsed = signal(false);
  protected readonly mobileDrawerOpen = signal(false);
  protected readonly searchOpen = signal(false);
  protected readonly searchLoading = signal(false);
  protected readonly searchHits = signal<SearchHitDto[]>([]);
  protected searchQuery = '';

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
    if (!orgId) {
      return;
    }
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
