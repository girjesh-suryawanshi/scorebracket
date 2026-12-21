import { TestBed } from '@angular/core/testing';
import { TranslationService } from '../../core/i18n/translation.service';
import { TosDataTableComponent } from './tos-data-table.component';
import { TosStatusBadgeComponent } from './tos-status-badge.component';
import { TosStepperComponent } from './tos-stepper.component';
import { TosToastService } from './tos-toast.component';

describe('Phase 02 Design System Primitives', () => {
  it('switches locale in TranslationService between en-IN and hi-IN', () => {
    const i18n = TestBed.inject(TranslationService);
    expect(i18n.t('nav.dashboard')).toBe('Dashboard');
    i18n.setLocale('hi-IN');
    expect(i18n.t('nav.dashboard')).toBe('डैशबोर्ड');
    i18n.setLocale('en-IN');
  });

  it('renders live status badge with accessible label', async () => {
    const fixture = TestBed.createComponent(TosStatusBadgeComponent);
    fixture.componentRef.setInput('label', 'LIVE');
    fixture.componentRef.setInput('tone', 'live');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('LIVE');
  });

  it('renders DataTable empty, loading, error, and data states', async () => {
    const fixture = TestBed.createComponent(TosDataTableComponent);
    fixture.componentRef.setInput('columns', [{ key: 'name', label: 'Name' }]);
    fixture.componentRef.setInput('rows', []);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No records found');

    fixture.componentRef.setInput('loading', true);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Loading records');

    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('error', 'Server offline');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Server offline');

    fixture.componentRef.setInput('error', null);
    fixture.componentRef.setInput('rows', [{ id: '1', name: 'Badminton' }]);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Badminton');
  });

  it('emits stepChange on TosStepperComponent click', async () => {
    const fixture = TestBed.createComponent(TosStepperComponent);
    fixture.componentRef.setInput('steps', [
      { id: '1', label: 'Step 1' },
      { id: '2', label: 'Step 2' },
    ]);
    fixture.componentRef.setInput('allowStepClick', true);
    await fixture.whenStable();

    let emitted = -1;
    fixture.componentInstance.stepChange.subscribe((idx) => (emitted = idx));
    const buttons = fixture.nativeElement.querySelectorAll('button');
    buttons[1].click();
    expect(emitted).toBe(1);
  });

  it('adds and dismisses toasts in TosToastService', () => {
    const toast = TestBed.inject(TosToastService);
    toast.show({ title: 'Saved', tone: 'success' }, 0);
    expect(toast.toasts().length).toBe(1);
    toast.dismiss(toast.toasts()[0].id);
    expect(toast.toasts().length).toBe(0);
  });
});
