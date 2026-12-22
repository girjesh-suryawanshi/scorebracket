export type SportCode = 'BADMINTON';

export interface SportScoringTerminology {
  pointLabel: string;
  setLabel: string;
  matchLabel: string;
  implementLabel: string;
  playingAreaLabel: string;
}

export interface SportProfile {
  code: SportCode;
  displayName: string;
  active: boolean;
  tagline: string;
  accentIcon: string;
  defaultRulePresetCode: string;
  supportedFormats: readonly string[];
  disciplines: readonly string[];
  terminology: SportScoringTerminology;
}

export const ACTIVE_SPORT_PROFILE: SportProfile = {
  code: 'BADMINTON',
  displayName: 'Badminton',
  active: true,
  tagline: 'BWF Rally Scoring · Singles & Doubles · Automated Draws',
  accentIcon: '🏸',
  defaultRulePresetCode: 'BWF_3X21',
  supportedFormats: ['KNOCKOUT', 'ROUND_ROBIN', 'GROUP_KNOCKOUT', 'TEAM_TIE'],
  disciplines: ['MS', 'WS', 'MD', 'WD', 'XD'],
  terminology: {
    pointLabel: 'Rally Point',
    setLabel: 'Game / Set',
    matchLabel: 'Match',
    implementLabel: 'Shuttlecock',
    playingAreaLabel: 'Court',
  },
};

/**
 * Multi-sport architecture registry: currently returns Badminton exclusively as the active sport.
 * Additional sports (Cricket, Football, Volleyball, Basketball, etc.) plug into this registry
 * without restructuring navigation, scheduling, or registration components.
 */
export const SPORT_PROFILE_REGISTRY: readonly SportProfile[] = [ACTIVE_SPORT_PROFILE];

export function getActiveSportProfile(): SportProfile {
  return ACTIVE_SPORT_PROFILE;
}
