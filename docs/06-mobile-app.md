# 06 — Mobile App Structure and Screen List

> **Status:** Draft v0.1 (2026-11-26). Android-first, Expo (managed workflow + dev client), TypeScript strict.

## 1. Stack choices

| Concern | Choice | Why |
|---|---|---|
| Navigation | **Expo Router** (file-based) | Standard for Expo, deep links for free (`wrenchly://jobs/…`) |
| Server state + offline cache | **TanStack Query** with persisted cache and paused mutations | Proven offline replay pattern. Avoids building a sync engine. |
| Local storage | `react-native-mmkv` (cache, small KV), `expo-secure-store` (tokens) | Fast. Tokens never go in plain storage. |
| Forms + validation | `react-hook-form` + `zod` (schemas generated from OpenAPI where possible) | Same rules client- and server-side |
| API client | Generated from OpenAPI (`openapi-typescript` + a thin `fetch` wrapper) | Contract drift breaks the build, not production |
| Audio | `expo-audio` (record AAC/m4a, mono, 16 kHz) | Small files, good for STT |
| i18n | `i18next` + `react-i18next`; `Intl.NumberFormat('en-IN')` for ₹ | Telugu/Tamil/Hindi strings as JSON |
| Push | `expo-notifications` + FCM | Staff-only notifications |
| Errors | Sentry React Native | Free tier is enough |
| Builds | EAS Build + EAS Update (OTA for JS fixes) | Pilot garages get fixes without the Play Store |

## 2. Folder structure

```
mobile/
  app/                         # Expo Router routes
    _layout.tsx                # providers: query, i18n, auth gate, theme
    (auth)/
      phone.tsx
      otp.tsx
      onboarding.tsx
    (app)/
      _layout.tsx              # bottom tabs (role-aware)
      index.tsx                # Home: today (owner) / My jobs (mechanic)
      jobs/
        index.tsx              # board / list by status
        new.tsx                # intake: reg no → vehicle → work
        [id]/index.tsx         # job detail
        [id]/items.tsx         # add parts/labour
        [id]/invoice.tsx       # invoice preview → issue → payment
      voice/
        record.tsx             # full-screen hold-to-talk
        [draftId].tsx          # review & confirm
      customers/
        index.tsx              # search
        [id].tsx               # profile, vehicles, dues
      vehicles/[id].tsx        # history
      dues.tsx
      reminders.tsx
      inventory/
        index.tsx
        [id].tsx
        stock-in.tsx
      settings/
        index.tsx
        garage.tsx
        staff.tsx
        language.tsx
  src/
    api/                       # generated types + client + query hooks
    features/                  # jobs/, billing/, voice/, inventory/ … (components + hooks)
    components/ui/             # design system: Button, BigButton, Field, Money, StatusChip, RegPlate
    lib/                       # money.ts, regno.ts, phone.ts, whatsapp.ts, offlineQueue.ts
    i18n/{en,te,ta,hi}.json
    theme/
  app.config.ts                # env-driven config (API URL per build profile)
  eas.json
```

## 3. Screen list (MVP)

| # | Screen | Role(s) | Key elements | Offline |
|---|---|---|---|---|
| S1 | Phone login | all | Big numeric keypad, +91 fixed | ❌ |
| S2 | OTP | all | Auto-read SMS (Android SMS Retriever) | ❌ |
| S3 | Onboarding | owner | 3 steps: garage, GST y/n, parts template | ❌ |
| S4 | Home / Today | owner, manager | Revenue today, jobs by status, dues, low stock, reminders due, **giant "New Job" + mic button** | cached |
| S5 | My Jobs | mechanic | Assigned jobs as large cards, mic button per job | ✅ |
| S6 | Job board | owner, manager | Tabs: Open / In progress / Ready / Delivered today | ✅ |
| S7 | New job (intake) | all | Reg-no input with plate-style keyboard, vehicle match, customer phone, quick-job chips, mic | ✅ |
| S8 | Job detail | all | Vehicle header, complaints, items, status actions, share estimate, photos | ✅ |
| S9 | Add items | all | Part search (fuzzy), recent/common parts, labour presets, qty stepper | ✅ |
| S10 | Voice record | all | Full-screen hold-to-talk, live level meter, 90 s limit, language toggle | ✅ (queued) |
| S11 | Voice review | all | Extracted fields with confidence colours, missing fields flagged, matched parts, edit inline, **Confirm** | ⚠️ needs draft |
| S12 | Invoice preview / issue | owner, manager | Lines, discount, tax summary, total, **Issue** | ❌ (issue) |
| S13 | Record payment | owner, manager | Amount (prefilled due), method chips, partial allowed | ✅ |
| S14 | Share sheet | owner, manager | WhatsApp prefilled text + link, copy link | ⚠️ link needs server |
| S15 | Customer search | owner, manager | Search by phone/name/reg | ✅ |
| S16 | Customer profile | owner, manager | Vehicles, dues, invoices, call/WhatsApp buttons | ✅ |
| S17 | Vehicle history | all | Timeline of jobs | ✅ |
| S18 | Dues | owner, manager | List by amount/age, one-tap WhatsApp reminder | cached |
| S19 | Reminders due | owner, manager | Today's service reminders, one-tap send, mark returned | cached |
| S20 | Inventory list | owner, manager (read: mechanic) | Search, low-stock filter | ✅ |
| S21 | Part detail / edit | owner, manager | Prices, reorder level, ledger | cached |
| S22 | Stock in | owner, manager | Supplier, items, qty, cost | ✅ |
| S23 | Settings | owner | Garage profile, staff, languages, reminder rules, mechanic permissions | ❌ |
| S24 | Sync status | all | Pending uploads/mutations, retry, last synced | ✅ |

## 4. UX rules for a garage floor

1. **One primary action per screen**, at the bottom, within thumb reach, ≥ 56 dp tall.
2. **Never require a keyboard for the happy path.** Use chips, steppers, pickers and voice.
3. **Reg-number input** uses a custom plate keyboard (state codes first, then digits) with auto-format `AP 39 AB 1234`.
4. **Money is always shown the same way** (`₹1,23,456`) by one `<Money>` component. Paise are hidden unless non-zero.
5. **Visible sync state:** a small cloud icon (synced / pending / offline). Never silently lose a write.
6. **Confirmation for irreversible actions** (issue invoice, void, cancel job) uses plain language: "Bill number INV/26-27/0042 will be created. This cannot be changed."
7. **High contrast, sunlight-readable** theme. Dark mode optional.
8. **Language switcher** is reachable in 2 taps. The voice language can differ from the UI language.
9. **Test on a ₹10k Android phone**, not an emulator or flagship.
