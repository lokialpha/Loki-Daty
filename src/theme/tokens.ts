export type ThemeColors = {
  birthday: string;
  anniversary: string;
  custom: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  dangerSoft: string;
  warningSoft: string;
  celebrateCoral: string;
  celebrateGold: string;
  celebrateTeal: string;
  celebrateBlue: string;
  celebrateLavender: string;
  birthdaySoft: string;
  anniversarySoft: string;
  customSoft: string;
  countdownSoft: string;
  countdownText: string;
};

export const lightColors: ThemeColors = {
  background: '#F1F2E8',
  surface: '#FCFDF6',
  surfaceAlt: '#E8EDDE',
  border: '#D8DECF',
  textPrimary: '#16271F',
  textSecondary: '#3C5146',
  textMuted: '#53655C',
  accent: '#145540',
  accentSoft: '#DDEFA1',
  accentText: '#FFFFFF',
  danger: '#B42643',
  dangerSoft: '#FFE8EF',
  warningSoft: '#FFF1CB',
  celebrateCoral: '#FF796E',
  celebrateGold: '#FFC855',
  celebrateTeal: '#32B99C',
  celebrateBlue: '#608BFA',
  celebrateLavender: '#ABA0FA',
  birthday: '#BD345C',
  birthdaySoft: '#FFDFE7',
  anniversary: '#2851BC',
  anniversarySoft: '#DFE9FF',
  custom: '#006F5D',
  customSoft: '#DDEEE1',
  countdownSoft: '#FFF0BF',
  countdownText: '#81500A',
};

export const darkColors: ThemeColors = {
  background: '#111D17',
  surface: '#1B2A21',
  surfaceAlt: '#25382C',
  border: '#3B5144',
  textPrimary: '#F1F6ED',
  textSecondary: '#C9D8CD',
  textMuted: '#AABFAF',
  accent: '#DDF397',
  accentSoft: '#344B30',
  accentText: '#1C301A',
  danger: '#FFB3BD',
  dangerSoft: '#4D2637',
  warningSoft: '#45391E',
  celebrateCoral: '#FF907F',
  celebrateGold: '#FFD06B',
  celebrateTeal: '#48DABD',
  celebrateBlue: '#92BFFF',
  celebrateLavender: '#CAB9FF',
  birthday: '#FFA4BE',
  birthdaySoft: '#49263C',
  anniversary: '#A4BFFF',
  anniversarySoft: '#243966',
  custom: '#6AE7C7',
  customSoft: '#153F3C',
  countdownSoft: '#46371C',
  countdownText: '#FFDC80',
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
} as const;

export const radius = {
  md: 14,
  lg: 20,
  xl: 28,
} as const;
