import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { MaAuthShellComponent } from '../../shared/layouts/ma-auth-shell.component';
import { TosBrandLogoComponent } from '../../shared/ui/tos-brand-logo.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';

@Component({
  selector: 'app-auth-status-page',
  standalone: true,
  imports: [RouterLink, MaAuthShellComponent, TosBrandLogoComponent, TosStatePanelComponent],
  template: `
    <app-ma-auth-shell
      [headline]="mode() === 'expired' ? 'Session Timed' : 'Protected'"
      [accentHeadline]="mode() === 'expired' ? 'Out.' : 'Workspace.'"
      description="Your tournament data remains safely isolated inside your active organization workspace."
    >
      <div class="w-full max-w-md rounded-2xl bg-white p-7 sm:p-8 shadow-2xl border border-slate-100 space-y-5 text-center">
        <a routerLink="/" class="inline-block"><app-tos-brand-logo theme="light" /></a>
        <app-tos-state-panel
          [kind]="mode() === 'expired' ? 'warning' : 'error'"
          [title]="mode() === 'expired' ? 'Session Expired' : 'Access Denied (403)'"
          [description]="
            mode() === 'expired'
              ? 'Your session has expired or was signed out. Please log in again to continue.'
              : 'You do not have permission to access this organization or resource.'
          "
        />
        <div class="flex justify-center gap-3">
          <a routerLink="/auth/login" class="tos-btn-primary">Log in →</a>
          <a routerLink="/" class="tos-btn-secondary">Back to Home</a>
        </div>
      </div>
    </app-ma-auth-shell>
  `,
})
export class AuthStatusPage {
  private readonly route = inject(ActivatedRoute);
  private readonly modeData = toSignal(
    this.route.data.pipe(map((d) => (d['mode'] as 'expired' | 'unauthorized') || 'expired')),
    { initialValue: 'expired' as const },
  );
  protected readonly mode = computed(() => this.modeData());
}
