export interface DurusPalette {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  accent: string;
  border: string;
  danger: string;
  success: string;
  cardShadow: string;
  heroBg: string;
  heroBorder: string;
  heroGlowA: string;
  heroGlowB: string;
  gold: string;
  goldSoft: string;
  emerald: string;
  emeraldSoft: string;
  sapphire: string;
  sapphireSoft: string;
  violet: string;
  violetSoft: string;
  rose: string;
  roseSoft: string;
  amber: string;
  amberSoft: string;
  cyan: string;
  cyanSoft: string;
  indigo: string;
  indigoSoft: string;
}

export const RAINBOW_SEGMENTS = [
  '#F59E0B',
  '#10B981',
  '#14B8A6',
  '#E11D48',
  '#3B82F6',
] as const;

export const LIGHT_PALETTE: DurusPalette = {
  isDark: false,
  background: '#F2F6F8',
  surface: '#FFFFFF',
  surfaceElevated: '#E6EFF2',
  text: '#0C1B22',
  textMuted: '#4D656E',
  primary: '#0D9488',
  primarySoft: '#CCFBF1',
  accent: '#D97706',
  border: '#CFE0E5',
  danger: '#E11D48',
  success: '#10B981',
  cardShadow: 'rgba(6, 59, 50, 0.12)',
  heroBg: '#07322A',
  heroBorder: 'rgba(251, 191, 36, 0.38)',
  heroGlowA: 'rgba(20, 184, 166, 0.22)',
  heroGlowB: 'rgba(251, 191, 36, 0.18)',
  gold: '#D97706',
  goldSoft: '#FEF3C7',
  emerald: '#059669',
  emeraldSoft: '#D1FAE5',
  sapphire: '#2563EB',
  sapphireSoft: '#DBEAFE',
  violet: '#6366F1',
  violetSoft: '#E0E7FF',
  rose: '#E11D48',
  roseSoft: '#FFE4E6',
  amber: '#EA580C',
  amberSoft: '#FFEDD5',
  cyan: '#0284C7',
  cyanSoft: '#E0F2FE',
  indigo: '#4F46E5',
  indigoSoft: '#E0E7FF',
};

export const DARK_PALETTE: DurusPalette = {
  isDark: true,
  background: '#060E17',
  surface: '#0B1726',
  surfaceElevated: '#122337',
  text: '#F1F5F9',
  textMuted: '#8CA4BA',
  primary: '#14B8A6',
  primarySoft: 'rgba(20, 184, 166, 0.18)',
  accent: '#FBBF24',
  border: '#1B3047',
  danger: '#FB7185',
  success: '#34D399',
  cardShadow: 'rgba(0, 0, 0, 0.5)',
  heroBg: '#07322A',
  heroBorder: 'rgba(251, 191, 36, 0.38)',
  heroGlowA: 'rgba(20, 184, 166, 0.22)',
  heroGlowB: 'rgba(251, 191, 36, 0.15)',
  gold: '#FBBF24',
  goldSoft: 'rgba(251, 191, 36, 0.16)',
  emerald: '#34D399',
  emeraldSoft: 'rgba(16, 185, 129, 0.18)',
  sapphire: '#60A5FA',
  sapphireSoft: 'rgba(59, 130, 246, 0.18)',
  violet: '#A78BFA',
  violetSoft: 'rgba(99, 102, 241, 0.2)',
  rose: '#FB7185',
  roseSoft: 'rgba(244, 63, 94, 0.18)',
  amber: '#FB923C',
  amberSoft: 'rgba(245, 158, 11, 0.18)',
  cyan: '#38BDF8',
  cyanSoft: 'rgba(14, 165, 233, 0.18)',
  indigo: '#818CF8',
  indigoSoft: 'rgba(99, 102, 241, 0.2)',
};

export interface CategoryAccent {
  color: string;
  soft: string;
  spine: string;
  solidBg: string;
  cardBg: string;
  cardBorder: string;
  badgeBg: string;
}

