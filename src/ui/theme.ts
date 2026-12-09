/**
 * Belge Karart görsel tasarım sistemi: İsviçre Arşiv & Mühür Estetiği.
 *
 * %90 Sıcak Arşiv Kâğıdı + Karbon Mürekkep, %10 Arşiv Mühür Yeşili.
 * İnternet/CDN fontu kullanılmaz; yalnızca Android sistem yazı tipleri.
 */
import type { TextStyle } from 'react-native';

/** Kırmızı çizgi 5: her dokunma alanı en az 56 dp. */
export const MIN_TOUCH = 56;

export const COLORS = {
  // Yüzeyler
  bgCanvas: '#F4F3EF',
  bgSurface: '#FFFFFF',
  bgSurfaceSubtle: '#EBEAE4',
  bgEditorStage: '#1B1C1E',
  bgCameraChrome: '#121315',
  backdrop: 'rgba(18, 19, 21, 0.62)',

  // Mürekkep (Metin & İkon)
  inkPrimary: '#141517',
  inkSecondary: '#4A4D52',
  inkTertiary: '#62656B',
  inkOnPrimary: '#FFFFFF',
  inkOnDark: '#F4F3EF',
  inkOnDarkMuted: '#A8ABB0',

  // Nötr Eylem
  primary: '#141517',
  primaryPressed: '#2A2C30',

  // Güven / Koruma Vurgusu (Arşiv Mühür Yeşili)
  accentTrust: '#0E513D',
  accentTrustPressed: '#0A3D2E',
  accentTrustSoft: '#E6F1EC',
  accentTrustBorder: '#B4D4C6',
  accentTrustOnDark: '#47B894',
  inkOnTrust: '#FFFFFF',

  // Sınırlar (Hairline)
  borderSubtle: '#DFDDD6',
  borderDefault: '#C4C2B9',
  borderStrong: '#787771',
  borderOnDark: '#323438',

  // Anlamsal Durumlar
  warning: '#8C4600',
  warningSoft: '#FDF3E6',
  warningBorder: '#E6C396',
  danger: '#A61C1C',
  dangerSoft: '#FBECEC',
  dangerBorder: '#E5B4B4',
  dangerPressed: '#841515',

  // Düzenleyici Taslak & Seçim Katmanı (Yalnız UI; çıktıda görünmez)
  draftFill: 'rgba(20, 21, 23, 0.50)',
  draftStrokeOuter: '#000000',
  draftStrokeInner: '#FFFFFF',
  selectedBoxStroke: '#47B894',

  // Geriye dönük uyumluluk takma adları
  background: '#F4F3EF',
  surface: '#FFFFFF',
  text: '#141517',
  muted: '#4A4D52',
  onPrimary: '#FFFFFF',
  border: '#C4C2B9',
} as const;

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  section: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  sheet: 24,
  pill: 9999,
} as const;

export const BORDER = {
  hairline: 1,
  focus: 1.5,
  reticle: 2,
} as const;

export const TYPOGRAPHY: Record<
  'display' | 'title' | 'section' | 'body' | 'bodyCompact' | 'cta' | 'chip' | 'badge',
  TextStyle
> = {
  display: {
    fontFamily: 'sans-serif-medium',
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.5,
    includeFontPadding: false,
  },
  title: {
    fontFamily: 'sans-serif-medium',
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  section: {
    fontFamily: 'sans-serif-medium',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.1,
    includeFontPadding: false,
  },
  body: {
    fontFamily: 'sans-serif',
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '400',
    includeFontPadding: false,
  },
  bodyCompact: {
    fontFamily: 'sans-serif',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    includeFontPadding: false,
  },
  cta: {
    fontFamily: 'sans-serif-medium',
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: 0.1,
    includeFontPadding: false,
  },
  chip: {
    fontFamily: 'sans-serif-medium',
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '500',
    letterSpacing: 0.1,
    includeFontPadding: false,
  },
  badge: {
    fontFamily: 'sans-serif-medium',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
    includeFontPadding: false,
  },
};
