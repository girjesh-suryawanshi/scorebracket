import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MaAmbientCanvasComponent } from '../ui/ma-ambient-canvas.component';
import { TosBrandLogoComponent } from '../ui/tos-brand-logo.component';

@Component({
  selector: 'app-ma-auth-shell',
  standalone: true,
  imports: [RouterLink, TosBrandLogoComponent, MaAmbientCanvasComponent],
  template: `
    <div class="min-h-screen flex flex-col lg:flex-row bg-[#EEF3FB] text-[#172033]">
      <!-- Left Midnight-Navy Brand & Sports Panel -->
      <aside class="relative lg:w-[300px] xl:w-[330px] lg:min-h-screen lg:sticky lg:top-0 lg:self-start shrink-0 bg-[#061A40] text-white overflow-hidden flex flex-col justify-start p-5 sm:p-6 lg:px-7 lg:pt-6">
        <img
          [src]="panelImage()"
          width="900"
          height="1200"
          alt=""
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 bottom-0 h-[54%] w-full object-cover object-bottom opacity-95"
        />
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#04173B] via-[#061E4A]/95 via-50% to-transparent"
        ></div>
        <app-ma-ambient-canvas [opacity]="0.12" class="pointer-events-none absolute inset-0 block" />

        <!-- Top Branding + Editorial Copy -->
        <div class="relative z-10 space-y-3.5 pb-20 sm:pb-28 lg:pb-0">
          <div class="flex items-center justify-between gap-3">
            <a routerLink="/" class="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22E3D1] rounded-lg">
              <app-tos-brand-logo theme="dark" [size]="34" subtitle="" />
            </a>
            <a
              routerLink="/"
              class="lg:hidden rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-slate-100 hover:bg-white/20 transition-colors"
            >
              ← Home
            </a>
          </div>

          <div class="inline-flex items-center rounded-full border border-white/30 bg-white/8 px-3 py-0.5 text-[11px] font-medium text-slate-100">
            {{ badgeText() }}
          </div>

          <div class="space-y-2">
            <h1 class="text-[24px] xl:text-[27px] font-extrabold tracking-tight leading-[1.12]">
              {{ headline() }}<br />
              @if (accentHeadline()) {
                <span class="text-[#22E3D1]">{{ accentHeadline() }}</span>
              }
            </h1>
            @if (description()) {
              <p class="text-[12px] leading-relaxed text-slate-200/90 max-w-xs">
                {{ description() }}
              </p>
            }
          </div>

          <ul class="space-y-2 text-[12px] font-semibold text-white/95 pt-0.5">
            <li class="flex items-center gap-3">
              <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#22E3D1]">
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8m-4-4v4m-5-9a5 5 0 0 1 10 0v1a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3v-1Zm-2-2h2m12 0h2" />
                </svg>
              </span>
              <span>Create Your Organization</span>
            </li>
            <li class="flex items-center gap-3">
              <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#22E3D1]">
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m12 3 9 4.5-9 4.5-9-4.5L12 3Zm0 9 9 4.5-9 4.5-9-4.5" />
                </svg>
              </span>
              <span>Choose Sports &amp; Preferences</span>
            </li>
            <li class="flex items-center gap-3">
              <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#22E3D1]">
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm11 10v-2a4 4 0 0 0-3-3.87m-4-12a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <span>Add Your Team (Optional)</span>
            </li>
            <li class="flex items-center gap-3">
              <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#22E3D1]">
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4" />
                </svg>
              </span>
              <span>Start Organizing Tournaments</span>
            </li>
          </ul>
        </div>
      </aside>

      <!-- Right Form Surface -->
      <main class="relative flex-1 flex flex-col justify-center px-4 py-3 sm:px-6 lg:px-7 lg:py-3.5">
        <ng-content />
      </main>
    </div>
  `,
})
export class MaAuthShellComponent {
  readonly badgeText = input<string>('Organization Onboarding');
  readonly headline = input<string>('Get Your');
  readonly accentHeadline = input<string>('Organization Ready');
  readonly description = input<string>(
    'A few quick steps to set up your organization, configure sports and start your first tournament.',
  );
  readonly panelImage = input<string>('/images/org-register-panel.webp');
}
