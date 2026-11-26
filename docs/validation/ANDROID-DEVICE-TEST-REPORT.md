# Android Device Test Report — Wrenchly MVP

> Branch: `feat/mvp-implementation` · Prepared: 2026-11-26
> **Physical-device status: NOT YET TESTED.** No Android phone was connected to this computer: there's no `adb`, no Android SDK, and no device was visible. Everything in §2 was verified from the development PC only. Fill in §5 as you test on your phone.

## 1. Setup

| Item | Value |
|---|---|
| PC Wi-Fi IPv4 | `192.168.1.3` (adapter "Wi-Fi", gateway `192.168.1.1`, network "Airtel_Zerotouch") |
| Windows network profile | **Public** |
| Firewall | Inbound default is block. Existing **allow** rules (Public profile, TCP and UDP, any port) cover `C:\program files\nodejs\node.exe` (Metro, port 8081) and `C:\python314\python.exe` (API, port 8000; the venv launches this interpreter). No block rules for either. No change was made, and none was possible without admin rights. |
| Backend binding | `uvicorn app.main:app --host 0.0.0.0 --port 8000` (all interfaces) |
| Mobile API URL | `mobile/.env.local` → `EXPO_PUBLIC_API_URL=http://192.168.1.3:8000` (gitignored, local only) |
| Expo | SDK 58.0.0, React Native 0.88.1, `npx expo start --lan` |
| Expo Go compatible? | **Yes, by dependency check.** All native modules used are part of the Expo SDK (expo-audio, expo-secure-store, expo-haptics, expo-font, expo-asset, reanimated, gesture-handler, react-native-svg, screens, safe-area). There are no custom native modules. The phone's Expo Go must support **SDK 58**. |

## 2. What was verified from the PC (not on a phone)

| Check | Result |
|---|---|
| `npx expo-doctor` | Found a missing peer dependency `expo-asset` (needed by expo-audio; it could crash outside Expo Go). **Fixed** with `npx expo install expo-asset`. Re-run: **20/20 checks passed**. |
| Postgres container | `wrenchly-db-1` healthy. `alembic upgrade head` is up to date. |
| API through the LAN IP | `GET http://192.168.1.3:8000/readyz` returns `{"ok":true}`. `/docs` returns 200. |
| Metro through the LAN IP | `GET http://192.168.1.3:8081/status` returns `packager-status:running` |
| Expo manifest for Android | sdkVersion `58.0.0`, name `Wrenchly`, hostUri `192.168.1.3:8081` |
| Android JS bundle served by Metro | HTTP 200, 14.9 MB (Hermes, dev). The bundle contains `192.168.1.3:8000`, so the API URL was baked in correctly. |
| Earlier checks (unchanged) | Backend pytest 30/30. Live API smoke test OK. Mobile `tsc`, lint, unit tests and `expo export --platform android` all OK. |

**What this doesn't prove:** that your phone can reach the PC (Wi-Fi client isolation on the router can block it), that the UI renders well on your screen size, or that the microphone and recording work. Only a device test answers those.

## 3. How to open Wrenchly on your phone (Expo Go)

**On the phone**
1. Install **Expo Go** from the Play Store. Open it and check it says it supports **SDK 58** (Settings or the About screen).
2. Connect the phone to the **same Wi-Fi** as the PC (`Airtel_Zerotouch`). Mobile data must not be the active connection.
3. In the phone's browser, open `http://192.168.1.3:8000/healthz`. You should see `{"ok":true}`. If it doesn't load, see §6 before going further.

**On the PC** (two terminals, from `D:\wrenchly`)
```powershell
# Terminal 1: database + API
docker compose up -d db
cd backend
.venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# Terminal 2: Expo in LAN mode (shows the QR code)
cd mobile
npx expo start --lan --go
```

**Open the app**
- In Expo Go, tap **Scan QR code** and scan the QR printed in Terminal 2.
- Or type this in Expo Go under **Enter URL manually**: `exp://192.168.1.3:8081`
- The first load builds about 15 MB of JavaScript and takes 30–90 seconds. Later loads are faster.
- Press `r` in Terminal 2 to reload the app after code changes.

