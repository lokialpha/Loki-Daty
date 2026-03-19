export type ThemeColors = {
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
  background: '#FFF7E8',
  surface: '#FFFCF4',
  surfaceAlt: '#FFF1C8',
  border: '#E7D3A7',
  textPrimary: '#35281D',
  textSecondary: '#6B5B46',
  textMuted: '#8C7A61',
  accent: '#D97706',
  accentSoft: '#FCE3B0',
  accentText: '#FFF9EF',
  danger: '#A33D2C',
  dangerSoft: '#F9E2D8',
  warningSoft: '#FFF1C9',
  celebrateCoral: '#F28C45',
  celebrateGold: '#F6C85F',
  celebrateTeal: '#61C8B9',
  celebrateBlue: '#79A8FF',
  celebrateLavender: '#D7C4FF',
  birthdaySoft: '#FFE8C4',
  anniversarySoft: '#E6F2FF',
  customSoft: '#E3F7F2',
  countdownSoft: '#FFF0B7',
  countdownText: '#8B5921',
};

export const darkColors: ThemeColors = {
  background: '#130F0A',
  surface: '#1D170F',
  surfaceAlt: '#2A2014',
  border: '#4B3A24',
  textPrimary: '#F7E7CD',
  textSecondary: '#D8C2A0',
  textMuted: '#A78F6D',
  accent: '#F59E0B',
  accentSoft: '#4C3413',
  accentText: '#1A1207',
  danger: '#FFB4A3',
  dangerSoft: '#4E241C',
  warningSoft: '#382B15',
  celebrateCoral: '#F7A26B',
  celebrateGold: '#F6C85F',
  celebrateTeal: '#6ED7C7',
  celebrateBlue: '#8DB5FF',
  celebrateLavender: '#CDB9FF',
  birthdaySoft: '#3D2B14',
  anniversarySoft: '#1F3448',
  customSoft: '#173A34',
  countdownSoft: '#4C3413',
  countdownText: '#FFD48C',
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
