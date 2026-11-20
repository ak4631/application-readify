export const Typography = {
  h1: 36,
  h2: 28,
  h3: 22,
  body: 16,
  caption: 14,
  small: 12,
};

export const Fonts = {
  body: {
    400: 'DMSans-Regular',
    500: 'DMSans-Medium',
    600: 'DMSans-SemiBold',
    700: 'DMSans-Bold',
    800: 'DMSans-Bold',
    900: 'DMSans-Bold',
  },
  heading: {
    400: 'Manrope-Regular',
    500: 'Manrope-Medium',
    600: 'Manrope-SemiBold',
    700: 'Manrope-Bold',
    800: 'Manrope-ExtraBold',
    900: 'Manrope-ExtraBold',
  },
} as const;

export function brandFont(weight: string | number = 400, heading = false) {
  const numeric = weight === 'bold' ? 700 : Number(weight) || 400;
  const step = Math.max(
    400,
    Math.min(900, Math.round(numeric / 100) * 100),
  ) as keyof typeof Fonts.body;
  return Fonts[heading ? 'heading' : 'body'][step];
}
