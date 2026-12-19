export interface DurusPalette {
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

export const LIGHT_PALETTE: DurusPalette = {
  background: '#F2F7F5',
  surface: '#FFFFFF',
  surfaceElevated: '#E8F1EE',
  text: '#0F1E1A',
  textMuted: '#536761',
  primary: '#047857',
  primarySoft: '#D1FAE5',
  accent: '#D97706',
  border: '#D4E3DD',
  danger: '#E11D48',
  success: '#16A34A',
  cardShadow: 'rgba(4, 120, 87, 0.12)',
  heroBg: '#063B32',
  heroBorder: 'rgba(245, 197, 66, 0.35)',
  heroGlowA: 'rgba(45, 212, 191, 0.18)',
  heroGlowB: 'rgba(245, 158, 11, 0.18)',
  gold: '#D97706',
  goldSoft: '#FEF3C7',
  emerald: '#059669',
  emeraldSoft: '#D1FAE5',
  sapphire: '#2563EB',
  sapphireSoft: '#DBEAFE',
  violet: '#7C3AED',
  violetSoft: '#EDE9FE',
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
  background: '#071210',
  surface: '#10211D',
  surfaceElevated: '#18302A',
  text: '#ECFDF5',
  textMuted: '#91B0A6',
  primary: '#2DD4BF',
  primarySoft: 'rgba(45, 212, 191, 0.16)',
  accent: '#FBBF24',
  border: '#203B34',
  danger: '#FB7185',
  success: '#4ADE80',
  cardShadow: 'rgba(0, 0, 0, 0.45)',
  heroBg: '#052B25',
  heroBorder: 'rgba(251, 191, 36, 0.35)',
  heroGlowA: 'rgba(45, 212, 191, 0.22)',
  heroGlowB: 'rgba(251, 191, 36, 0.16)',
  gold: '#FBBF24',
  goldSoft: 'rgba(251, 191, 36, 0.16)',
  emerald: '#34D399',
  emeraldSoft: 'rgba(52, 211, 153, 0.16)',
  sapphire: '#60A5FA',
  sapphireSoft: 'rgba(96, 165, 250, 0.16)',
  violet: '#A78BFA',
  violetSoft: 'rgba(167, 139, 250, 0.16)',
  rose: '#FB7185',
  roseSoft: 'rgba(251, 113, 133, 0.16)',
  amber: '#FB923C',
  amberSoft: 'rgba(251, 146, 60, 0.16)',
  cyan: '#38BDF8',
  cyanSoft: 'rgba(56, 189, 248, 0.16)',
  indigo: '#818CF8',
  indigoSoft: 'rgba(129, 140, 248, 0.16)',
};

export interface CategoryAccent {
  color: string;
  soft: string;
  spine: string;
}

export function getCategoryAccent(
  category: string | undefined,
  palette: DurusPalette
): CategoryAccent {
  const key = (category || '').toLowerCase();
  if (key.includes('aqeedah') || key.includes('tawheed') || key.includes('ዐቂዳ') || key.includes('عقيدة')) {
    return { color: palette.emerald, soft: palette.emeraldSoft, spine: '#064E3B' };
  }
  if (key.includes('hadith') || key.includes('ሐዲስ') || key.includes('حديث')) {
    return { color: palette.gold, soft: palette.goldSoft, spine: '#78350F' };
  }
  if (key.includes('usul') || key.includes('ኡሱል') || key.includes('أصول')) {
    return { color: palette.violet, soft: palette.violetSoft, spine: '#4C1D95' };
  }
  if (key.includes('fiqh') || key.includes('ፊቅህ') || key.includes('فقه')) {
    return { color: palette.sapphire, soft: palette.sapphireSoft, spine: '#1E3A8A' };
  }
  if (key.includes('arabic') || key.includes('ዓረብኛ') || key.includes('لغة') || key.includes('nahw') || key.includes('sarf')) {
    return { color: palette.cyan, soft: palette.cyanSoft, spine: '#0C4A6E' };
  }
  if (key.includes('tafsir') || key.includes('tajweed') || key.includes('quran') || key.includes('ተፍሲር') || key.includes('تفسير')) {
    return { color: palette.primary, soft: palette.primarySoft, spine: '#134E4A' };
  }
  if (key.includes('manhaj') || key.includes('dawah') || key.includes('መንሀጅ') || key.includes('منهج')) {
    return { color: palette.indigo, soft: palette.indigoSoft, spine: '#312E81' };
  }
  if (key.includes('other') || key.includes('fatwa') || key.includes('ሌሎች') || key.includes('فتوى')) {
    return { color: palette.rose, soft: palette.roseSoft, spine: '#881337' };
  }
  return { color: palette.emerald, soft: palette.emeraldSoft, spine: '#064E3B' };
}

export const FONT_FAMILY = {
  regular: 'NotoSansEthiopic_400Regular',
  medium: 'NotoSansEthiopic_500Medium',
  bold: 'NotoSansEthiopic_700Bold',
};

export const CARD_ELEVATION = {
  shadowColor: '#04523E',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 10,
  elevation: 3,
};
