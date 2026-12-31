import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';

const ADMIN_NAV = [
  { label: 'Platform Overview', route: '/admin', exact: true },
  { label: 'Organizations', route: '/admin/organizations', exact: false },
  { label: 'Plans & Entitlements', route: '/admin/plans', exact: true },
  { label: 'Marketing Coupons', route: '/admin/coupons', exact: true },
  { label: 'Transactions', route: '/admin/transactions', exact: true },
  { label: 'Audit Logs', route: '/admin/audit', exact: true },
  { label: 'System Health', route: '/admin/health', exact: true },
];

@Component({
  selector: 'app-platform-admin-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TosBrandLogoComponent],
  template: `
    <div class="min-h-screen flex bg-[#F5F7FC] text-[#0F172A]">
      @if (mobileOpen()) {
        <div
          class="fixed inset-0 z-40 bg-[#06182F]/60 lg:hidden"
          (click)="mobileOpen.set(false)"
          aria-hidden="true"
        ></div>
      }

      <aside
        [class]="
          (mobileOpen() ? 'flex ' : 'hidden lg:flex ') +
          'fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#06182F] text-white flex-col border-r border-white/10 shrink-0'
        "
        aria-label="Platform Super Admin Sidebar"
      >
        <div class="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <a routerLink="/admin" class="overflow-hidden">
            <app-tos-brand-logo theme="dark" subtitle="Platform Super Admin" />
          </a>
          <button
            type="button"
            class="lg:hidden h-7 w-7 rounded-md text-slate-300 hover:bg-white/10 text-xs cursor-pointer"
            (click)="mobileOpen.set(false)"
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          @for (item of navItems; track item.route) {
            <a
              [routerLink]="item.route"
              [routerLinkActiveOptions]="{ exact: item.exact }"
              routerLinkActive="bg-gradient-to-r from-[#0755FF] to-[#4F20F5] text-white shadow-sm"
              class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              (click)="mobileOpen.set(false)"
            >
              <span class="h-2 w-2 rounded-full bg-[#00DCE5] shrink-0" aria-hidden="true"></span>
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <div class="p-3 m-3 rounded-xl bg-white/5 border border-white/10 text-xs space-y-1.5">
          <p class="font-semibold text-[#00DCE5]">Strict Security Perimeter</p>
          <p class="text-slate-300 leading-relaxed">
            Every action and support inspection is immutably logged under your Platform Super Admin identity.
          </p>
        </div>
      </aside>

      <div class="flex-1 min-w-0 flex flex-col">
        <header class="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div class="flex items-center gap-3 min-w-0">
            <button
              type="button"
              class="lg:hidden h-9 w-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center cursor-pointer"
              (click)="mobileOpen.set(true)"
              aria-label="Open menu"
            >
              ☰
            </button>
            <div>
              <p class="text-sm font-bold text-[#0F172A]">{{ title() }}</p>
              <p class="text-xs text-[#64748B]">ScoreBracket Global Operations</p>
            </div>
          </div>

          <div class="flex items-center gap-3">
            <span class="hidden sm:inline-flex items-center rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#0755FF]">
              PLATFORM_SUPER_ADMIN
            </span>
            <span class="hidden md:inline text-xs font-medium text-[#334155]">
              {{ auth.user()?.email }}
            </span>
            <button
              type="button"
              class="rounded-md border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
              (click)="logout()"
            >
              Log out
            </button>
          </div>
        </header>

        <main class="flex-1 min-w-0 p-4 sm:p-6 overflow-x-clip">
          <ng-content />
        </main>
      </div>
    </div>
  `,
})
export class PlatformAdminShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly title = input<string>('Platform Overview');
  protected readonly mobileOpen = signal(false);
  protected readonly navItems = ADMIN_NAV;

  protected logout(): void {
    this.auth.logout().subscribe({
      next: () => void this.router.navigateByUrl('/auth/login'),
      error: () => {
        this.auth.clearLocalSession();
        void this.router.navigateByUrl('/auth/login');
      },
    });
  }
}
