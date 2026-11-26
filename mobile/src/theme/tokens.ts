// Tag & Plate design tokens. Mirrors design-system/tokens.json and COLORS.md.
// Components consume these through useTheme(); no raw hex values outside src/theme
// (enforced by src/theme/theme.test.ts).
// This file has no runtime imports, so Node's test runner can load it directly.

const light = {
  // surfaces
  bgApp: '#EEF0EC', // background: soft concrete grey
  bgSurface: '#FFFFFF', // primary surface: cards, sheets, lists
  bgSurfaceSecondary: '#F6F7F5', // secondary surface: grouped rows, nav bar
  bgElevated: '#FFFFFF', // elevated surface: modals, bottom sheets
  bgTag: '#EBD39A', // manila job tag
  tagEdge: '#C9A65A',
  // text
  textPrimary: '#172026',
  textSecondary: '#4D5B66',
  textMuted: '#5E6B75',
  textDisabled: '#7A8791',
  textOnPrimary: '#FFFFFF',
  tagText: '#172026', // text printed on the manila tag
  tagTextSecondary: '#4D5B66',
  // actions
  primary: '#0B6466', // Peacock teal
  primaryPressed: '#084C4E',
  primaryTint: '#E3F1F0',
  accentSecondary: '#7D5F18', // manila-derived accent (text-safe)
  buttonPrimaryBg: '#0B6466',
  buttonPrimaryText: '#FFFFFF',
  // lines
  borderSubtle: '#C9D0D4',
  borderStrong: '#7A8791',
  divider: '#D5DADD',
  totalRule: '#172026', // heavy rule above bill totals
  // inputs
  inputBg: '#FFFFFF',
  inputBorder: '#7A8791',
  inputBorderFocus: '#0B6466',
  placeholder: '#7A8791',
  // disabled
  disabledBg: '#E4E7E3',
  disabledFg: '#6B7780',
  // semantic
  successFg: '#165C2D',
  successBg: '#E6F4EA',
  warningFg: '#7A3E00',
  warningBg: '#FFF1D6',
  dangerFg: '#8F1C13',
  dangerBg: '#FDECEA',
  dangerSolid: '#B42318',
  infoFg: '#1F5FBF',
  infoBg: '#E4EDFB',
  // chrome
  navBg: '#F6F7F5',
  navBorder: '#C9D0D4',
  dockBg: '#FFFFFF',
  dockBorder: '#C9D0D4',
  plateWarning: '#7A3E00', // dashed edge on unverified plates
  scrim: 'rgba(23,32,38,0.4)', // modal overlay
};

export type Colors = { readonly [K in keyof typeof light]: string };

const dark: Colors = {
  bgApp: '#0F1519', // deep charcoal, not pure black
  bgSurface: '#182127',
  bgSurfaceSecondary: '#141C21',
  bgElevated: '#202B32',
  bgTag: '#D9BE7E', // dimmed manila; tag text stays dark
  tagEdge: '#A88B4C',
  textPrimary: '#E8ECEA',
  textSecondary: '#A3B0B8',
  textMuted: '#8E9BA3',
  textDisabled: '#5E6B74',
  textOnPrimary: '#0F1519',
  tagText: '#172026',
  tagTextSecondary: '#384049', // darker than light theme: the dimmed manila needs it for 4.5:1
  primary: '#4FC2BA',
  primaryPressed: '#7AD6CF',
  primaryTint: '#12302F',
  accentSecondary: '#D9BE7E',
  buttonPrimaryBg: '#4FC2BA',
  buttonPrimaryText: '#0F1519',
  borderSubtle: '#26323A',
  borderStrong: '#5E6B74',
  divider: '#2A363E',
  totalRule: '#E8ECEA',
  inputBg: '#121A1F',
  inputBorder: '#6A7781',
  inputBorderFocus: '#4FC2BA',
  placeholder: '#7F8C94',
  disabledBg: '#222C33',
  disabledFg: '#7F8C94',
  successFg: '#6CCB8A',
  successBg: '#12291A',
  warningFg: '#F0A848',
  warningBg: '#33230C',
  dangerFg: '#FF8A7A',
  dangerBg: '#3A1714',
  dangerSolid: '#D93A2B',
  infoFg: '#8DB4F5',
  infoBg: '#142338',
  navBg: '#121A1F',
  navBorder: '#2A363E',
  dockBg: '#182127',
  dockBorder: '#2A363E',
  plateWarning: '#F0A848',
  scrim: 'rgba(0,0,0,0.6)',
};

export const palette = { light: light as Colors, dark } as const;
export type Scheme = keyof typeof palette;

export type JobStatusKey = 'draft' | 'open' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';
export type StatusLook = { bg: string; fg: string; border?: string };

/** Job status chips: colour + icon + word (never colour alone). */
export function jobStatusColors(c: Colors): Record<JobStatusKey, StatusLook> {
  return {
    draft: { bg: 'transparent', fg: c.textSecondary, border: c.borderStrong },
    open: { bg: c.bgSurface, fg: c.textPrimary, border: c.borderStrong },
    in_progress: { bg: c.infoBg, fg: c.infoFg },
    ready: { bg: c.successBg, fg: c.successFg },
    delivered: { bg: c.divider, fg: c.textPrimary },
    cancelled: { bg: c.dangerBg, fg: c.dangerFg },
  };
}

export type StockStatusKey = 'ok' | 'low' | 'out';

/** Inventory status: in stock / running low / out or negative. */
export function stockStatusColors(c: Colors): Record<StockStatusKey, StatusLook> {
  return {
    ok: { bg: c.bgSurfaceSecondary, fg: c.textSecondary },
    low: { bg: c.warningBg, fg: c.warningFg },
    out: { bg: c.dangerBg, fg: c.dangerFg },
  };
}

/** Physical number-plate colours: real-world objects, identical in both themes. */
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