export function getCategoryAccent(
  category: string | undefined,
  palette: DurusPalette
): CategoryAccent {
  const key = (category || '').toLowerCase();
  const dark = palette.isDark;

  if (
    key.includes('aqeedah') ||
    key.includes('tawheed') ||
    key.includes('ዐቂዳ') ||
    key.includes('عقيدة')
  ) {
    return {
      color: dark ? '#2DD4BF' : '#0F766E',
      soft: dark ? 'rgba(20, 184, 166, 0.18)' : '#CCFBF1',
      spine: '#064E3B',
      solidBg: '#14B8A6',
      cardBg: dark ? '#082626' : '#F0FDFA',
      cardBorder: dark ? '#115E59' : '#99F6E4',
      badgeBg: dark ? 'rgba(20, 184, 166, 0.18)' : '#CCFBF1',
    };
  }
  if (key.includes('manhaj') || key.includes('dawah') || key.includes('መንሀጅ') || key.includes('منهج')) {
    return {
      color: dark ? '#A5B4FC' : '#4338CA',
      soft: dark ? 'rgba(99, 102, 241, 0.2)' : '#E0E7FF',
      spine: '#312E81',
      solidBg: '#6366F1',
      cardBg: dark ? '#141538' : '#EEF2FF',
      cardBorder: dark ? '#3730A3' : '#C7D2FE',
      badgeBg: dark ? 'rgba(99, 102, 241, 0.22)' : '#E0E7FF',
    };
  }
  if (
    key.includes('tafsir') ||
    key.includes('tajweed') ||
    key.includes('quran') ||
    key.includes('ተፍሲር') ||
    key.includes('تفسير')
  ) {
    return {
      color: dark ? '#34D399' : '#047857',
      soft: dark ? 'rgba(16, 185, 129, 0.18)' : '#D1FAE5',
      spine: '#065F46',
      solidBg: '#10B981',
      cardBg: dark ? '#06261E' : '#ECFDF5',
      cardBorder: dark ? '#065F46' : '#A7F3D0',
      badgeBg: dark ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5',
    };
  }
  if (key.includes('hadith') || key.includes('ሐዲስ') || key.includes('حديث')) {
    return {
      color: dark ? '#FBBF24' : '#B45309',
      soft: dark ? 'rgba(217, 119, 6, 0.22)' : '#FEF3C7',
      spine: '#78350F',
      solidBg: '#D97706',
      cardBg: dark ? '#261807' : '#FFFBEB',
      cardBorder: dark ? '#78350F' : '#FDE68A',
      badgeBg: dark ? 'rgba(217, 119, 6, 0.22)' : '#FEF3C7',
    };
  }
  if (key.includes('fiqh') || key.includes('ፊቅህ') || key.includes('فقه')) {
    return {
      color: dark ? '#60A5FA' : '#1D4ED8',
      soft: dark ? 'rgba(59, 130, 246, 0.2)' : '#DBEAFE',
      spine: '#1E3A8A',
      solidBg: '#3B82F6',
      cardBg: dark ? '#091A38' : '#EFF6FF',
      cardBorder: dark ? '#1E40AF' : '#BFDBFE',
      badgeBg: dark ? 'rgba(59, 130, 246, 0.2)' : '#DBEAFE',
    };
  }
  if (key.includes('usul') || key.includes('ኡሱል') || key.includes('أصول')) {
    return {
      color: dark ? '#F87171' : '#B91C1C',
      soft: dark ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
      spine: '#7F1D1D',
      solidBg: '#EF4444',
      cardBg: dark ? '#2A0F14' : '#FEF2F2',
      cardBorder: dark ? '#991B1B' : '#FECACA',
      badgeBg: dark ? 'rgba(239, 68, 68, 0.22)' : '#FEE2E2',
    };
  }
  if (
    key.includes('arabic') ||
    key.includes('ዓረብኛ') ||
    key.includes('لغة') ||
    key.includes('nahw') ||
    key.includes('sarf')
  ) {
    return {
      color: dark ? '#38BDF8' : '#0369A1',
      soft: dark ? 'rgba(14, 165, 233, 0.2)' : '#E0F2FE',
      spine: '#0C4A6E',
      solidBg: '#0EA5E9',
      cardBg: dark ? '#072235' : '#F0F9FF',
      cardBorder: dark ? '#075985' : '#BAE6FD',
      badgeBg: dark ? 'rgba(14, 165, 233, 0.22)' : '#E0F2FE',
    };
  }
  return {
    color: dark ? '#F472B6' : '#BE185D',
    soft: dark ? 'rgba(236, 72, 153, 0.2)' : '#FCE7F3',
    spine: '#831843',
    solidBg: '#EC4899',
    cardBg: dark ? '#2A0C22' : '#FDF2F8',
    cardBorder: dark ? '#9D174D' : '#FBCFE8',
    badgeBg: dark ? 'rgba(236, 72, 153, 0.22)' : '#FCE7F3',
  };
}

export const FONT_FAMILY = {
  regular: 'NotoSansEthiopic_400Regular',
  medium: 'NotoSansEthiopic_500Medium',
  bold: 'NotoSansEthiopic_700Bold',
};

export const CARD_ELEVATION = {
  shadowColor: '#020617',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.16,
  shadowRadius: 10,
  elevation: 3,
};
