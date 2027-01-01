import { Component, computed, input, output } from '@angular/core';
import { CategoryLimitRuleConfig, CustomValueInput } from '../../core/players/player-registration.service';
import { PublicCategoryDto } from '../../core/public/public-portal.service';

export interface PartnerDraftEntry {
  partnerFullName: string;
  partnerEmail: string;
  partnerPhone: string;
  partnerDateOfBirth: string;
  partnerGender: string;
  partnerClubName: string;
  partnerWanted: boolean;
  partnerNotes: string;
  teamName: string;
  customValues: Record<string, CustomValueInput>;
}

export function isCategoryMixedFormat(cat: PublicCategoryDto): boolean {
  if (cat.matchFormat !== 'DOUBLES') return false;
  return (
    cat.discipline === 'XD' ||
    cat.discipline === 'WRXD' ||
    cat.name.toLowerCase().includes('mixed')
  );
}

export function describeCategoryRole(cat: PublicCategoryDto): {
  kind: 'SOLO' | 'MIXED' | 'DOUBLES';
  pillLabel: string;
  pillClass: string;
} {
  if (cat.matchFormat !== 'DOUBLES') {
    return {
      kind: 'SOLO',
      pillLabel: 'Solo · 1 Player',
      pillClass: 'bg-blue-50 text-[#1D4ED8] border-blue-200',
    };
  }
  if (isCategoryMixedFormat(cat)) {
    return {
      kind: 'MIXED',
      pillLabel: 'Pair · 1M + 1F',
      pillClass: 'bg-amber-50 text-[#B45309] border-amber-200',
    };
  }
  return {
    kind: 'DOUBLES',
    pillLabel: 'Pair · You + Partner',
    pillClass: 'bg-teal-50 text-[#0F766E] border-teal-200',
  };
}

export function gameFormatDisplayBadge(cat: PublicCategoryDto): string {
  if (cat.discipline === 'WRXD') return 'Veterans Mixed Doubles (45+ Pair)';
  if (cat.discipline === 'WRD') return 'Veterans Doubles (45+ Pair)';
  if (cat.discipline === 'WR') return 'Veterans Singles (45+)';
  if (cat.discipline === 'XD' || (cat.matchFormat === 'DOUBLES' && cat.name.toLowerCase().includes('mixed'))) {
    return 'Mixed Doubles (Pair)';
  }
  if (cat.matchFormat === 'DOUBLES') {
    return cat.discipline === 'WD' ? "Women's Doubles (Pair)" : "Men's / Open Doubles (Pair)";
  }
  return cat.discipline === 'WS' ? "Women's Singles" : "Men's / Open Singles";
}

