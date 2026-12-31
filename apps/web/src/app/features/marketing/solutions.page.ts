import { Component, computed, inject, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';

const SOLUTIONS: Record<string, { title: string; summary: string; highlights: string[] }> = {
  schools: {
    title: 'Schools & Inter-School Championships',
    summary: 'Simplify age-group categories (U11–U19), guardian consent records, and multi-court school hall schedules.',
    highlights: ['Age-group eligibility validation', 'Guardian consent capture for minors', 'Participation & winner certificates'],
  },
  colleges: {
    title: 'Colleges & Universities',
    summary: 'Coordinate inter-collegiate singles, doubles, and mixed events across campus indoor complexes.',
    highlights: ['Bulk roster CSV/Excel import', 'Multi-category player clash detection', 'Public live scoreboards'],
  },
  academies: {
    title: 'Badminton Academies',
    summary: 'Run ranking ladders, weekend open tournaments, and academy cups with repeatable templates.',
    highlights: ['Reusable tournament setup', 'Seeded knockout & round-robin pools', 'Player performance tracking'],
  },
  clubs: {
    title: 'Clubs & Community Organizers',
    summary: 'Launch club championships in minutes with online entry fee collection and instant match fixtures.',
    highlights: ['Online registration without player accounts', 'Verified payment receipts', 'Mobile-friendly umpire scoring'],
  },
  companies: {
    title: 'Corporate Sports Events',
    summary: 'Organize inter-office and corporate badminton leagues with clean team rosters and clear schedules.',
    highlights: ['Group-to-knockout formats', 'Daily court timeline', 'Downloadable tournament summaries'],
  },
  associations: {
    title: 'District & State Associations',
    summary: 'Enforce strict governance, multi-venue coordination, delegated staff roles, and auditable results.',
    highlights: ['Granular RBAC permissions', 'Immutable scoring & draw audit trail', 'QR-verified official certificates'],
  },
};

@Component({
  selector: 'app-solutions-page',
  standalone: true,
  imports: [RouterLink, MarketingLayoutComponent],
  template: `
    <app-marketing-layout>
      <section class="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div class="flex flex-wrap gap-2">
          @for (item of segments; track item) {
            <a
              [routerLink]="['/solutions', item]"
              class="rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize border transition-colors"
              [class.bg-[#0755FF]]="segment() === item"
              [class.text-white]="segment() === item"
              [class.border-[#0755FF]]="segment() === item"
              [class.bg-white]="segment() !== item"
              [class.text-[#0F172A]]="segment() !== item"
              [class.border-[#E2E8F0]]="segment() !== item"
            >
              {{ item }}
            </a>
          }
        </div>

        <div class="tos-card p-8 space-y-5">
          <p class="text-xs font-semibold uppercase tracking-wider text-[#0755FF]">Solutions</p>
          <h1 class="text-3xl font-extrabold text-[#06182F]">{{ content().title }}</h1>
          <p class="text-base text-[#64748B]">{{ content().summary }}</p>
          <ul class="space-y-2 text-sm text-[#0F172A]">
            @for (point of content().highlights; track point) {
              <li class="flex items-center gap-2">
                <span class="text-[#16A34A] font-bold">✓</span>
                <span>{{ point }}</span>
              </li>
            }
          </ul>
          <div class="pt-3 flex gap-3">
            <a routerLink="/auth/register" class="tos-btn-primary">Create Organization</a>
            <a routerLink="/contact" class="tos-btn-secondary">Request Onboarding Help</a>
          </div>
        </div>
      </section>
    </app-marketing-layout>
  `,
})
export class SolutionsPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  protected readonly segments = Object.keys(SOLUTIONS);
  protected readonly segment = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('segment') || 'clubs')),
    { initialValue: 'clubs' },
  );
  protected readonly content = computed(() => SOLUTIONS[this.segment()] ?? SOLUTIONS['clubs']);

  ngOnInit(): void {
    this.seo.update({
      title: `Solutions for ${this.segment()} — ScoreBracket`,
      description: this.content().summary,
      path: `/solutions/${this.segment()}`,
    });
  }
}
