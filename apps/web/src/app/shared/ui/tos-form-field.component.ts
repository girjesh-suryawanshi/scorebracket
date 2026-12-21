import { Component, input } from '@angular/core';

@Component({
  selector: 'app-tos-form-field',
  standalone: true,
  template: `
    <div class="space-y-1.5">
      @if (label()) {
        <label [attr.for]="forId()" class="block text-xs font-semibold text-[#0F172A]">
          {{ label() }}
          @if (required()) {
            <span class="text-[#DC2626]" aria-hidden="true">*</span>
          }
        </label>
      }
      <ng-content />
      @if (error()) {
        <p class="text-xs font-medium text-[#DC2626]" role="alert">{{ error() }}</p>
      } @else if (hint()) {
        <p class="text-xs text-[#64748B]">{{ hint() }}</p>
      }
    </div>
  `,
})
export class TosFormFieldComponent {
  readonly label = input<string>();
  readonly forId = input<string>();
  readonly required = input<boolean>(false);
  readonly error = input<string | null>();
  readonly hint = input<string>();
}
