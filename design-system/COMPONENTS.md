# Components

## 1. Architecture rules

These follow Vercel composition-patterns and react-native-skills, adapted to Wrenchly.

1. **Three layers:**
   - `components/ui/` holds presentational components (tokens only, no API, no business logic).
   - `features/*/components/` holds domain components (know about jobs, bills, voice; receive data via props or hooks).
   - `app/` routes compose features and own navigation only.
2. **Explicit variants, not boolean props.** Use `<PrimaryButton>`, `<SecondaryButton>` and `<DangerButton>`, never `<Button primary danger small>`.
3. **Compound components for anything with parts:** `<Field>`, `<Field.Label>`, `<Field.Control>`, `<Field.Hint>`, `<Field.Error>`. Likewise `<JobTag>`, `<JobTag.Header>`, `<JobTag.Body>` …
4. **Children over render-props.**
5. **State lives in providers or hooks** (`useVoiceRecorder`, `useJobDraft`). Components receive `state` + `actions`, which keeps them testable with no network.
6. Use `Pressable` (or Gesture Handler `Gesture.Tap` where we need Reanimated-driven press feedback), never `TouchableOpacity`.
7. All text inside `<Text>`. No `{cond && <X/>}` where `cond` can be `0` or `''` (use ternaries).
8. `StyleSheet.create` with tokens from `useTheme()`. No inline style objects in list items.
9. Images use `expo-image`.
10. Every component has: an `accessibilityRole`, a label strategy, a `testID`, and Storybook-style stories for each state (via a dev-only gallery screen, see implementation plan).

## 2. Inventory

Status: everything here is a **specification (proposal)**. Nothing is implemented yet.

### 2.1 Primitives (`components/ui`)

| Component | Variants / parts | States | Notes |
|---|---|---|---|
| `Text` | `title`, `heading`, `body`, `bodyLg`, `label`, `meta` (via `variant` enum, not booleans) | — | Applies script-specific family and line height from the locale |
| `PrimaryButton`, `SecondaryButton`, `GhostButton`, `DangerButton` | `size: 'lg' \| 'md'` (56/48 dp), optional `icon` | default, pressed, disabled, loading (spinner replaces icon, label stays, width fixed) | Loading never removes the label, which prevents layout jump |
| `IconButton` | — | as above | 48 dp, requires `accessibilityLabel` |
| `Field` (compound) | `.Label`, `.Control`, `.Hint`, `.Error` | idle, focused, filled, error, disabled, **needsReview** | Error text replaces hint, prefixed with the `alert-circle` icon |
| `TextInput` | — | — | 56 dp, 16 sp min, `border.strong` |
| `PhoneInput` | fixed `+91` prefix | validates 10 digits starting 6–9 | Numeric keypad, formats `98765 43210` |
| `MoneyInput` | — | — | Numeric keypad, ₹ prefix, stores paise as integer, no negative |
| `QtyStepper` | — | min/max | −/+ 48 dp buttons, decimals for litres (step 0.1 when unit = litre) |
| `Chip`, `ChipGroup` | `single \| multi` | default, selected (Peacock 50 + Peacock 700 border + check icon), disabled | Quick jobs, payment methods |
| `StatusChip` | per job/bill status (COLORS §3) | — | Icon + word, never colour alone |
| `SearchBar` | — | idle, typing, loading | Debounce 200 ms, clear button |
| `ListRow` (compound) | `.Leading`, `.Content`, `.Trailing` | pressed | Memoised. Fixed heights for FlashList |
| `SectionHeader` | — | — | Sticky in lists |
| `BottomActionBar` | — | — | Safe-area aware. Elevation on scroll |
| `Screen` | — | — | Safe area, header, keyboard avoidance, optional action bar |
| `Header` | — | — | Back, title, trailing slot (sync indicator) |
| `BottomSheet` | `snapPoints` | — | `@gorhom/bottom-sheet` (Reanimated-based). Dismiss by swipe or scrim tap. Back button closes |
| `ConfirmDialog` | `.Title`, `.Body`, `.Actions` | — | For irreversible actions only |
| `Toast` | `success`, `error`, `info` | — | Bottom, above action bar, 4 s, swipe to dismiss, announced via a11y live region |
| `Banner` | `offline`, `warning`, `info` | — | Inline, top of content, not dismissible while the condition holds |
| `Skeleton` | `row`, `tag`, `text` | — | Static (no shimmer) when reduce-motion is on |
| `EmptyState` | `.Icon`, `.Title`, `.Body`, `.Action` | — | Always includes the next action |
| `ErrorState` | — | — | What happened, what to do, Retry |
| `SyncIndicator` | `synced`, `pending(n)`, `offline`, `error` | — | Header icon, taps through to S24 Sync status |
| `Icon` | — | — | Wraps `lucide-react-native` (react-native-svg). 24 dp default, 2 dp stroke |

### 2.2 Domain components (`features/*`)

