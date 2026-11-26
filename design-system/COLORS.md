# Colours

> Contrast ratios below were **computed** (WCAG 2.x relative-luminance formula) on 2026-11-26, and every text/UI pair in §8 is re-checked automatically by `mobile/src/theme/theme.test.ts`. Re-verify on real devices in sunlight. Cheap LCDs crush mid-tones.
>
> **Source of truth:** `mobile/src/theme/tokens.ts`. `tokens.json` is generated from it. Components read colours only through `useTheme()`. A test fails if any raw hex or rgba appears outside `src/theme`.

## 1. Base palette

| Name | Hex | Role |
|---|---|---|
| Ink 900 | `#172026` | Primary text, plate characters, icons |
| Steel 600 | `#4D5B66` | Secondary text, inactive icons |
| Steel 400 | `#7A8791` | Strong borders, disabled text on white (UI only, ≥ 3:1) |
| Steel 200 | `#C9D0D4` | Hairline borders, dividers |
| Concrete 50 | `#EEF0EC` | App background (cool, slightly green-grey: workshop concrete, not cream) |
| White | `#FFFFFF` | Working surfaces: forms, sheets, lists |
| **Peacock 700** | `#0B6466` | **Primary action**, mic, focus ring, links |
| Peacock 800 | `#084C4E` | Pressed state of primary |
| Peacock 50 | `#E3F1F0` | Selected chip background, primary tint |
| **Manila 300** | `#EBD39A` | **Job tag** surface (the signature element) |
| Manila 500 | `#C9A65A` | Tag hole ring, tag edge |

## 2. Semantic tokens (light theme)

| Token | Value | Contrast | Use |
|---|---|---|---|
| `bg.app` | Concrete 50 `#EEF0EC` | — | Screen background |
| `bg.surface` | `#FFFFFF` | — | Cards, sheets, inputs |
| `bg.tag` | Manila 300 `#EBD39A` | ink on it 11.3:1 | Job tag |
| `text.primary` | `#172026` | 16.5:1 on surface, 14.4:1 on app | Body, headings |
| `text.secondary` | `#4D5B66` | 7.0:1 surface, 6.1:1 app, 4.8:1 on tag | Meta, hints |
| `text.onPrimary` | `#FFFFFF` | 6.9:1 on Peacock 700 | Button labels |
| `action.primary` | `#0B6466` | 6.9:1 as text on white | Buttons, mic, links |
| `action.primaryPressed` | `#084C4E` | — | Pressed |
| `border.subtle` | `#C9D0D4` | decorative only | Dividers |
| `border.strong` | `#7A8791` | 3.7:1 | Input outlines (UI boundary ≥ 3:1) |
| `focus.ring` | `#0B6466`, 2 dp + 2 dp offset | — | Keyboard/D-pad focus |
| `success.fg` / `success.bg` | `#165C2D` / `#E6F4EA` | 7.1:1 | Paid, saved, ready |
| `warning.fg` / `warning.bg` | `#7A3E00` / `#FFF1D6` | 7.5:1 | **Needs review / not mentioned**, low stock, due |
| `danger.fg` / `danger.bg` | `#8F1C13` / `#FDECEA` | 7.8:1 | Errors, void, destructive |
| `danger.solid` | `#B42318` | 6.6:1 white text | Destructive button |
| `info.fg` | `#1F5FBF` | 6.1:1 | In-progress status, info banners |

**Colour is never the only signal.** Every status also carries an icon and a word.

## 3. Job status colours

| Status (API) | UI label | Chip style | Icon (Lucide) |
|---|---|---|---|
| `draft` | Draft | dashed `border.strong` outline, `text.secondary` | `file-pen` |
| `open` | Waiting | `bg.surface`, steel outline | `clock` |
| `in_progress` | Working | `info.fg` text on `#E4EDFB` | `wrench` |
| `ready` | Ready | `success.fg` on `success.bg` | `circle-check` |
| `delivered` | Delivered | Ink 900 text on Steel 200 | `bike` |
| `cancelled` | Cancelled | `danger.fg` on `danger.bg`, strike label | `circle-x` |

Bill payment status: **Paid** (success), **Part paid** (warning), **Due** (warning, bold amount), **Void** (danger, strikethrough number).

## 4. AI provenance colours (voice review)

| Provenance | Treatment |
|---|---|
| **Heard** (from voice, with evidence) | Peacock 50 background, small `mic` glyph, evidence quote on tap |
| **From parts list** (matched inventory price) | White, `package` glyph, "Parts list" label |
| **You entered / edited** | Plain white, no badge (the default "trusted" look) |
| **Not mentioned (needs you)** | `warning.bg` fill, 2 dp `warning.fg` dashed border, "Not mentioned — add" label |
| **Low confidence** | `warning.bg` fill, solid border, "Check this" label |

## 5. Plate colours (`<RegPlate>`)

| Plate | Background | Characters | Strip |
|---|---|---|---|
| Private (default) | `#FFFFFF`, 2 dp `#111111` border | `#111111` | IND strip `#1D4E9E` with white text (8.0:1) |
| Commercial | `#F7D117` | `#111111` (12.7:1) | same |
| EV (vehicle segment `ev_*`) | `#1F7A3F` | `#FFFFFF` (5.4:1) | same |

