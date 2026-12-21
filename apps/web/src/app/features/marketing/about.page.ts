import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';

@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [RouterLink, MarketingLayoutComponent],
  template: `
    <app-marketing-layout>
      <section class="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        <p class="text-xs font-semibold uppercase tracking-wider text-[#0755FF]">About TournamentOS</p>
        <h1 class="text-3xl font-extrabold text-[#06182F]">Purpose-built tournament operations software</h1>
        <div class="tos-card p-8 space-y-4 text-sm text-[#0F172A] leading-relaxed">
          <p>
            TournamentOS replaces fragmented spreadsheets, manual draw sheets, and disconnected chat updates with a single multi-tenant SaaS platform engineered specifically for badminton organizers.
          </p>
          <p class="text-[#64748B]">
            Built with strict tenant isolation, authoritative server-side match scoring, reproducible draw algorithms, and verified payment workflows.
          </p>
          <div class="pt-2">
            <a routerLink="/contact" class="tos-btn-primary">Get in Touch</a>
          </div>
        </div>
      </section>
    </app-marketing-layout>
  `,
})
export class AboutPage implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit(): void {
    this.seo.update({
      title: 'About — TournamentOS',
      description: 'Learn about TournamentOS, our badminton-first tournament architecture, and engineering principles.',
      path: '/about',
    });
  }
}
