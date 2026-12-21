import { Component, inject, OnInit } from '@angular/core';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';

@Component({
  selector: 'app-faq-page',
  standalone: true,
  imports: [MarketingLayoutComponent],
  template: `
    <app-marketing-layout>
      <section class="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div class="space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wider text-[#0755FF]">FAQ</p>
          <h1 class="text-3xl font-extrabold text-[#06182F]">Frequently Asked Questions</h1>
        </div>
        <div class="space-y-4">
          @for (item of faqs; track item.q) {
            <article class="tos-card p-5 space-y-1.5">
              <h2 class="text-base font-bold text-[#0F172A]">{{ item.q }}</h2>
              <p class="text-sm text-[#64748B] leading-relaxed">{{ item.a }}</p>
            </article>
          }
        </div>
      </section>
    </app-marketing-layout>
  `,
})
export class FaqPage implements OnInit {
  private readonly seo = inject(SeoService);

  protected readonly faqs = [
    {
      q: 'Do players need a TournamentOS subscription to register?',
      a: 'No. Players can view published tournaments and submit entries without any organizer subscription.',
    },
    {
      q: 'Which sports are supported?',
      a: 'Badminton is the implemented sport in the current release, including Singles, Doubles, and Mixed Doubles categories.',
    },
    {
      q: 'How does live scoring work?',
      a: 'Umpires submit commands to the authoritative server scoring engine, which validates BWF rules and broadcasts updates in real time.',
    },
  ];

  ngOnInit(): void {
    this.seo.update({
      title: 'FAQ — TournamentOS',
      description: 'Answers to common questions about TournamentOS badminton tournament management.',
      path: '/faq',
    });
  }
}
