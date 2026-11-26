# Implementation Status — MVP build

> Updated: 2026-11-27 · Branch: `feat/mvp-implementation` (based on `design/foundation`)
> Everything below marked **verified** was executed in this environment. Items marked **not verified** were written but not run on a device or against a live third-party service.

## Fix log

### 2026-11-27: Persistent Light / Dark / System default themes

**Starting point.** `ThemeProvider` only mirrored `useColorScheme()`: there was no user choice and no persistence. The colour audit found these bypassing the theme:
- Job tag text: hex values in `domain.tsx` and `jobs/[id]`.
- Plate warning border.
- New-job match card.
- Bill total rules.
- The voice recorder, which was forced to the dark palette (a dark-only screen).
- Disabled buttons, which used an opacity hack.

**Architecture (extended, not replaced).**
- `src/theme/tokens.ts`: 44 typed semantic tokens per theme. `dark` is typed as `Colors`, so a missing or extra key is a compile error.
  - Groups: background, surface, secondary surface, elevated surface, text (primary, secondary, muted), primary, accent, primary button, inputs, disabled, divider, navigation, dock, tag text, plate warning, totals rule, overlay.
  - `jobStatusColors()` and `stockStatusColors()` status maps.
- `src/theme/appearance.ts`, pure and testable:
  - `parsePreference`, `resolveScheme`, `nativeOverride`, `systemBarStyle`.
  - `createAppearanceStore(storage)`: listeners fire synchronously (an immediate switch), then the choice persists. It never throws.
- `ThemeProvider`:
  - Holds the preference. It's persisted with `expo-secure-store` (already a dependency) under `wrenchly.appearance`; web keeps it in memory.
  - Resolves light or dark (System default follows `useColorScheme`).
  - Calls `Appearance.setColorScheme('light' | 'dark' | 'auto')` so native alerts and pickers match.
  - Sets the root window background with `expo-system-ui`, and the Android navigation bar button style with **`expo-navigation-bar`**. That's the only new package, an official Expo SDK module.
  - Exposes `ready`. The root layout keeps the splash up until fonts, session **and** the saved theme are loaded, so there's no flash.
- **Settings:** an **Appearance** radio group (Light, Dark, System default, each with an explanation, selected state shown by fill and a dot) in **More**. More is the settings hub every role can reach; garage settings is owner-only.
- **Applied app-wide:**
  - Text gains `muted` and `disabled`.
  - Buttons get a real disabled style (`disabledBg` / `disabledFg`).
  - Inputs use `inputBg`, `inputBorder` and `inputBorderFocus`, plus `keyboardAppearance` and `selectionColor`.
  - Status chips and badges read the status maps; parts get **Low** and **Out** badges.
  - The job tag text and plate warning use tokens.
  - The dock and bottom action bars use `dockBg`; the tab bar uses `navBg`; the share bottom sheet uses `bgElevated` over `scrim`.
  - **The voice recorder now follows the active theme.**
  - Physical number plates keep their real-world colours in both themes, by design.
- **`app.json`:** dark splash variant, and the `expo-navigation-bar` plugin with `enforceContrast: false`. Config plugins only take effect in a development or production build; in Expo Go, Android keeps its default contrast scrim.

**Tests (all passing).** `src/theme/appearance.test.ts`, 10 tests:
- Light, Dark and System default resolution; native override and bar icon style.
- First launch defaults to System default; corrupt values fall back.
- Persistence and restore across a simulated restart.
- Immediate switching before the write completes.
- Storage failure safety; unsubscribe; the option list.

`src/theme/theme.test.ts`, 10 tests:
- Token parity between the themes.
- Status maps.
- Per-theme measured contrast: all body text ≥ 4.5:1 on 7 surfaces; buttons, tag, semantic and status colours ≥ 4.5:1; UI borders ≥ 3:1.
- Dock and navigation distinguishable.
- No pure black.
- **An audit that fails on any hex or rgba colour or `palette.*` use outside `src/theme`** (0 offenders).

The contrast test caught a real problem: dark-mode tag secondary text was 3.87:1, now 5.82:1 (`#384049`).