If your PC's IP changes (a router restart can do this), run `ipconfig`, update `mobile/.env.local`, and restart Expo.

## 4. Fallback: Android development build (if Expo Go doesn't support SDK 58)

There's no Android SDK on this PC, so the build runs in Expo's cloud (EAS). It needs a free Expo account. `mobile/eas.json` has a `development` profile that produces an APK with the LAN API URL.

```powershell
cd D:\wrenchly\mobile
npx expo install expo-dev-client        # adds the dev-client launcher
npx eas-cli@latest login                # your Expo account (interactive)
npx eas-cli@latest build -p android --profile development
```
1. When the build finishes, EAS prints a link and a QR code. Open it **on the phone** and download the `.apk`.
2. Allow "Install unknown apps" for your browser when Android asks, then install it.
3. On the PC, run `npx expo start --lan --dev-client`. Open the **Wrenchly** app on the phone and it finds the dev server on the same Wi-Fi. You can also scan the QR or enter `http://192.168.1.3:8081`.

Note: after `expo-dev-client` is installed, use `npx expo start --go` when you want Expo Go again.

## 5. Device test script

Use **two phone numbers you control** (owner and mechanic) and **real customer numbers only with their permission**, or your own. Mark each row Pass, Fail or Blocked and add notes or screenshots.

| # | Area | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| 1 | Register / login | Create account → New to Wrenchly? → name, 10-digit mobile, password (8+). Then Sign out (More) and sign in again. Try a wrong password once. | Lands on garage setup after register. Wrong password shows "Wrong mobile number or password". Signing in again works. | | |
| 2 | Onboarding | Garage name + town → language chip → GST No → **Add these parts** | Home dashboard opens with your garage name. | | |
| 3 | Dashboard | Look at Home. Pull down to refresh. | ₹0 collected, 0/0/0 job counts, "Nothing pending", "No activity yet today". There's no fake data. | | |
| 4 | Parts set-up | More → Parts and stock → tap **Engine oil** → Selling price 420, Stock correction `5` → Save | Shows ₹420 and 5 litre. | | |
| 5 | Number plate entry | Home → **New job** → tap `AP`, then digits and letters for a test plate (e.g. AP 39 AB 1234). Try Delete, and long-press Delete. | Plate preview updates as `AP 39 AB 1234`. A dashed edge and a warning appear only for non-standard formats. Keys are easy to hit. | | Time how long it takes: target ≤ 8 s |
| 6 | Bike + customer registration | Next → pick model (search "Classic") → customer mobile → name (optional) → odometer → Continue | Moves to "What's wrong?". A bad mobile shows an error under the field. | | |
| 7 | Job card creation | Pick **Oil change** + **Brake work** chips → complaint text → (mechanic chip if you added staff) → **Create job** | Job #1 opens on the manila tag with plate, model and complaint, status **Waiting**. | | |
| 8 | Returning bike | New job → type the same plate | A "Bike you've serviced before" card appears with the customer → **Use this bike** | | |
| 9 | Add parts and labour | Job → **Add** → Part → Engine oil → qty 1 → Add part. Add → Labour → "Labour" → ₹500 → Add labour. | Lines appear, estimate is ₹920, and stock of Engine oil drops to 4 in Parts. | | |
| 10 | Repair tracking | **Start work** → status Working, stepper moves. Tick an item done. **Mark ready** → a message sheet opens. | Status changes are instant with haptic feedback. Home counts update (pull to refresh). | | |
| 11 | WhatsApp: bike ready | On the "bike is ready" sheet, edit the text → **Send on WhatsApp** | WhatsApp opens on the customer's chat with your edited text. Nothing is sent until you tap send inside WhatsApp. | | |
| 12 | Billing | **Create bill** → discount ₹ 20 → check totals update → **Create bill for ₹900** → confirm | The bill opens as `INV/26-27/0001`, total ₹900, status Due ₹900. | | |
| 13 | Payment | Amount (prefilled 900) → change to 500 → UPI → Record. Then record 400 Cash. | First: Due ₹400 (also listed under More → Money due). Second: **Paid**. Home shows ₹900 collected (UPI ₹500, Cash ₹400). | | |
| 14 | Share bill | Bill → **Send bill** → Send on WhatsApp → open the link in the message | The link opens a bill page in the browser with the garage name, plate and ₹900. | | The phone needs to reach `192.168.1.3:8000` |
| 15 | Deliver | Back to job → **Deliver bike** | Status Delivered. Home "delivered today" is 1. | | |
| 16 | Voice recording | Home → **mic** → allow microphone → tap to start → say *"AP 39 AB 1234, Classic 350, engine oil changed, chain adjusted, labour 300 rupees"* → tap to finish | The timer runs and the level bars move. After stopping: **expected to fail** with "This development server can't listen to recordings yet. Type the note instead." No speech-to-text provider is configured. | | Confirms recording and upload work. Note if upload fails instead. |
| 17 | Voice review (typed path) | Recorder → **Type instead** → type the same sentence → **Fill job card** | The "Check before saving" screen shows the plate (Heard), a match to the existing bike, Engine oil with "Parts list price", "Chain adjusted" with **Not mentioned — add price**, and Labour ₹300 heard. The footer lists what's missing. | | |
| 18 | Review safety | Try **Save job card** without adding the chain price | It won't save, and the footer names the missing price. Add ₹50 → Save → the job opens with source mic icon. | | |
| 19 | Mechanic role | More → Staff → Add staff (mechanic) → sign in on the phone as the mechanic | Sees "My jobs" only. No prices, no bills, no dashboard money. | | |
| 20 | Offline behaviour | Turn Wi-Fi off → open a job / pull to refresh | A clear "No internet connection" error with Try again. The app doesn't crash. | | |

