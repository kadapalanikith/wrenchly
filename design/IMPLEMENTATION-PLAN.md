# Design-to-Code Implementation Plan

> **Status:** proposal. Nothing here is implemented yet. It slots into roadmap M1–M3 (`docs/07-roadmap-and-costs.md`) and does not change the architecture or schema.

## 1. Mobile foundation choices (additions to `docs/06-mobile-app.md`)

| Concern | Choice | Notes |
|---|---|---|
| Theme | `src/theme/` generated from `design-system/tokens.json` by a small script (`pnpm tokens`) into typed `tokens.ts`. `ThemeProvider` + `useTheme()`, with light/dark via `useColorScheme()`. | Tokens are the single source of truth. Changing JSON updates the app. |
| Styling | `StyleSheet.create` with theme tokens (no Nativewind) | Fewer dependencies, explicit, fast on low-end devices |
| Animation | `react-native-reanimated`, `react-native-gesture-handler`, `@gorhom/bottom-sheet`, `expo-haptics` | Versions pinned to what the chosen Expo SDK ships |
| Lists | `@shopify/flash-list` | Jobs, customers, parts, bills |
| Icons | `lucide-react-native` + `react-native-svg` | Per-icon imports |
| Images | `expo-image` | Job photos |
| Audio | `expo-audio` (recording + metering), `expo-keep-awake` | Verify metering API in the chosen SDK during M1 spike |
| Fonts | `expo-font` config plugin: Hind, Hind Guntur, Hind Madurai, Barlow Semi Condensed | Embedded at build |
| Lint guard | ESLint rule (custom or `no-restricted-syntax`) banning hex colours and numeric font sizes outside `src/theme` | Enforces "tokens only" |
| Component gallery | Dev-only route `app/(dev)/gallery.tsx` rendering every component in every state, light/dark, 1× and 2× font | Cheaper than Storybook RN. Used for screenshot tests. |
| Tests | Jest + React Native Testing Library (state rendering, a11y labels). Maestro for E2E flows on a real Android device. | Maestro flows: onboarding, walk-in to bill, voice review |

## 2. Folder additions

```
mobile/src/
  theme/            tokens.ts (generated), ThemeProvider.tsx, useTheme.ts, fonts.ts
  components/ui/    Text, buttons, Field, Chip, StatusChip, ListRow, Screen, Header,
                    BottomActionBar, BottomSheet, Toast, Banner, Skeleton, EmptyState,
                    ErrorState, SyncIndicator, Icon, Money
  features/
    vehicles/components/   RegPlate, PlateKeypad, VehicleHistoryItem
    jobs/components/       JobTag, StatusStepper, LineItemRow
    billing/components/    TotalsSummary, PaymentMethodPicker, ShareSheet
    voice/                 useVoiceRecorder.ts (state machine), useVoiceDraft.ts (polling/push),
                           components/ MicButton, RecordingPanel, ProcessingSteps,
                           ReviewField, TranscriptCard
  lib/              money.ts (paise ↔ display, hoisted Intl), regno.ts (normalise/validate),
                    phone.ts, haptics.ts (event → haptic map), whatsapp.ts
```

The voice state machine (`VOICE-FLOW.md` §2) is implemented as a pure reducer in `useVoiceRecorder` and **unit-tested without the UI**.

## 3. Build order

| Step | Milestone | Deliverable | Done when |
|---|---|---|---|
| D1 | M1 week 1 | Tokens pipeline + ThemeProvider + fonts + Text/Buttons/Field/Screen/Header/BottomActionBar + gallery | Gallery renders all states in light/dark on the reference device |
| D2 | M1 week 1 | **RegPlate + PlateKeypad** (signature, highest-risk input) | Reg number entry ≤ 8 s median in a hallway test with 3 mechanics |
| D3 | M1 week 2 | S1 Phone, S2 OTP, S3 Onboarding wired to auth API | A real garage can sign up on staging |
| D4 | M2 | JobTag, StatusChip, StatusStepper, LineItemRow, Money, TotalsSummary. Screens S4–S9, S12–S14 | Walk-in to bill in ≤ 45 s median (PRD G1) |
| D5 | M2 | S15–S19, S23, S24 | All P0 flows complete |
| D6 | M3 | Voice: MicButton, RecordingPanel, ProcessingSteps, ReviewField, TranscriptCard; S10, S11 | Full state machine covered by reducer tests + Maestro flow. PRD F6 bar on eval set. |
| D7 | M4 | Accessibility pass (checklist), 2× font, TalkBack, dark mode, outdoor test | ACCESSIBILITY §4 checklist green for every screen |

## 4. Before writing UI code (M0/M1 validation)
1. **Paper/clickable test** of the high-fidelity frames with 5 mechanics and owners: can they create a job and read the review screen without help? Is the manila tag and plate metaphor recognised immediately?
2. **Device test** of the palette and type on a ₹10k Android **outdoors**.
3. **Native-speaker review** of Telugu (or the pilot language) copy for the 10 priority screens.
4. **Install the Expo skill** (`claude plugin install expo@claude-plugins-official`) and the reviewed Vercel react-native-skills at the start of M1, then confirm no rule conflicts with this design system. If they conflict, MASTER.md wins unless the rule is a performance or correctness rule.

## 5. Explicitly not in this plan
Charts and analytics screens, customer-facing app, iOS-specific polish, onboarding illustrations/Lottie, custom JS navigation transitions, theming per garage (logo only on bills).
