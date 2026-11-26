# Motion, Interaction and Haptics

## 1. Principles

1. **Motion answers an action.** The only idle animation in the app is the recording indicator.
2. **Fast.** A garage counter is not a showroom. Nothing blocks input while it animates.
3. **GPU-only:** animate `transform` and `opacity` only, never `width`, `height`, `top` or colour on the JS thread (Vercel `animation-gpu-properties`).
4. **UI-thread:** Reanimated worklets plus Gesture Handler. Computed values via `useDerivedValue` (Vercel `animation-derived-value`).
5. **Respect Reduce motion:** `useReducedMotion()` (Reanimated) swaps every movement for an instant change or a ≤ 100 ms opacity fade. The recording pulse becomes a static ring and a blinking (1 Hz) dot.
6. **Budget device test:** every animation must hold 60 fps on the M1 reference device (a ~₹10k Android, 4 GB RAM) with the JS thread busy.

**Libraries:** `react-native-reanimated` and `react-native-gesture-handler` (versions bundled with the chosen Expo SDK), `@gorhom/bottom-sheet`, `expo-haptics`. **No Lottie in MVP.** The two candidate uses (success check, processing) are done with Reanimated plus an SVG stroke at a fraction of the size. Revisit only if onboarding illustrations prove valuable in testing.

## 2. Motion tokens

| Token | Value | Use |
|---|---|---|
| `duration.instant` | 0 ms | Reduce motion |
| `duration.press` | 100 ms | Press scale/opacity |
| `duration.fast` | 160 ms | Chips, toggles, fades |
| `duration.base` | 220 ms | Screen push, sheet, status change |
| `duration.slow` | 320 ms | Success check draw |
| `easing.standard` | `Easing.bezier(0.2, 0, 0, 1)` | Most transitions |
| `easing.exit` | `Easing.bezier(0.3, 0, 1, 1)` | Dismissals |
| `spring.snappy` | `{ damping: 20, stiffness: 300, mass: 1 }` | Sheets, tag highlight |

## 3. Specifications

| Interaction | Spec |
|---|---|
| **Navigation** | Native stack (Expo Router native stack, per Vercel `navigation-native-navigators`). Android default slide/fade; no custom JS transitions. Tabs: native bottom tabs, no animation. |
| **Button press** | Scale 1 → 0.97 + pressed colour, `duration.press`. Release springs back. Disabled: no feedback. |
| **Chip select** | Background crossfade + check icon scale 0.6 → 1, `duration.fast`, haptic `selection`. |
| **MicButton idle** | Static. (A coach-mark pulse ×2 on first launch only.) |
| **Recording** | Ring around the mic scales 1 → 1.15 and opacity 0.5 → 0 in a 1.2 s loop. Level bars (5 bars) driven by mic metering (≈ 10 Hz updates) via a shared value; height via `scaleY`. Timer text updates once per second. Haptic `impactMedium` on start and `impactLight` on stop. |
| **Last 10 s warning** | Timer turns `warning.fg`, one haptic `notificationWarning` at 80 s. Auto-stop at 90 s with haptic. |
| **Processing** | `ProcessingSteps`: active step shows an indeterminate 3-dot opacity cycle (not a spinner); completed step check draws in 220 ms. No fake progress percentage. |
| **Review fields appear** | Fields render immediately (no stagger cascade). "Not mentioned" fields get one 2-cycle border pulse (400 ms total) to draw the eye, then stay static. |
| **Bottom sheet** | `spring.snappy` open; scrim opacity 0 → 0.4; drag to dismiss with velocity threshold. |
| **Job status change** | StatusStepper: the fill bar translates (scaleX) to the new step in `duration.base`; chip crossfades; haptic `impactLight`. On **Ready**: haptic `notificationSuccess`. |
| **Save success** | Toast slides up 16 dp + fades in (`duration.base`); success check stroke draws (`duration.slow`); haptic `notificationSuccess`. The new JobTag on the list does one manila highlight flash (opacity 0.6 → 0 overlay, 600 ms). |
| **Error** | Field: 3-cycle horizontal shake 4 dp (240 ms), haptic `notificationError`. Never shake whole screens. |
| **List item remove** | Fade out + collapse via FlashList layout animation; Undo toast for 5 s where reversible. |
| **Pull to refresh** | Native `RefreshControl`. |

## 4. Haptics map (`expo-haptics`)

| Event | Haptic |
|---|---|
| Chip/selection change | `selectionAsync` |
| Start recording | `impactAsync(Medium)` |
| Stop recording | `impactAsync(Light)` |
| Job saved, bill created, payment recorded, status → Ready | `notificationAsync(Success)` |
| Validation error, failed action | `notificationAsync(Error)` |
| 80 s recording warning, low stock warning on add | `notificationAsync(Warning)` |

Haptics are a user setting (default on). They're skipped automatically when the system has haptics disabled.