The current schema has no commercial flag, so the plate defaults to private, and EV is derived from `vehicle_models.segment`. A commercial plate colour is **future, not MVP**. We don't change the schema for it.

## 6. Dark theme

Users choose **Light**, **Dark** or **System default** (More → Appearance). The default is **System default**. The choice is stored on the phone and applied before the splash screen hides, so there's no flash.

| Token | Dark value | Contrast |
|---|---|---|
| `bg.app` | `#0F1519` | — |
| `bg.surface` | `#182127` | — |
| `bg.tag` | `#D9BE7E` (dimmed manila, ink text) | 9.1:1 |
| `text.primary` | `#E8ECEA` | 15.4:1 on app |
| `text.secondary` | `#A3B0B8` | 7.4:1 on surface |
| `action.primary` | `#4FC2BA` | 7.6:1 on surface. Button label uses `#0F1519` (8.6:1) |
| `warning.fg` | `#F0A848` | 8.1:1 |
| `danger.fg` | `#FF8A7A` | 7.1:1 |
| `success.fg` | `#6CCB8A` | 8.2:1 |
| `border.strong` | `#5E6B74` | — |

Plates keep their real colours in dark mode, because they're physical objects. The job tag stays manila but dimmed.

## 7. Appearance setting (implemented)

| Option | Behaviour |
|---|---|
| Light | Always the light palette |
| Dark | Always the dark palette |
| System default (initial) | Follows Android's dark-theme setting and updates live when it changes |

- Switching is immediate: no restart, and every screen re-renders from `useTheme()`.
- Persisted in the device keystore under `wrenchly.appearance`. If storage fails, the app falls back to System default.
- Native UI (alerts, pickers) follows the choice via `Appearance.setColorScheme('light' | 'dark' | 'auto')`.
- Android system bars: the status bar icons come from `<StatusBar style>`. Navigation bar buttons come from `expo-navigation-bar` `setStyle`, with `enforceContrast: false` in a build. The root window background is set through `expo-system-ui`.
- The splash screen has a dark variant. It follows the phone's setting, because it's drawn before the app can read the stored choice.

## 8. Semantic tokens (both themes)

| Token | Light | Dark | Use |
|---|---|---|---|
| `bgApp` | `#EEF0EC` | `#0F1519` | Screen background (concrete / deep charcoal) |
| `bgSurface` | `#FFFFFF` | `#182127` | Cards, lists, forms |
| `bgSurfaceSecondary` | `#F6F7F5` | `#141C21` | Grouped rows, neutral badges |
| `bgElevated` | `#FFFFFF` | `#202B32` | Bottom sheets, modals |
| `textPrimary` / `textSecondary` / `textMuted` | `#172026` / `#4D5B66` / `#5E6B75` | `#E8ECEA` / `#A3B0B8` / `#8E9BA3` | Text hierarchy (all ≥ 4.5:1 on every surface) |
| `primary` / `buttonPrimaryBg` | `#0B6466` | `#4FC2BA` | Peacock teal |
| `buttonPrimaryText` | `#FFFFFF` | `#0F1519` | Label on primary buttons |
| `accentSecondary` | `#7D5F18` | `#D9BE7E` | Manila-derived accent (text-safe) |
| `inputBg` / `inputBorder` / `inputBorderFocus` | `#FFFFFF` / `#7A8791` / `#0B6466` | `#121A1F` / `#6A7781` / `#4FC2BA` | Text fields |
| `placeholder` | `#7A8791` | `#7F8C94` | Placeholder text (≥ 3:1) |
| `disabledBg` / `disabledFg` | `#E4E7E3` / `#6B7780` | `#222C33` / `#7F8C94` | Disabled buttons (no opacity hacks) |
| `divider` | `#D5DADD` | `#2A363E` | Row separators |
| `navBg` / `navBorder` | `#F6F7F5` / `#C9D0D4` | `#121A1F` / `#2A363E` | Bottom tab bar |
| `dockBg` / `dockBorder` | `#FFFFFF` / `#C9D0D4` | `#182127` / `#2A363E` | Fixed action dock and bottom action bars |
| `tagText` / `tagTextSecondary` | `#172026` / `#4D5B66` | `#172026` / `#384049` | Text on the manila job tag (the dark-theme secondary is darker for 4.5:1 on dimmed manila) |
| `plateWarning` | `#7A3E00` | `#F0A848` | Dashed edge on unverified plates |
| `totalRule` | `#172026` | `#E8ECEA` | Heavy rule above bill totals |
| `scrim` | `rgba(23,32,38,0.4)` | `rgba(0,0,0,0.6)` | Modal overlay |

Status maps come from `jobStatusColors(colors)` (draft / open / in progress / ready / delivered / cancelled) and `stockStatusColors(colors)` (ok / low / out). Each status is also shown with an icon and a word.

## 9. Don'ts
- No gradients, no tinted shadows, no translucent "glass" panels.
- Don't use Peacock for anything that isn't actionable or selected.
- Don't use red for "due" amounts. Due is a normal business state (warning), not an error.
- Don't put text on photos.
