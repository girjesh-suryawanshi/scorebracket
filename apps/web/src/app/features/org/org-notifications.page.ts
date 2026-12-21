import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationItemDto, OrganizationAdminService } from '../../core/org/organization-admin.service';
import { AdminLayoutComponent } from '../../shared/layouts/admin-layout.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';
import { TosStatusBadgeComponent } from '../../shared/ui/tos-status-badge.component';
import { TosToastService } from '../../shared/ui/tos-toast.component';

@Component({
  selector: 'app-org-notifications-page',
  standalone: true,
  imports: [RouterLink, AdminLayoutComponent, TosStatusBadgeComponent, TosStatePanelComponent],
  template: `
    <app-admin-layout
      headerTitle="Notifications"
      [orgName]="auth.activeOrganization()?.name ?? 'Organization'"
      [userName]="auth.user()?.fullName ?? 'User'"
      [userRole]="auth.user()?.roleCode ?? 'Member'"
      [userInitials]="(auth.user()?.fullName ?? 'TO').slice(0, 2).toUpperCase()"
      [unreadCount]="unreadCount()"
    >
      <div class="max-w-4xl mx-auto space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-[#06182F]">Organization Notifications</h1>
            <p class="text-sm text-[#64748B]">Workspace milestones, billing notices, and operational alerts.</p>
          </div>
          @if (unreadCount() > 0) {
            <button type="button" class="tos-btn-secondary" (click)="markAllRead()">
              Mark All Read ({{ unreadCount() }})
            </button>
          }
        </div>

        @if (loading()) {
          <div class="tos-card p-6 h-40 animate-pulse bg-[#F8FAFC]"></div>
        } @else if (items().length === 0) {
          <app-tos-state-panel
            variant="empty"
            title="All caught up"
            description="No notifications have been issued for this organization yet."
          />
        } @else {
          <div class="space-y-3">
            @for (item of items(); track item.id) {
              <article
                class="tos-card p-5 flex flex-wrap items-start justify-between gap-4"
                [class.border-l-4]="!item.read"
                [class.border-l-[#0755FF]]="!item.read"
              >
                <div class="space-y-1.5 min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <app-tos-status-badge [label]="item.category" tone="info" />
                    <app-tos-status-badge
                      [label]="item.read ? 'READ' : 'UNREAD'"
                      [tone]="item.read ? 'neutral' : 'info'"
                    />
                    <span class="text-xs text-[#94A3B8]">{{ item.createdAt.slice(0, 19).replace('T', ' ') }}</span>
                  </div>
                  <h2 class="text-base font-bold text-[#0F172A]">{{ item.title }}</h2>
                  <p class="text-sm text-[#64748B]">{{ item.body }}</p>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                  @if (item.linkRoute) {
                    <a [routerLink]="item.linkRoute" class="tos-btn-secondary">Open</a>
                  }
                  @if (!item.read) {
                    <button type="button" class="tos-btn-primary" (click)="markRead(item.id)">
                      Mark Read
                    </button>
                  }
                </div>
              </article>
            }
          </div>
        }
      </div>
    </app-admin-layout>
  `,
})
export class OrgNotificationsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly orgAdmin = inject(OrganizationAdminService);
  private readonly toast = inject(TosToastService);

  protected readonly loading = signal(true);
  protected readonly unreadCount = signal(0);
  protected readonly items = signal<NotificationItemDto[]>([]);

  ngOnInit(): void {
    this.loadFeed();
  }

  protected loadFeed(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      this.loading.set(false);
      return;
    }
    this.orgAdmin.getNotifications(orgId).subscribe({
      next: (feed) => {
        this.unreadCount.set(feed.unreadCount);
        this.items.set(feed.items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected markRead(notificationId: string): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      return;
    }
    this.orgAdmin.markNotificationRead(orgId, notificationId).subscribe({
      next: () => this.loadFeed(),
      error: () => this.toast.show({ title: 'Could not mark notification as read.', tone: 'error' }),
    });
  }

  protected markAllRead(): void {
    const orgId = this.auth.activeOrganization()?.id;
    if (!orgId) {
      return;
    }
    this.orgAdmin.markAllNotificationsRead(orgId).subscribe({
      next: () => {
        this.toast.show({ title: 'All notifications marked as read.', tone: 'success' });
        this.loadFeed();
      },
    });
  }
}
