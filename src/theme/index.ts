// 🎨 S-Tier Design System Tokens
// Updated with subtle Chinese-inspired accents

export const colors = {
  // Brand
  primary: '#6366F1', // Indigo 500
  primaryDark: '#4338CA', // Indigo 700
  primaryLight: '#818CF8', // Indigo 400
  secondary: '#EC4899', // Pink 500
  accent: '#8B5CF6', // Violet 500

  // Functional
  success: '#059669', // Jade green (more Chinese feel)
  successLight: '#D1FAE5', // Light jade
  warning: '#D97706', // Warm amber
  error: '#DC2626', // Vermilion red
  errorLight: '#FEE2E2', // Light rose
  info: '#3B82F6', // Blue 500

  // Backgrounds - Warm tones with more contrast
  background: '#F5F3EF', // Warmer, more visible
  backgroundWarm: '#EDE9E3', // Rice paper
  surface: '#FFFFFF',
  surfaceHighlight: '#F5F0E8', // Warm highlight with contrast

  // Text
  textPrimary: '#1E293B', // Slate 800 (ink black feel)
  textSecondary: '#64748B', // Slate 500
  textTertiary: '#94A3B8', // Slate 400
  textInverted: '#FFFFFF',

  // UI
  border: '#E7E5E4', // Warm stone border
  divider: '#F5F5F4', // Stone 100
  
  // Chinese-inspired accents (use sparingly)
  vermilion: '#C41E3A', // Deep Chinese red
  vermilionLight: '#FEE2E2', // Light rose
  jade: '#059669', // Jade green
  jadeLight: '#D1FAE5', // Light jade
  gold: '#D4AF37', // Gold accent
};

export const shadows = {
  sm: {
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  lg: {
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const typography = {
  h1: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  h2: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
  h3: { fontSize: 20, fontWeight: '600' },
  subtitle: { fontSize: 16, fontWeight: '500', color: colors.textSecondary },
  body: { fontSize: 16, fontWeight: '400', lineHeight: 24 },
  caption: { fontSize: 13, fontWeight: '500', color: colors.textTertiary },
};

