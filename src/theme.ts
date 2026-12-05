import { Platform, type ViewStyle } from 'react-native';

export const colors = {
  bg: '#F0F0F0',
  surface: '#FFFFFF',
  red: '#D92E2E',
  redPressed: '#B82424',
  redTint: '#FBE8E8',
  ink: '#1E1E1E',
  muted: '#6B6B6B',
  faint: '#9A9A9A',
  line: '#DADADA',
  scrim: 'rgba(20, 20, 20, 0.45)',
  /** Order marked as paid (P). */
  paid: '#2E8B3E',
  paidTint: '#E3F2E5',
  // Food marks only
  veg: '#2E8B3E',
  egg: '#C98A12',
  nonveg: '#D92E2E',
} as const;

export const fonts = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

export const radius = {
  card: 12,
  button: 10,
  pill: 999,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** One soft shadow, used for cards and sheets. */
export const shadow: ViewStyle = Platform.select<ViewStyle>({
  web: { boxShadow: '0 2px 10px rgba(0,0,0,0.08)' } as ViewStyle,
  default: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
})!;

export const shadowLifted: ViewStyle = Platform.select<ViewStyle>({
  web: { boxShadow: '0 -4px 24px rgba(0,0,0,0.12)' } as ViewStyle,
  default: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
})!;