export function normalizeDigitsForComparison(raw: string | null | undefined): string {
  const digits = (raw ?? '').replace(/\D+/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function isValidEmailAddress(raw: string | null | undefined): boolean {
  const v = (raw ?? '').trim();
  return v.length > 0 && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

export function isValidMobileNumber(raw: string | null | undefined, required = true): boolean {
  const v = (raw ?? '').trim();
  if (!v) return !required;
  const digits = v.replace(/\D+/g, '');
  if (digits.length < 10 || digits.length > 15) return false;
  return !/^(\d)\1+$/.test(digits);
}

export function isCategoryAgeBypassed(
  rule: CategoryLimitRuleConfig | null | undefined,
  categoryId: string,
): boolean {
  if (!rule?.enabled || !categoryId) return false;
  return (rule.categoryExceptions ?? []).some(
    (ex) => ex.categoryId === categoryId && ex.bypassAgeCriteria,
  );
}

export function isCategoryExemptFromMaxLimit(
  rule: CategoryLimitRuleConfig | null | undefined,
  categoryId: string,
): boolean {
  if (!rule?.enabled || !categoryId) return false;
  return (rule.categoryExceptions ?? []).some(
    (ex) => ex.categoryId === categoryId && ex.exemptFromMaxLimit,
  );
}

export function detectSamePersonPartnerConflict(
  player1: { fullName?: string; email?: string; phone?: string },
  partner: { email?: string; phone?: string; partnerWanted?: boolean },
  categoryName?: string,
): string | null {
  if (partner.partnerWanted) return null;
  const e1 = (player1.email ?? '').trim().toLowerCase();
  const e2 = (partner.email ?? '').trim().toLowerCase();
  if (e1 && e2 && e1 === e2) {
    return `${categoryName ? categoryName + ': ' : ''}Partner Email matches Player 1 (${player1.fullName?.trim() || 'You'}). Enter your teammate's own details, not your own.`;
  }
  const p1 = normalizeDigitsForComparison(player1.phone);
  const p2 = normalizeDigitsForComparison(partner.phone);
  if (p1.length >= 7 && p2.length >= 7 && p1 === p2) {
    return `${categoryName ? categoryName + ': ' : ''}Partner Mobile matches Player 1 (${player1.fullName?.trim() || 'You'}). Enter your teammate's own mobile number.`;
  }
  return null;
}

export function effectiveCategoryMaxDisplay(rule: CategoryLimitRuleConfig | null | undefined): string | null {
  if (!rule?.enabled) return null;
  const overrides = rule.segmentOverrides ?? [];
  if (overrides.length > 0) {
    const hasUnl = overrides.some((o) => o.allowUnlimited || o.maxCategoriesPerPlayer == null);
    if (hasUnl) return 'Unlimited with exceptions';
    const maxOv = Math.max(rule.maxCategoriesPerPlayer ?? 0, ...overrides.map((o) => o.maxCategoriesPerPlayer ?? 0));
    return maxOv > 0 ? `Up to ${maxOv} (by eligibility)` : null;
  }
  return rule.maxCategoriesPerPlayer ? `Max ${rule.maxCategoriesPerPlayer}` : null;
}

export function checkCategoryBlockReason(
  rule: CategoryLimitRuleConfig | null | undefined,
  chosen: string[],
  candidateId: string,
): string | null {
  if (!rule?.enabled) return null;
  if (rule.eligibleCategoryIds && rule.eligibleCategoryIds.length > 0 && !rule.eligibleCategoryIds.includes(candidateId)) {
    return 'Not eligible under tournament participation rules.';
  }
  const overrides = rule.segmentOverrides ?? [];
  const maxAllowedOnPicker =
    overrides.length > 0
      ? overrides.some((o) => o.allowUnlimited || o.maxCategoriesPerPlayer == null)
        ? null
        : Math.max(rule.maxCategoriesPerPlayer ?? 0, ...overrides.map((o) => o.maxCategoriesPerPlayer ?? 0))
      : rule.maxCategoriesPerPlayer;
  const countedChosen = chosen.filter((cid) => !isCategoryExemptFromMaxLimit(rule, cid));
  const candidateExempt = isCategoryExemptFromMaxLimit(rule, candidateId);
  if (!candidateExempt && maxAllowedOnPicker && countedChosen.length >= maxAllowedOnPicker) {
    return overrides.length > 0
      ? `Maximum ${maxAllowedOnPicker} categories allowed even under special participation rules.`
      : `Maximum ${maxAllowedOnPicker} category(s) allowed per player.`;
  }
  for (const rc of rule.restrictedCombinations ?? []) {
    if (
      (rc.categoryIdA === candidateId && chosen.includes(rc.categoryIdB)) ||
      (rc.categoryIdB === candidateId && chosen.includes(rc.categoryIdA))
    ) {
      return rc.reason || 'Mutually exclusive with a selected category.';
    }
  }
  for (const pr of rule.perCategoryRules ?? []) {
    if (chosen.includes(pr.sourceCategoryId) && !pr.allowUnlimited) {
      if (pr.restrictedCategoryIds?.includes(candidateId)) {
        return 'Restricted alongside an already selected category.';
      }
      if (
        pr.allowedAdditionalCategoryIds &&
        pr.allowedAdditionalCategoryIds.length > 0 &&
        !pr.allowedAdditionalCategoryIds.includes(candidateId)
      ) {
        return 'Not allowed alongside your selected category.';
      }
      if (pr.maxAdditionalCategories != null && chosen.length >= pr.maxAdditionalCategories) {
        return `Max ${pr.maxAdditionalCategories} categories allowed with current selection.`;
      }
    }
    if (pr.sourceCategoryId === candidateId && !pr.allowUnlimited) {
      for (const existing of chosen) {
        if (pr.restrictedCategoryIds?.includes(existing)) {
          return 'Restricted alongside an already selected category.';
        }
        if (
          pr.allowedAdditionalCategoryIds &&
          pr.allowedAdditionalCategoryIds.length > 0 &&
          !pr.allowedAdditionalCategoryIds.includes(existing)
        ) {
          return 'Cannot be combined with an already selected category.';
        }
      }
    }
  }
  return null;
}

@Component({
  selector: 'app-ma-registration-role-banner',
  standalone: true,
  template: `
    @if (selectedCategories().length > 0) {
      <div class="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-3 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="rounded-md bg-[#14243A] text-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0">
              {{ context() === 'step1' ? 'Your Entry Plan' : 'Who Plays What' }}
            </span>
            <p class="font-bold text-[#0F172A] truncate">
              @if (context() === 'step1') {
                {{ selectedCategories().length }} {{ selectedCategories().length === 1 ? 'category' : 'categories' }} selected
              } @else {
                Registering {{ displayName() }} across {{ selectedCategories().length }} {{ selectedCategories().length === 1 ? 'category' : 'categories' }}
              }
            </p>
          </div>
          @if (context() !== 'step1') {
            <button
              type="button"
              class="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#2563EB] hover:border-[#2563EB] hover:bg-blue-50/50 transition-colors cursor-pointer shrink-0"
              (click)="editCategories.emit()"
            >
              Change Categories
            </button>
          }
        </div>

        <div class="flex flex-wrap gap-1.5">
          @for (sc of soloCategories(); track sc.id) {
            <span class="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/90 px-2.5 py-1 text-[11px] text-[#1E3A8A]">
              <span class="font-bold">Solo:</span>
              <span class="font-semibold">{{ sc.name }}</span>
              <span class="text-[#2563EB]">({{ context() === 'step1' ? 'You alone' : displayName() }})</span>
            </span>
          }
          @for (dc of pairCategories(); track dc.id) {
            <span
              class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px]"
              [class]="isMixed(dc) ? 'border-amber-200 bg-amber-50/90 text-[#92400E]' : 'border-teal-200 bg-teal-50/90 text-[#115E59]'"
            >
              <span class="font-bold">{{ isMixed(dc) ? 'Mixed Pair:' : 'Pair:' }}</span>
              <span class="font-semibold">{{ dc.name }}</span>
              <span class="opacity-85">({{ context() === 'step1' ? 'You + Partner' : displayName() + ' + Partner' }})</span>
            </span>
          }
        </div>

        @if (hasAvailableSingles() && soloCategories().length === 0) {
          <p class="rounded-lg border border-amber-200 bg-amber-50/90 px-2.5 py-1.5 text-[11px] text-[#92400E]">
            <strong>Singles is not selected:</strong>
            @if (context() === 'step1') {
              Check a Singles category above if you also want to play Singles.
            } @else {
              You are currently entered in Doubles/Mixed only — click <strong>Change Categories</strong> above if you also want to play Singles.
            }
          </p>
        } @else if (context() === 'player' && soloCategories().length > 0 && pairCategories().length > 0) {
          <p class="text-[11px] text-[#475569]">
            Details entered below register <strong>{{ displayName() }}</strong> for <strong>Solo Singles</strong> AND automatically as <strong>Player 1</strong> in your selected Doubles/Mixed pairs.
          </p>
        } @else if (context() === 'step1' && hasAvailableDoubles() && pairCategories().length === 0) {
          <p class="text-[11px] text-[#475569]">
            Playing Singles only — the Partner step will be skipped automatically.
          </p>
        }
      </div>
    }
  `,
})
export class MaRegistrationRoleBannerComponent {
  readonly selectedCategories = input<PublicCategoryDto[]>([]);
  readonly allCategories = input<PublicCategoryDto[]>([]);
  readonly playerName = input<string>('');
  readonly playerGender = input<string>('MALE');
  readonly context = input<'step1' | 'player' | 'partner'>('player');

  readonly editCategories = output<void>();

  protected readonly soloCategories = computed(() =>
    this.selectedCategories().filter((c) => c.matchFormat !== 'DOUBLES'),
  );
  protected readonly pairCategories = computed(() =>
    this.selectedCategories().filter((c) => c.matchFormat === 'DOUBLES'),
  );
  protected readonly hasAvailableSingles = computed(() =>
    this.allCategories().some((c) => c.matchFormat !== 'DOUBLES'),
  );
  protected readonly hasAvailableDoubles = computed(() =>
    this.allCategories().some((c) => c.matchFormat === 'DOUBLES'),
  );
  protected readonly displayName = computed(() => {
    const n = this.playerName().trim();
    return n || 'You (Player 1)';
  });

  protected isMixed(cat: PublicCategoryDto): boolean {
    return isCategoryMixedFormat(cat);
  }
}