**Results.**

| Check | Result |
|---|---|
| `npm run typecheck` | 0 errors |
| `expo lint` | 0 problems |
| `npm test` | 33 pass / 0 fail |
| `expo-doctor` | 20/20 |
| `expo export --platform android` | OK (Hermes 7.2 MB) |
| Backend | Untouched |

**Limits.** There's no React Native component renderer in the test setup, so "components render with both themes" is covered by token parity, contrast, the audit and typecheck, not by snapshot rendering.

**Needs a physical device:**
- Switching each option live and after an app restart.
- With System default, flipping Android's dark theme while the app is open.
- Status and navigation bar icon contrast with 3-button and gesture navigation (in a development build, for the plugin setting).
- Keyboard appearance.
- Alert dialogs.
- All screens in both themes at 1.3× font scale.

### 2026-11-27: Home screen action dock and safe-area refinement (UI only)

**Components traced.**
- `src/app/(tabs)/index.tsx`: `OwnerHome` and `MechanicHome`.
- `src/app/(tabs)/jobs.tsx`.
- `src/components/MicFab.tsx`: the action area.
- `src/app/(tabs)/_layout.tsx`: bottom navigation (expo-router `Tabs`).

Each tab screen is `SafeAreaView(edges=top)` › scroll view › action area, and the tab bar sits below.

**Problems found in the code.**

| # | Problem | Cause |
|---|---|---|
| A | Mic too large | 88 dp circle with `elevation: 6` plus a label made an action row about 136 dp tall |
| B | New job looked oversized | A 56 dp button next to that 136 dp column |
| C | Action area merged with the dashboard | It had no surface or divider; it was drawn on the same `bgApp` as the content |
| D | Tab bar could collide with Android system navigation | `tabBarStyle {height: 64, paddingBottom: 8}` hard-coded the height and overrode React Navigation's bottom-inset handling under Android edge-to-edge |

**Changes.**
- **`ActionDock`** (in `MicFab.tsx`; the `NewJobActions` alias is kept):
  - A fixed `bgSurface` strip with a top divider, a visibly different surface from `bgApp` in both themes, with no shadow.
  - **New job** is 52 dp tall and takes the remaining width.
  - **Speak job** is a 60 dp Peacock circle with a 26 dp mic icon and a 13 sp label. The whole column is one tap target (≥ 60 × 78 dp) with the accessibility label "Speak job".
- **Tab bar:** height is `56 + insets.bottom` and bottom padding is `max(insets.bottom, 6)`, using `useSafeAreaInsets`, so the tab bar alone owns the system-navigation inset.
- **Layout regions:** the scroll view is `flex: 1` with `paddingBottom: 32`, and the dock is an in-flow sibling, never an overlay. So Recent activity scrolls fully above the dock, and nothing renders behind it. No bottom inset is applied twice: the screens use the top edge only, the dock none, the tab bar the bottom.
- **Home header:** garage name, date and a settings button (Garage settings for owners, More for others).
- **Tokens:** `size.micDock 60`, `size.dockButton 52`, `size.tabBar 56` in `tokens.ts` and `tokens.json`. MASTER, SPACING and COMPONENTS updated to match. The full-screen recorder stays at 120 dp.
- **Unchanged:** navigation targets (`/jobs/new`, `/voice/record`), dashboard API calls and data, and the backend.

