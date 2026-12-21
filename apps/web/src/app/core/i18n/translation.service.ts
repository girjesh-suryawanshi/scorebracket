import { computed, Injectable, signal } from '@angular/core';

export type SupportedLocale = 'en-IN' | 'hi-IN';

const DICTIONARY: Record<SupportedLocale, Record<string, string>> = {
  'en-IN': {
    'brand.name': 'TournamentOS',
    'brand.tagline': 'Sports Tournament Management',
    'nav.dashboard': 'Dashboard',
    'nav.organizations': 'My Organizations',
    'nav.tournaments': 'Tournaments',
    'nav.players': 'Players',
    'nav.registrations': 'Registrations',
    'nav.categories': 'Categories',
    'nav.draws': 'Draws & Fixtures',
    'nav.scheduling': 'Scheduling',
    'nav.venues': 'Venues & Courts',
    'nav.operations': 'Match Operations',
    'nav.scoring': 'Live Scoring',
    'nav.results': 'Results',
    'nav.certificates': 'Certificates',
    'nav.payments': 'Payments & Billing',
    'nav.analytics': 'Analytics & Reports',
    'nav.team': 'Team & Roles',
    'nav.settings': 'Settings',
    'common.search': 'Search players, tournaments, matches...',
    'common.reset': 'Reset',
    'common.loading': 'Loading data...',
    'common.empty': 'No records found.',
    'common.retry': 'Try again',
    'common.cancel': 'Cancel',
    'common.save': 'Save',
  },
  'hi-IN': {
    'brand.name': 'TournamentOS',
    'brand.tagline': 'खेल टूर्नामेंट प्रबंधन',
    'nav.dashboard': 'डैशबोर्ड',
    'nav.organizations': 'मेरे संगठन',
    'nav.tournaments': 'टूर्नामेंट',
    'nav.players': 'खिलाड़ी',
    'nav.registrations': 'पंजीकरण',
    'nav.categories': 'श्रेणियाँ',
    'nav.draws': 'ड्रॉ और फिक्स्चर',
    'nav.scheduling': 'शेड्यूलिंग',
    'nav.venues': 'स्थान और कोर्ट',
    'nav.operations': 'मैच संचालन',
    'nav.scoring': 'लाइव स्कोरिंग',
    'nav.results': 'परिणाम',
    'nav.certificates': 'प्रमाणपत्र',
    'nav.payments': 'भुगतान और बिलिंग',
    'nav.analytics': 'विश्लेषण और रिपोर्ट',
    'nav.team': 'टीम और भूमिकाएँ',
    'nav.settings': 'सेटिंग्स',
    'common.search': 'खिलाड़ी, टूर्नामेंट, मैच खोजें...',
    'common.reset': 'रीसेट',
    'common.loading': 'डेटा लोड हो रहा है...',
    'common.empty': 'कोई रिकॉर्ड नहीं मिला।',
    'common.retry': 'पुनः प्रयास करें',
    'common.cancel': 'रद्द करें',
    'common.save': 'सहेजें',
  },
};

@Injectable({ providedIn: 'root' })
export class TranslationService {
  readonly locale = signal<SupportedLocale>('en-IN');

  readonly messages = computed(() => DICTIONARY[this.locale()]);

  setLocale(locale: SupportedLocale): void {
    this.locale.set(locale);
  }

  t(key: string): string {
    return this.messages()[key] ?? key;
  }
}
