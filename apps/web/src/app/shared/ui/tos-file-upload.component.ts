import { Component, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-tos-file-upload',
  standalone: true,
  template: `
    <div
      class="rounded-xl border-2 border-dashed p-5 text-center transition-colors"
      [class.border-[#0755FF]]="dragging()"
      [class.bg-blue-50/40]="dragging()"
      [class.border-[#E2E8F0]]="!dragging()"
      [class.bg-[#F8FAFC]]="!dragging()"
      (dragover)="onDragOver($event)"
      (dragleave)="dragging.set(false)"
      (drop)="onDrop($event)"
    >
      <input
        #fileInput
        type="file"
        class="sr-only"
        [accept]="accept()"
        (change)="onFileSelected($event)"
      />
      <p class="text-sm font-semibold text-[#0F172A]">{{ label() }}</p>
      <p class="text-xs text-[#64748B] mt-1">{{ hint() }}</p>
      <button type="button" class="tos-btn-secondary mt-3" (click)="fileInput.click()">
        Choose File
      </button>
      @if (selectedName()) {
        <p class="text-xs font-medium text-[#0755FF] mt-2">Selected: {{ selectedName() }}</p>
      }
      @if (validationError()) {
        <p class="text-xs font-medium text-[#DC2626] mt-2" role="alert">{{ validationError() }}</p>
      }
    </div>
  `,
})
export class TosFileUploadComponent {
  readonly label = input<string>('Upload file');
  readonly hint = input<string>('PNG, JPG, WEBP up to 5 MB');
  readonly accept = input<string>('image/png,image/jpeg,image/webp');
  readonly maxBytes = input<number>(5 * 1024 * 1024);

  readonly fileSelected = output<File>();

  protected readonly dragging = signal(false);
  protected readonly selectedName = signal<string | null>(null);
  protected readonly validationError = signal<string | null>(null);

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.validateAndEmit(file);
    }
  }

  protected onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (file) {
      this.validateAndEmit(file);
    }
  }

  private validateAndEmit(file: File): void {
    this.validationError.set(null);
    if (file.size > this.maxBytes()) {
      this.validationError.set(`File exceeds maximum size of ${Math.round(this.maxBytes() / (1024 * 1024))} MB.`);
      return;
    }
    const allowed = this.accept()
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.length > 0 && !allowed.includes(file.type.toLowerCase())) {
      this.validationError.set('Unsupported file type.');
      return;
    }
    this.selectedName.set(file.name);
    this.fileSelected.emit(file);
  }
}
