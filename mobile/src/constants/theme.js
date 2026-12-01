// Design tokens: one place for colors, spacing, radius and type sizes.
// Water/blue theme with a light and a dark palette.

export const palettes = {
  light: {
    primary: '#0B74D1',
    primaryDark: '#075AA6',
    primarySoft: '#E3F1FD',
    accent: '#14B8A6',
    background: '#F5F9FD',
    card: '#FFFFFF',
    surface: '#EEF4FA',
    border: '#DDE7F1',
    text: '#0F1B2D',
    textMuted: '#5B6B80',
    success: '#16A34A',
    successSoft: '#DCFCE7',
    warning: '#D97706',
    warningSoft: '#FEF3C7',
    danger: '#DC2626',
    dangerSoft: '#FEE2E2',
    skeleton: '#E3EAF2',
    onPrimary: '#FFFFFF',
  },
  dark: {
    primary: '#3BA0F5',
    primaryDark: '#1D7FD4',
    primarySoft: '#11283F',
    accent: '#2DD4BF',
    background: '#0A121C',
    card: '#122030',
    surface: '#172838',
    border: '#22374C',
    text: '#EAF2FB',
    textMuted: '#93A6BC',
    success: '#4ADE80',
    successSoft: '#123222',
    warning: '#FBBF24',
    warningSoft: '#3A2C0E',
    danger: '#F87171',
    dangerSoft: '#3B1717',
    skeleton: '#1B2C3E',
    onPrimary: '#FFFFFF',
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };
export const font = { xs: 11, sm: 13, md: 15, lg: 17, xl: 20, xxl: 26, hero: 30 };

export const CATEGORIES = ['Water Purifiers', 'Dispensers', 'Pumps', 'Filters', 'Spares'];

// Ionicons name per category (used on chips and the home grid)
export const CATEGORY_ICONS = {
  'Water Purifiers': 'water',
  Dispensers: 'beaker',
  Pumps: 'speedometer',
  Filters: 'funnel',
  Spares: 'construct',
};