**Vertical budget (calculated; there's no emulator in this environment).** On a 360 × 640 dp phone with 3-button navigation (inset about 48 dp):

| Region | Before | After |
|---|---|---|
| Action area | ≈ 136 dp | ≈ 97 dp |
| Tab bar | 64 dp, inset ignored, overlap possible | 104 dp including the inset, no overlap |
| Scroll region | ≈ 416 dp, but overlapped by system navigation | ≈ 415 dp, all of it visible |

With gesture navigation (inset about 16–24 dp) the scroll region grows by roughly 25–30 dp.

**Tests.**

| Check | Result |
|---|---|
| `npm run typecheck` | 0 errors |
| `expo lint` | 0 problems |
| `npm test` | 13 pass / 0 fail |
| `expo export --platform android` | OK (Hermes 7.2 MB) |
| Backend | Untouched |

**Needs a physical device:**
- Check the dock and tab bar spacing under both 3-button and gesture navigation.
- Check the dock separation in dark mode.
- Check font scaling at 1.3× and 2× on the "Speak job" label.
- Check the last Recent activity row clears the dock when scrolled to the end.

### 2026-11-27: Onboarding step 3 showed "You already belong to a garage" (found on a real Android phone)

**Root cause, primary (mobile).**
1. Steps 1–3 sent a single `POST /garages` (create the garage and optionally seed parts) from step 3.
2. On success, `signIn()` ran `qc.clear()`, then `fetchQuery(['me'])`, then `setSignedIn(true)`. The user was already signed in, so `setSignedIn(true)` changed nothing and nothing re-rendered.
3. The mounted `me` observer still pointed at the query entry that `clear()` had removed. It never saw the new garage, so the screen stayed on step 3.
4. The next tap sent `POST /garages` again, and the backend's duplicate guard answered 409.

Reproduced with `@tanstack/query-core` and pinned as a test (`mobile/src/lib/onboarding.test.ts`, "root cause").

**Contributing cause (backend).** `get_db` committed in yield-dependency teardown. With FastAPI's default scope that teardown runs *after* the response is sent. A client that immediately used the new token from `POST /garages` could get 401, because the token-version bump wasn't committed yet. Observed live: `POST /v1/garages 201` was followed by `GET /v1/me 401`.

**Also missing.** There was no persisted onboarding state, so an existing garage couldn't resume at "add parts". Seeding wasn't idempotent, and two concurrent `POST /garages` calls could create two garages.

**Fix.**
- Mobile `session.tsx`: the `me` query is keyed by a session generation (`['me', n]`). `signIn()` and the new `refreshSession()` fetch the next generation and then set it, so the screen always re-renders with the fresh profile.
- Mobile `lib/onboarding.ts`: `sessionRoute()` is the single routing rule for the tab gate and onboarding:
  - no garage → create it;
  - owner with incomplete onboarding → step 3 only;
  - completed onboarding, or a mechanic or manager → dashboard.
- Mobile onboarding screen:
  - Step 2 **Create garage** creates the garage exactly once, then moves to step 3.
  - Step 3 **Add these parts** calls `POST /garage/parts-template`. **Skip** calls `PATCH /garage {onboarding_complete:true}`.
  - A `409 garage.already_set_up` refreshes the session instead of showing an error.
- Backend:
  - `garage.settings.onboarding_completed_at` and `parts_template_applied_at` are recorded. `/me` and `/garage` return `garage.onboarding {completed, parts_template_applied}`. Older garages that already have parts or jobs count as completed.
  - `POST /garage/parts-template` is owner-only and idempotent. It adds only template parts the garage doesn't already have (case-insensitive name match) under a garage row lock, and never modifies existing parts.
  - `POST /garages` locks the user row, so concurrent calls can't create duplicates.
  - All `get_db` dependencies use `scope="function"`, which commits before the response is sent.
- No data was deleted, no reset was run, and no schema migration was needed.

**Regression tests (all passing):**
- Backend `tests/test_onboarding.py`, 10 tests:
  - a new user creates a garage;
  - the exact bug flow (stale retry returns 409, no duplicate, step 3 completes);
  - session recovery when the create response was lost;
  - repeated seeding is idempotent and keeps owner edits;
  - seeding during creation followed by a repeat;
  - Skip;
  - a returning owner with completed onboarding;
  - an older garage that already has parts;
  - a mechanic reopening onboarding (409/403, no garage created);
  - cross-garage isolation of seeded parts.
- Backend `tests/test_commit_before_response.py`: every route's DB session is function-scoped.
- Mobile `src/lib/onboarding.test.ts`, 7 tests: routing for a new user, a pending owner, completed onboarding, skipped parts, mechanic and manager, signed-out and loading; plus the root-cause reproduction and the fix pattern.

**Results.**

| Check | Result |
|---|---|
| `pytest` | 41 passed |
| `ruff` | clean |
| Mobile `tsc` | 0 errors |
| `expo lint` | 0 problems |
| Mobile `npm test` | 13 pass |
| `expo export --platform android` | OK |
| `scripts/verify_onboarding_flow.py` over `http://192.168.1.3:8000` (replays the fixed client's exact call sequence) | ONBOARDING FLOW OK |
| `scripts/smoke_e2e.py` over the LAN IP | SMOKE OK |
| Race probe: 20 × create garage then immediate `/me` | 20/20 saw the new garage (before the fix: 401 observed) |

**Not yet verified:** the fixed screens haven't been tapped through on the phone. There's no device or browser automation here. **Re-test on the Android phone before calling this closed** (steps in `docs/validation/ANDROID-DEVICE-TEST-REPORT.md` §5, rows 1–3). The garage created during the phone test still exists with 0 parts and onboarding incomplete. Signing in as that owner should now open step 3 directly, and **Add these parts** or **Skip** should land on the dashboard.

**API additions (proposed for `docs/05-api-spec.md`):**
- `POST /garage/parts-template`.
- `PATCH /garage {onboarding_complete: true}`.
- `garage.onboarding` in the `/me` and `/garage` responses.

## A. What was completed

**Backend (FastAPI, SQLAlchemy 2.1, Alembic, Postgres 16)**
- **Auth:** register and login with phone and password (bcrypt). JWT access tokens last 15 minutes. Refresh tokens rotate, are stored hashed, and a reused token revokes the whole token family. Logout, `/me` with permissions, and a lockout after 5 failed logins.
- **Garage onboarding:** GSTIN format and checksum validation, a 20-part two-wheeler starter list (prices left empty on purpose), and settings that toggle mechanic price visibility and manager revenue visibility.
- **Staff:** the owner adds staff with a temporary password. Roles are owner, manager and mechanic. Deactivating someone or changing their role revokes their tokens immediately, and the last owner can't be removed.
- **Garage isolation:** every query is scoped to the user's garage in the service layer, and each request also sets `app.garage_id`, ready for future row-level security policies.
- **Customers:** create, edit (with `If-Match` version checks), search by name, phone or plate, duplicate prevention by phone, dues per customer, and bill history.
- **Vehicles:** Indian registration numbers are normalised and validated (state series and BH series). A new bike can be added with a new customer, or linked to an existing one by phone. Includes service history and a seeded catalogue of 38 two-wheeler models with spoken aliases.
- **Job cards:**
  - Job numbers are sequential per garage, assigned under a row lock.
  - Statuses: `draft → open → in_progress → ready → delivered`, plus `cancelled`. Invalid transitions return 409.
  - Labour and part lines.
  - Stock ledger: adding, changing or removing a part line writes a ledger row in the same transaction. Cancelling a job returns its parts to stock.
  - Line items are frozen once a bill exists.
  - Mechanics only see jobs assigned to them, and see prices only if the owner allows it.
  - Every action is written to the audit log.
- **Billing:**
  - A pure calculator works in integer paise.
  - Line discounts plus a bill-level discount (amount or percent), spread across lines.
  - GST garages get per-line GST split into CGST and SGST. Non-GST garages get a bill of supply.
  - The total is rounded half-up to the rupee.
  - Bill numbers are gap-free per financial year (`INV/26-27/0001`).
  - Bills are immutable snapshots. Payments can be partial, and overpayment is rejected.
  - Owners can void a bill. Dues are listed per customer.
  - Shareable bill and estimate links are random tokens, stored hashed, and expire. They open a public HTML page that's marked `noindex`.
- **Inventory:**
  - Parts CRUD. Purchase price is visible to the owner only.
  - Opening stock, stock-in with cost, manual adjustments (which can't push stock below zero), the movement ledger and low-stock flags.
  - A job may use more stock than is recorded, with a warning. This follows PRD E2.
- **Dashboard (`/dashboard/today`):** jobs by status, created today, delivered today, money collected by payment method, bills issued, dues, low stock, reminders due and recent activity. Every number comes from database queries, and IST day boundaries are used.
- **Follow-ups:** a 90-day service reminder is created automatically from each bill and closes when the bike returns. Message drafts (estimate, bill, dues, service reminder) are written in English for the garage to send from its own WhatsApp.
- **Voice intake:**
  - Draft lifecycle: create, upload audio, submit, process in the background, review, then confirm or discard.
  - Provider boundary: speech-to-text is `none` or `mock`. The extractor is `rules` (deterministic and offline) or `claude` (Anthropic SDK with structured outputs, model `claude-haiku-5-5`, cost tracked in `ai_usage`).
  - A grounding validator drops any value whose evidence isn't in the transcript. Money, phone, quantity and odometer digits must literally appear in it.
  - Extracted parts are matched to the inventory, and each price is labelled "heard", "parts list" or "missing".
  - Confirming goes through the normal job validation. Nothing is saved without confirmation.
  - There's a daily cap per garage and a 90-second limit per recording.
- **Errors:** consistent `application/problem+json` responses with stable codes. Unhandled errors are logged by request path only, so no PII is logged.
- **API documentation:** `/docs` and `/openapi.json`.
- **Health checks:** `/healthz` and `/readyz`.

**Mobile (Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router)**
- **Design system:** tokens follow "Tag & Plate" in light and dark. Fonts are Hind, Hind Guntur and Hind Madurai, plus Barlow Semi Condensed for numbers.
- **UI primitives:** Text, the four button variants, a compound Field, Screen, BottomActionBar, Chips, StatusChip, Badge, Banner and empty, error and loading states.
- **Domain components:**
  - `RegPlate`: an HSRP-style plate, private or EV, with a dashed edge when the number format is unverified.
  - `PlateKeypad`: state codes first, then letters and digits.
  - `JobTag`: the manila job tag.
  - `Money`, `ShareComposer`, `ModelPicker` and `QtyStepper`.
- **Screens, all calling the real API:**
  - Login and register.
  - 3-step onboarding.
  - Owner Home dashboard, and a mechanic "My jobs" home.
  - Jobs board with tabs and search, and Customers with search.
  - More, Customer detail, Vehicle history.
  - New job: plate, then match or register the bike, then the complaint, mechanic and create.
  - Job detail: tag, progress stepper, item checkboxes, remove line, status actions, estimate share, "bike ready" message, cancel.
  - Add part or labour.
  - Bill: totals previewed by the server, discount, confirmation before creating.
  - Bill detail: payments, send bill, void.
  - Voice recorder, and Voice review/confirm.
  - Parts (list, low stock, add, edit, adjust), Dues, Reminders, Staff, Garage settings.
- **Before anything is sent to a customer:** the owner reviews and can edit the message in the share composer, which then opens the garage's own WhatsApp through a `wa.me` link.
- **Tokens:** stored in `expo-secure-store` (memory only on web), with automatic refresh on a 401.

## B. What works (verified by execution)

| Capability | How it was verified |
|---|---|
| Postgres connects. Migrations apply on the dev and test databases. | `alembic upgrade head` ran on `wrenchly` and `wrenchly_test` (38 catalogue rows seeded) |
| Backend starts and serves | `uvicorn app.main:app`, `/readyz` returns 200 |
| Full workflow over HTTP against the real database | `scripts/smoke_e2e.py`: register, login, create garage, price and stock-in a part, add customer, add vehicle, create job, add part and labour (₹920), in progress, ready, bill with ₹20 discount (₹900), UPI payment, paid, delivered, public bill page, dashboard (₹900 collected, 1 delivered), stock 5 → 4, voice draft extracted and matched to the bike. **SMOKE OK** |
| Billing maths, isolation, permissions, inventory consistency, voice safety | 30 pytest tests, all passing (see C) |
| Mobile app compiles and bundles for Android | `npx expo export --platform android` produced a Hermes bundle (7.2 MB) |
| Mobile type safety and lint | `tsc --noEmit` and `expo lint` report 0 problems |

**Not verified:**
- The mobile UI hasn't been run on an emulator or a phone. There's no Android SDK or emulator in this environment.
- Screens are typechecked, linted and bundled, but nobody has tapped through them yet. Expect layout and UX fixes on first device run.
- Audio recording (`expo-audio`) hasn't been tested on hardware.

## C. What was tested (commands and actual results)

```text
$ cd backend && .venv/Scripts/python -m pytest -q
30 passed in 28.87s

$ cd backend && .venv/Scripts/python -m ruff check app tests scripts
All checks passed!

$ cd backend && .venv/Scripts/python scripts/smoke_e2e.py      (API running on :8000)
… 15 steps ✓ … SMOKE OK

$ cd mobile && npx tsc --noEmit      → exit 0
$ cd mobile && npx expo lint         → 0 problems
$ cd mobile && npm test              → 6 pass, 0 fail (node:test: rupees, parseRupees, reg/phone validation, transitions, WhatsApp URL)
$ cd mobile && npx expo export --platform android  → Exported: dist (Hermes bundle 7.2 MB)
```

**What the backend tests cover:**
- **`test_calc.py`:** totals, discount allocation summing exactly, percent discount, GST split and round-off, GST ignored for non-GST garages, fractional quantities, round half-up, discount bounds, 300 randomised invariant cases, Indian number grouping, phone and plate normalisation.
- **`test_voice_extraction.py`:** words-to-digits conversion, the PRD example sentence, dropping invented values (plate, name, phone, price, task), keeping prices spoken as words, rejecting digits that weren't spoken.
- **`test_api.py`:**
  - Auth: register, login, refresh rotation and reuse detection, duplicate accounts, validation, lockout, "auth and garage required".
  - Onboarding with a bad GSTIN and the parts template.
  - The full job lifecycle including the frozen-after-billing rule.
  - The inventory ledger reconciling to stock quantity.
  - A GST tax invoice.
  - Customer de-duplication, search and stale-version conflict.
  - **Garage isolation:** 9 cross-garage reads and writes all return 404.
  - Mechanic permissions, including prices hidden, the toggle, instant deactivation and last-owner protection.
  - Voice: draft review then confirm, no invented phone, missing price left blank, nothing saved before confirm, a real recording failing cleanly without a provider, and the 90-second limit.

**Bugs found by tests and fixed during the build:**
- Mechanics could see unassigned jobs.
- The words-to-digits step was eating a space ("500rupees").
- Items could be added to a job after it was billed.

## D. What remains incomplete

1. **Real speech-to-text isn't implemented.** STT is `mock`: real recordings upload and then fail cleanly with a clear message. The app offers **Type instead**, which goes through the same extraction, grounding and review path. Adding Sarvam or Google needs their current API contract verified first.
2. **No device QA of the mobile app** (see B).
3. **Offline support is minimal.** There's no persisted query cache and no offline mutation queue, and the server's `Idempotency-Key` handling isn't implemented. Client-supplied IDs are accepted on jobs, customers and vehicles. When offline the app shows clear errors, and voice recordings stay on the phone until upload.
4. **Postgres row-level security policies aren't created yet.** Isolation is enforced in the service layer and tested; the request already sets `app.garage_id`.
5. **No localisation layer.** Screens are English only. Telugu, Tamil and Hindi fonts are bundled, but there are no translated strings, and none have been reviewed by native speakers.
6. **Not built:** push notifications (FCM token registration endpoint only), job photos, bill PDFs (the HTML share page stands in for them), supplier screens in the app, and period reports.
7. **Dev stand-ins:** audio is stored on local disk instead of object storage, and voice processing runs as an in-process background task instead of a database job queue. Auto-purging audio after 30 days isn't scheduled.
8. **Merging a second recording into a draft** ("say more") isn't built, as noted in VOICE-FLOW.

**Proposed API changes (not in `docs/05-api-spec.md`; review before merging):**
- `POST /auth/register` and `POST /auth/login` (phone and password) instead of `/auth/otp/*`, because there's no SMS/DLT provider yet.
- `POST /staff` takes a temporary `password`.
- `POST /jobs/{id}/invoice/preview` returns server-computed totals for the bill screen.
- `PUT /voice/drafts/{id}/audio` is a dev stand-in for a signed upload URL. `POST /voice/drafts/{id}/submit` accepts `dev_transcript` when `WRENCHLY_VOICE_DEV_TRANSCRIPTS=true`.
- Schema changes: `users.password_hash`, `failed_logins` and `locked_until` added. `users.garage_id` is now nullable, because a user exists before they create their garage.

**Environment notes:**
- Windows Application Control on this machine blocks uv's virtual-environment `python.exe` and the psycopg binary DLL. That's why the backend uses a standard `venv` and the pure-Python **pg8000** driver. On Linux or Docker, psycopg would also work.

## E. External requirements (not configured, nothing purchased)

| Need | For | Status |
|---|---|---|
| `ANTHROPIC_API_KEY` + `WRENCHLY_EXTRACTOR=claude` | AI extraction (billed separately from any Claude subscription) | Code path written, **not run** (no key) |
| Speech-to-text provider (e.g. Sarvam, Google) | Real voice transcription | Interface only |
| SMS/OTP provider + DLT registration | OTP login, per the original spec | Not started |
| Firebase project + FCM credentials | Staff push notifications | Not started |
| Object storage (S3-compatible) | Audio, photos | Local-disk stand-in |
| Hosting (Indian-region VM), domain, TLS | Pilot deployment | Not started. No cost incurred. |
| Android SDK / emulator or test phone, EAS account | Running the app | Not available here |

## F. How to run Wrenchly

```bash
# Database
docker compose up -d db                      # Postgres 16 on 127.0.0.1:5433 (+ wrenchly_test)

# Backend
cd backend
python -m venv .venv && .venv/Scripts/python -m pip install -r requirements.txt
cp .env.example .env                         # set WRENCHLY_JWT_SECRET
.venv/Scripts/python -m alembic upgrade head
.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000   # docs at /docs

# Mobile
cd mobile && npm install
cp .env.example .env.local                   # EXPO_PUBLIC_API_URL=http://10.0.2.2:8000 (emulator) or http://<PC-LAN-IP>:8000 (phone)
npx expo start                               # press "a" for Android

# Tests
cd backend && .venv/Scripts/python -m pytest -q
cd backend && .venv/Scripts/python scripts/smoke_e2e.py
cd mobile && npm run typecheck && npx expo lint && npm test
```

Notes:
- Android blocks plain HTTP in release builds. Development builds allow it. A real deployment must use HTTPS.
- `expo-audio` and `expo-secure-store` are native modules. If Expo Go on your phone doesn't match SDK 58, use a development build (`npx expo run:android` or `eas build --profile development`).

## G. Git status

- Branch: `feat/mvp-implementation`, branched from `design/foundation`. `main` is untouched.
- Commits: the backend milestone (`6d2cc1d`), then the mobile app, docs and fixes (see `git log --oneline`).
- **Pushed:** `feat/mvp-implementation` → `origin/feat/mvp-implementation` (existing Git Credential Manager login, non-interactive). Its history includes the design and foundation commits.
- **Not pushed:** the `main` and `design/foundation` branches. No PR was opened and nothing was merged.
- No uncommitted changes after the final commit. `.env`, `node_modules`, `dist`, `.venv` and `var/` are ignored.

## H. Next priorities

1. **Run the app on a real ₹10k Android phone** with the backend on the LAN. Fix layout and UX issues and confirm `expo-audio` recording and upload, then do a hallway test of the walk-in-to-bill flow (target ≤ 45 s).
2. **Wire a real speech-to-text provider** behind `SpeechToText`, and run the Phase 1 voice evaluation set through `rules` vs `claude` extraction. Choose based on measured precision, especially for money values.
3. **Offline and reliability:**
   - Persist the query cache.
   - Add an offline mutation queue with server-side `Idempotency-Key`.
   - Add Postgres row-level security policies plus an RLS test.
   - Add the database-backed voice job queue and scheduled audio purge.