| Component | Purpose | Anatomy | States |
|---|---|---|---|
| **`RegPlate`** | Renders a vehicle registration as an Indian HSRP-style plate | Blue `IND` strip (left), characters in Barlow SC, black 2 dp border, radius 4. Sizes `sm` (lists), `md`, `lg` (detail). Spaced format `AP 39 AB 1234`. | private / ev; `unverified` (dashed border when the reg no failed format validation and was overridden) |
| **`PlateKeypad`** | Fast reg-number entry with no system keyboard | Row 1: recent/state codes for the garage's state (e.g. `AP`, `TS`) + `BH`. Then a letter grid and a digit pad. Live preview in `RegPlate lg`. | typing, valid, invalid-format (warning, still allowed) |
| **`JobTag`** | The signature job card summary | Manila surface, punched-hole circle top-left (decorative), clipped top-right corner, large `#42` in Barlow `display`, `RegPlate sm`, model, 1-line complaint, `StatusChip`, assignee avatar, amount (if permitted). | default, pressed, `draft` (dashed edge), `fromVoice` (small mic badge) |
| `StatusStepper` | Job progress | Horizontal: Waiting → Working → Ready → Delivered, current filled. Tap a step to move forward (with confirm for Delivered). | — |
| `LineItemRow` | Labour/part line | Description, qty × unit, amount (`Money`), provenance badge, done checkbox (mechanic) | default, editing, needsReview, done |
| `TotalsSummary` | Bill totals | Subtotal, discount, CGST/SGST (GST garages only), round-off, **Total** (`money.lg`) | Values come **only from the server**. A skeleton shows while recomputing. |
| `Money` | Formatted amount | — | `default`, `due` (warning), `void` (strikethrough) |
| `PaymentMethodPicker` | ChipGroup: Cash / UPI / Card / Other | — | — |
| **`ActionDock`** (`components/MicFab.tsx`) | New job + Speak job, fixed above the tab bar | `bgSurface` strip, top divider, New job (52 dp, flex) + 60 dp Peacock mic with "Speak job" label; no shadow | idle, permission-needed, recording (pulsing ring), disabled (cap reached) |
| **`RecordingPanel`** | Full-screen recorder | Timer, live level bars, language pill, Stop (big), Cancel | see VOICE-FLOW |
| **`ProcessingSteps`** | Voice progress | 3 steps: Uploaded → Listening → Filling job card, each with a check | per step: pending/active/done/failed |
| **`ReviewField`** (compound) | One extracted field | `.Label`, `.Value`, `.Provenance` (Heard / Parts list / You entered / Not mentioned), `.Evidence` (quoted transcript snippet, expandable), `.Edit` | heard, matched, edited, missing, lowConfidence |
| `TranscriptCard` | Shows what was heard | Collapsible. Evidence spans underlined; tap a span to jump to its field | — |
| `CustomerCard` | Customer summary | Name, phone (call / WhatsApp icon buttons), dues amount | — |
| `VehicleHistoryItem` | Timeline entry | Date, odometer, job tag mini, amount | — |
| `ShareSheet` | WhatsApp / copy link | Message preview in the garage's language, Send on WhatsApp (primary), Copy link | link-loading, ready, error |
| `RoleBadge` | Owner / Manager / Mechanic | — | — |
| `DashboardStat` | One number on Home | Label (Hind `meta`) + number (Barlow `display`) + one-line context ("from 14 bills") | loading, value |

## 3. Iconography

- **Library:** Lucide (`lucide-react-native`). It's open-source, has consistent 2 dp strokes, and covers `wrench`, `bike`, `mic`, `package`, `receipt-indian-rupee`, `indian-rupee`, `phone`, `message-circle`, `clock`, `circle-check`, `triangle-alert`, `cloud-off`, `refresh-cw`. Tree-shake by importing individual icons.
- Sizes: 24 dp default, 20 dp in chips, 32 dp in empty states.
- **Custom glyphs** (SVG, same 2 dp stroke grid): `scooter`, `chain`, `spark-plug`, `oil-can`, `brake`. Draw these only if Lucide lacks them and a screen needs them.
- Never emoji as icons. Never icon-only buttons without an `accessibilityLabel`, and primary actions always have text.
- WhatsApp: use a neutral `message-circle` icon with the label "WhatsApp". **Don't reproduce the WhatsApp logo** without checking Meta's brand guidelines.

## 4. Universal states

| State | Pattern |
|---|---|
| Loading (first load) | Skeletons shaped like the content (tags, rows). Never a full-screen spinner for more than 300 ms of expected wait. |
| Loading (refresh) | Pull-to-refresh plus the header sync indicator. Content stays visible. |
| Loading (action) | Button loading state. Screen stays interactive except for that action. |
| Empty | `EmptyState` with one action ("No jobs yet today" + **New job**). |
| Error (recoverable) | Inline `ErrorState` with **Try again**. Cached content stays visible above it. |
| Error (validation) | `Field.Error` under the field, focus moves to the first error, and a summary toast if the field is off-screen. |
| Offline | `Banner offline`: "Offline. Changes are saved on this phone." Writes queue normally. Online-only actions (issue bill) are disabled with the reason shown. |
| Success | Toast with the same verb plus a light haptic. For a saved job, the new `JobTag` gets a brief highlight. |
| Permission denied | Explanation + **Open settings** button (mic, notifications). |
