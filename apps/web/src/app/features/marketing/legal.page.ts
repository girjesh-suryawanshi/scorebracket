import { Component, computed, inject, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';

const LEGAL_DOCS: Record<string, { title: string; body: string }> = {
  terms: {
    title: 'Terms of Service (Draft — Pending Legal Review)',
    body: 'These draft Terms of Service establish baseline platform usage rules for TournamentOS organizers and participants. Final legal sign-off is tracked as a pre-production release blocker.',
  },
  privacy: {
    title: 'Privacy Policy (Draft — Pending Legal Review)',
    body: 'TournamentOS collects only necessary tournament registration and account details, protects minor data with guardian consent records, and restricts public PII visibility. Final DPDP legal review is required before launch.',
  },
  refunds: {
    title: 'Refund & Cancellation Policy (Draft — Pending Legal Review)',
    body: 'Subscription billing and organizer entry-fee refunds are governed by configured organizer policies and verified payment settlement rules. Final commercial and legal terms require approval prior to launch.',
  },
};

@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [MarketingLayoutComponent],
  template: `
    <app-marketing-layout>
      <section class="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-[#B45309]">
          Release Notice: Legal text below is a pre-launch template requiring formal legal counsel approval before production launch.
        </div>
        <div class="tos-card p-8 space-y-4">
          <h1 class="text-2xl font-extrabold text-[#06182F]">{{ doc().title }}</h1>
          <p class="text-sm text-[#0F172A] leading-relaxed">{{ doc().body }}</p>
        </div>
      </section>
    </app-marketing-layout>
  `,
})
export class LegalPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  private readonly docKey = toSignal(
    this.route.data.pipe(map((d) => (d['legalKey'] as string) || 'terms')),
    { initialValue: 'terms' },
  );
  protected readonly doc = computed(() => LEGAL_DOCS[this.docKey()] ?? LEGAL_DOCS['terms']);

  ngOnInit(): void {
    this.seo.update({
      title: `${this.doc().title} — TournamentOS`,
      description: this.doc().body,
      path: `/legal/${this.docKey()}`,
    });
  }
}
