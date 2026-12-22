import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface BreadcrumbItem {
  label: string;
  route?: string | string[];
}

@Component({
  selector: 'app-ma-breadcrumbs',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
      <a routerLink="/app/dashboard" class="hover:text-[#2563EB] transition-colors font-medium">Workspace</a>
      @for (crumb of items(); track crumb.label; let last = $last) {
        <span aria-hidden="true" class="text-slate-400">/</span>
        @if (crumb.route && !last) {
          <a [routerLink]="crumb.route" class="hover:text-[#2563EB] transition-colors font-medium">
            {{ crumb.label }}
          </a>
        } @else {
          <span class="font-semibold text-[#172033]">{{ crumb.label }}</span>
        }
      }
    </nav>
  `,
})
export class MaBreadcrumbsComponent {
  readonly items = input.required<BreadcrumbItem[]>();
}
