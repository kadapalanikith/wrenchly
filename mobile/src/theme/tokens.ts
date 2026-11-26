// Mirrors design-system/tokens.json (Tag & Plate, v0.1). Single source for colours, type, spacing.
// Keep in sync with tokens.json; a generator script is a planned follow-up (design/IMPLEMENTATION-PLAN.md D1).

export const palette = {
  light: {
    bgApp: '#EEF0EC',
    bgSurface: '#FFFFFF',
    bgTag: '#EBD39A',
    tagEdge: '#C9A65A',
    textPrimary: '#172026',
    textSecondary: '#4D5B66',
    textDisabled: '#7A8791',
    textOnPrimary: '#FFFFFF',
    primary: '#0B6466',
    primaryPressed: '#084C4E',
    primaryTint: '#E3F1F0',
    borderSubtle: '#C9D0D4',
    borderStrong: '#7A8791',
    successFg: '#165C2D',
    successBg: '#E6F4EA',
    warningFg: '#7A3E00',
    warningBg: '#FFF1D6',
    dangerFg: '#8F1C13',
    dangerBg: '#FDECEA',
    dangerSolid: '#B42318',
    infoFg: '#1F5FBF',
    infoBg: '#E4EDFB',
    scrim: 'rgba(23,32,38,0.4)',
  },
  dark: {
    bgApp: '#0F1519',
    bgSurface: '#182127',
    bgTag: '#D9BE7E',
    tagEdge: '#A88B4C',
    textPrimary: '#E8ECEA',
    textSecondary: '#A3B0B8',
    textDisabled: '#5E6B74',
    textOnPrimary: '#0F1519',
    primary: '#4FC2BA',
    primaryPressed: '#7AD6CF',
    primaryTint: '#12302F',
    borderSubtle: '#26323A',
    borderStrong: '#5E6B74',
    successFg: '#6CCB8A',
    successBg: '#12291A',
    warningFg: '#F0A848',
    warningBg: '#33230C',
    dangerFg: '#FF8A7A',
    dangerBg: '#3A1714',
    dangerSolid: '#D93A2B',
    infoFg: '#8DB4F5',
    infoBg: '#142338',
    scrim: 'rgba(0,0,0,0.6)',
  },
} as const;

export type Colors = { [K in keyof (typeof palette)['light']]: string };

export const plate = {
  private: { bg: '#FFFFFF', fg: '#111111', border: '#111111' },
  ev: { bg: '#1F7A3F', fg: '#FFFFFF', border: '#111111' },
  strip: { bg: '#1D4E9E', fg: '#FFFFFF' },
} as const;

export const fonts = {
  ui: 'Hind_400Regular',
  uiMedium: 'Hind_500Medium',
  uiSemi: 'Hind_600SemiBold',
  te: 'HindGuntur_400Regular',
  teSemi: 'HindGuntur_600SemiBold',
  ta: 'HindMadurai_400Regular',
  taSemi: 'HindMadurai_600SemiBold',
  data: 'BarlowSemiCondensed_600SemiBold',
  dataBold: 'BarlowSemiCondensed_700Bold',
} as const;

export const type = {
  display: { fontSize: 34, lineHeight: 40, fontFamily: fonts.dataBold },
  plateLg: { fontSize: 28, lineHeight: 32, fontFamily: fonts.dataBold, letterSpacing: 0.5 },
  plateMd: { fontSize: 20, lineHeight: 24, fontFamily: fonts.dataBold },
  title: { fontSize: 22, lineHeight: 30, fontFamily: fonts.uiSemi },
  heading: { fontSize: 18, lineHeight: 26, fontFamily: fonts.uiSemi },
  bodyLg: { fontSize: 18, lineHeight: 28, fontFamily: fonts.ui },
  body: { fontSize: 16, lineHeight: 24, fontFamily: fonts.ui },
  label: { fontSize: 16, lineHeight: 20, fontFamily: fonts.uiSemi },
  meta: { fontSize: 14, lineHeight: 20, fontFamily: fonts.ui },
  moneyLg: { fontSize: 28, lineHeight: 32, fontFamily: fonts.dataBold, fontVariant: ['tabular-nums'] as const },
  money: { fontSize: 18, lineHeight: 24, fontFamily: fonts.data, fontVariant: ['tabular-nums'] as const },
} as const;

export type TypeVariant = keyof typeof type;

export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;
export const size = { tapMin: 48, button: 56, buttonMd: 48, chip: 44, row: 64, rowPlate: 72, mic: 88, micDock: 60, dockButton: 52, micLg: 120, tabBar: 56, header: 56, maxContent: 560 } as const;
export const radius = { sm: 6, md: 10, lg: 16, full: 999, plate: 4, tag: 8 } as const;
export const motion = { press: 100, fast: 160, base: 220, slow: 320 } as const;
