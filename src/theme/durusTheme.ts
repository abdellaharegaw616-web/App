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
}

export const LIGHT_PALETTE: DurusPalette = {
  background: '#F6F7F4',
  surface: '#FFFFFF',
  surfaceElevated: '#EEF2EE',
  text: '#11181C',
  textMuted: '#5B6770',
  primary: '#0F766E',
  primarySoft: '#CCFBF1',
  accent: '#B45309',
  border: '#DCE3DD',
  danger: '#DC2626',
  success: '#15803D',
  cardShadow: 'rgba(15, 118, 110, 0.08)',
};

export const DARK_PALETTE: DurusPalette = {
  background: '#0D1412',
  surface: '#16201D',
  surfaceElevated: '#1F2D29',
  text: '#F1F5F3',
  textMuted: '#9BA8A2',
  primary: '#2DD4BF',
  primarySoft: '#134E4A',
  accent: '#F59E0B',
  border: '#273833',
  danger: '#F87171',
  success: '#4ADE80',
  cardShadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT_FAMILY = {
  regular: 'NotoSansEthiopic_400Regular',
  medium: 'NotoSansEthiopic_500Medium',
  bold: 'NotoSansEthiopic_700Bold',
};

export const CARD_ELEVATION = {
  shadowColor: '#0B4F44',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.07,
  shadowRadius: 8,
  elevation: 2,
};