**Also note:** screen size and model of the phone, Android version, anything cut off at large font size (Settings → Display → Font size), text readable in sunlight, and any crash with the red error screen (screenshot it).

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Phone browser can't open `http://192.168.1.3:8000/healthz` | Router client isolation, phone on mobile data or a guest network, or the IP changed | Same Wi-Fi (not "guest"), turn mobile data off, re-check `ipconfig`. If it still fails, set the PC network to **Private** (Settings → Network → Wi-Fi → network properties) or allow ports 8000 and 8081 in an **admin** PowerShell: `New-NetFirewallRule -DisplayName "Wrenchly dev" -Direction Inbound -Protocol TCP -LocalPort 8000,8081 -Action Allow -Profile Private,Public` |
| Expo Go: "Project is incompatible with this version of Expo Go" | The installed Expo Go doesn't support SDK 58 | Update Expo Go, or use the development build in §4 |
| App loads but every screen says "No internet connection" | The API URL is wrong in the bundle | Check `mobile/.env.local`, then restart Expo with `npx expo start --lan --go --clear` |
| "Please sign in again" loop | Backend restarted with a different `WRENCHLY_JWT_SECRET` | Sign in again. Keep `.env` stable. |
| QR scan opens nothing | Scanned with the camera app instead of Expo Go | Scan from inside Expo Go, or enter `exp://192.168.1.3:8081` |

## 7. Known risks to watch during the device test

- **Audio upload path not yet run on Android:** `fetch(fileUri).blob()` followed by a PUT. If step 16 fails at upload rather than at the "can't listen" message, record the error text. The likely fix is switching to `expo-file-system` uploads.
- **Phone-number autofill on the OTP-less login** isn't relevant, but the keyboard type on the 10-digit field should be numeric. Check this.
- **Dev mode is slower than release.** Judge layout and flow, not raw speed.

## 8. Issues found on device

| Date | Issue | Status |
|---|---|---|
| 2026-11-27 | Onboarding step 3 showed "You already belong to a garage" | Fixed in code. Root cause and tests in IMPLEMENTATION-STATUS (Fix log). **Needs re-test on the phone** (rows 1–3). Your existing garage should now open directly at step 3. |

## 9. Results summary (to fill in)

| Date | Phone model / Android | Expo Go or dev build | Pass | Fail | Blocked | Tester |
|---|---|---|---|---|---|---|
| | | | | | | |
