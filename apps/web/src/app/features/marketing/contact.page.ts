import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { SeoService } from '../../core/seo/seo.service';
import { MarketingLayoutComponent } from '../../shared/layouts/marketing-layout.component';
import { TosFormFieldComponent } from '../../shared/ui/tos-form-field.component';
import { TosStatePanelComponent } from '../../shared/ui/tos-state-panel.component';

interface ContactResponse {
  inquiryId: string;
  submittedAt: string;
  status: string;
}

@Component({
  selector: 'app-contact-page',
  standalone: true,
  imports: [ReactiveFormsModule, MarketingLayoutComponent, TosFormFieldComponent, TosStatePanelComponent],
  template: `
    <app-marketing-layout>
      <section class="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div class="space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wider text-[#0755FF]">Contact</p>
          <h1 class="text-3xl font-extrabold text-[#06182F]">Talk with the TournamentOS team</h1>
          <p class="text-sm text-[#64748B]">Questions about onboarding your club, academy, or association? Send us a message.</p>
        </div>

        @if (submitted()) {
          <app-tos-state-panel
            kind="success"
            title="Inquiry received"
            [description]="'Reference ID: ' + submitted()!.inquiryId + '. Our team will follow up via email.'"
            actionLabel="Send another message"
            (action)="resetForm()"
          />
        } @else {
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="tos-card p-6 sm:p-8 space-y-5" novalidate>
            @if (serverError()) {
              <div class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]" role="alert">
                {{ serverError() }}
              </div>
            }

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <app-tos-form-field
                label="Full Name"
                forId="contact-name"
                [required]="true"
                [error]="fieldError('fullName', 'Please enter your full name.')"
              >
                <input id="contact-name" type="text" class="tos-input" formControlName="fullName" placeholder="Girjesh S." />
              </app-tos-form-field>

              <app-tos-form-field
                label="Work Email"
                forId="contact-email"
                [required]="true"
                [error]="fieldError('email', 'Please enter a valid email address.')"
              >
                <input id="contact-email" type="email" class="tos-input" formControlName="email" placeholder="organizer@club.org" />
              </app-tos-form-field>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <app-tos-form-field label="Organization Name" forId="contact-org">
                <input id="contact-org" type="text" class="tos-input" formControlName="organizationName" placeholder="Pune Badminton Club" />
              </app-tos-form-field>

              <app-tos-form-field label="Phone (Optional)" forId="contact-phone">
                <input id="contact-phone" type="tel" class="tos-input" formControlName="phone" placeholder="+91 98765 43210" />
              </app-tos-form-field>
            </div>

            <app-tos-form-field
              label="Subject"
              forId="contact-subject"
              [required]="true"
              [error]="fieldError('subject', 'Please enter a subject.')"
            >
              <input id="contact-subject" type="text" class="tos-input" formControlName="subject" placeholder="District tournament onboarding" />
            </app-tos-form-field>

            <app-tos-form-field
              label="Message"
              forId="contact-message"
              [required]="true"
              [error]="fieldError('message', 'Message must be at least 10 characters.')"
            >
              <textarea
                id="contact-message"
                rows="4"
                class="w-full rounded-lg border border-[#E2E8F0] p-3 text-sm text-[#0F172A] focus:border-[#0755FF] focus:outline-none"
                formControlName="message"
                placeholder="Tell us about your upcoming badminton tournament..."
              ></textarea>
            </app-tos-form-field>

            <button type="submit" class="tos-btn-primary" [disabled]="submitting()">
              {{ submitting() ? 'Sending...' : 'Send Message' }}
            </button>
          </form>
        }
      </section>
    </app-marketing-layout>
  `,
})
export class ContactPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly seo = inject(SeoService);

  protected readonly submitting = signal(false);
  protected readonly submitted = signal<ContactResponse | null>(null);
  protected readonly serverError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(180)]],
    organizationName: ['', [Validators.maxLength(160)]],
    phone: ['', [Validators.maxLength(32)]],
    subject: ['', [Validators.required, Validators.maxLength(160)]],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
  });

  ngOnInit(): void {
    this.seo.update({
      title: 'Contact — TournamentOS',
      description: 'Contact the TournamentOS team for badminton tournament onboarding and support.',
      path: '/contact',
    });
  }

  protected fieldError(name: keyof typeof this.form.controls, message: string): string | null {
    const ctrl = this.form.controls[name];
    return ctrl.invalid && (ctrl.touched || ctrl.dirty) ? message : null;
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.serverError.set(null);

    this.http.post<ContactResponse>('/api/v1/public/contact', this.form.getRawValue()).subscribe({
      next: (res) => {
        this.submitted.set(res);
        this.submitting.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.serverError.set(
          err.status === 429
            ? 'Too many contact requests. Please wait and try again.'
            : err.error?.detail || 'Unable to submit inquiry right now.',
        );
      },
    });
  }

  protected resetForm(): void {
    this.submitted.set(null);
    this.form.reset();
  }
}
