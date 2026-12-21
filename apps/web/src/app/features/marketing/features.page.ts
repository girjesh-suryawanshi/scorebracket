import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';

@Component({
  selector: 'app-features-page',
  standalone: true,
  imports: [RouterLink, MarketingLayoutComponent],
  template: `
    <app-marketing-layout>
      <section class="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div class="max-w-2xl space-y-3">
          <p class="text-xs font-semibold uppercase tracking-wider text-[#0755FF]">Platform Capabilities</p>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-[#06182F]">Built for every stage of a badminton event</h1>
          <p class="text-base text-[#64748B]">
            From category configuration and online registration to conflict-checked court scheduling, live umpire scoring, and QR-verifiable certificates.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          @for (item of modules; track item.title) {
            <article class="tos-card p-6 space-y-2.5">
              <h2 class="text-lg font-bold text-[#0F172A]">{{ item.title }}</h2>
              <p class="text-sm text-[#64748B] leading-relaxed">{{ item.body }}</p>
            </article>
          }
        </div>

        <div>
          <a routerLink="/auth/register" class="tos-btn-primary">Get started with your organization</a>
        </div>
      </section>
    </app-marketing-layout>
  `,
})
export class FeaturesPage implements OnInit {
  private readonly seo = inject(SeoService);

  protected readonly modules = [
    { title: '7-Step Tournament Setup', body: 'Configure dates, venues, categories, fees, scoring rules, and delegated staff roles with draft resume.' },
    { title: 'Singles & Doubles Registrations', body: 'Prevent duplicate entries, enforce capacity transactionally, manage partner confirmations, and promote waitlists.' },
    { title: 'Reproducible Competition Engine', body: 'Generate seeded knockout brackets, round-robin pools, and group-to-knockout stages with audit snapshots.' },
    { title: 'Constraint-Aware Court Scheduling', body: 'Avoid court double-bookings and player overlaps across singles and doubles categories.' },
    { title: 'Authoritative Live Scoring', body: 'Umpire web scoring with BWF 21-point rally scoring rules, undo/correction audit trail, and live spectator SSE feeds.' },
    { title: 'Results, Certificates & Reports', body: 'Finalize podium standings, issue QR-verifiable PDF certificates, and export financial reconciliations.' },
  ];

  ngOnInit(): void {
    this.seo.update({
      title: 'Features — TournamentOS',
      description: 'Explore badminton registration, draws, court scheduling, live scoring, and certificate management features.',
      path: '/features',
    });
  }
}
