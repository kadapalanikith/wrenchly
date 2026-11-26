# Screen Inventory, Specs and Wireframes (MVP)

> **Status:** v0.1 **proposal** (2026-11-26). Builds on `docs/06-mobile-app.md` (S1–S24) without adding features outside the PRD's MVP scope. Wireframes are low-fidelity ASCII. High-fidelity frames for the priority screens: source in [`hifi/`](hifi/) (Design canvas `.dc.html` files; viewable in the private canvas the owner shares).

## 0. Navigation model

```
(auth) stack:  S1 Phone → S2 OTP → S3 Onboarding (owner, first time only)

(app) native bottom tabs — role-aware:
  Owner / Manager:   Home (S4) | Jobs (S6) | Customers (S15) | More
  Mechanic:          My jobs (S5) | More

Global entry points: [+ New job] and [Mic] on Home, Jobs and My jobs.

Stacks pushed over tabs (tabs hidden):
  New job (S7) → Job detail (S8) → Add items (S9) → Bill (S12) → Payment (S13 sheet) → Share (S14 sheet)
  Voice record (S10, full-screen modal) → Voice review (S11) → Job detail (S8)
  Customer (S16) → Vehicle history (S17)
  More → Dues (S18) · Reminders (S19) · Parts (S20–22) · Settings (S23) · Sync status (S24)
```

Typed routes come from Expo Router's typed routes. Deep links: `wrenchly://jobs/{id}`, `wrenchly://voice/{draftId}` (used by the "draft ready" push).

**Terminology in the UI:** Job card = "Job". Invoice = "Bill". Estimate = "Estimate". Customer dues = "Due".

---

## 1. Garage onboarding (S1 → S2 → S3)

### S1 Phone
- **Purpose:** identify the user with the least friction.
- **Layout:** Wrenchly wordmark (small, top-left), headline "Enter your mobile number", `PhoneInput` with fixed +91, consent line ("We'll send a 6-digit code by SMS"), language switcher (top-right, `Aa` + current language name).
- **Primary:** Send code. **Secondary:** none.
- **Validation:** 10 digits, starting 6–9. Inline error "Enter a 10-digit mobile number".
- **States:** sending (button loading) · rate-limited ("Too many tries. Try again in 9 min.") · offline (button disabled + banner).
- **A11y:** the input is auto-focused with the numeric keyboard. The language switcher is labelled "Change language, current English".

### S2 OTP
- 6 boxes (one input underneath for paste and autofill), SMS Retriever auto-fill on Android, resend timer (30 s), "Change number".
- **Errors:** wrong code (shake + "That code didn't match. 4 tries left."), expired ("Code expired. Send a new one.").
- On success, an existing staff member goes to Home. A new number with no garage goes to S3. A number invited as staff goes to Home with a welcome sheet showing garage name and role.

### S3 Onboarding (3 steps, progress "1 of 3")
```
┌──────────────────────────────┐
│ Set up your garage     1 of 3│
│                              │
│ Garage name                  │
│ [ Sri Sai Bike Works       ] │
│ Area / town                  │
│ [ Gajuwaka, Visakhapatnam  ] │
│ Language for the app         │
│ (English)(తెలుగు)(हिंदी)(தமிழ்) │
│                              │
├──────────────────────────────┤
│ [          Next            ] │
└──────────────────────────────┘
```
- **Step 1:** garage name (required, 2–60 chars), area (required), app language (chips; the voice language defaults to the same).
- **Step 2, Bills:** "Do you have GST registration?" with Yes/No chips. If Yes: GSTIN field (15 chars, format + checksum, state code auto-derived) and an "I'll add it later" link. Bill prefix default `INV` (advanced, collapsed).
- **Step 3, Parts:** "Start with common two-wheeler parts?" A preview list of 20 template parts with editable price fields (blank price = add later). **Primary:** Add these parts. **Secondary:** Skip for now.
- **Finish:** Home, with a one-time coach mark on the mic: "Tap and say what's wrong with the bike."
- **Exit:** back on step 1 returns to S1 after confirmation. Progress is saved per step (server) so a killed app resumes.

---

## 2. Dashboard (S4 Home — owner/manager)

```
┌──────────────────────────────┐
│ Sri Sai Bike Works     ☁ ✓   │
│ Today, Thu 26 Nov            │
│                              │
│ ₹8,450          collected    │  ← DashboardStat (Barlow display)
│ Cash ₹3,200 · UPI ₹5,250     │
│                              │
│ ┌───────┐┌───────┐┌───────┐  │
│ │ 4     ││ 3     ││ 2     │  │  Waiting / Working / Ready (tap → Jobs filtered)
│ │Waiting││Working││ Ready │  │
│ └───────┘└───────┘└───────┘  │
│                              │
│ ⚠ ₹18,400 due from 12 people │  → Dues
│ 🔔 6 service reminders today │  → Reminders
│ 📦 3 parts running low       │  → Parts (low stock)
│                              │
├──────────────────────────────┤
│ [ + New job ]   (🎙 Speak)   │  action bar: secondary New job, mic button raised 88 dp
└──────────────────────────────┘
   Home   Jobs   Customers  More
```
(Icons drawn here as emoji only in ASCII; the build uses Lucide.)
- **Purpose:** answer "how is today going and what needs me?" in 3 seconds.
- **Content:** today's collected revenue by method (PRD H1), jobs by status, dues total, reminders due, low-stock count. Each is a tappable row leading to a filtered list. **No charts in MVP.**
- **Primary:** Speak (mic) and New job.
- **Loading:** skeleton numbers. Cached values are shown with "Updated 10:42 am" when offline.
- **Empty (new garage):** "No jobs yet today" with a Speak/New job prompt. Stats show ₹0, never blanks.
- **Error:** inline retry. Never a blank screen.
- **Permission:** Manager sees revenue only if the owner enables it (PRD/API §3). Otherwise the revenue block is replaced by jobs.
- **A11y:** the revenue block reads "Collected today, 8,450 rupees: cash 3,200, UPI 5,250".

### S5 My jobs (mechanic home)
A list of `JobTag`s assigned to me, grouped Working / Waiting / Ready. Each tag has a mic shortcut ("Add work by voice"). No revenue or prices unless permitted. Empty: "No jobs assigned to you right now."

---

## 3 & 4. Customer and vehicle registration (inside S7 New job)

**Decision:** there's no separate "register customer" or "register vehicle" form in the main flow. Registration happens **inline during intake**, keyed by the plate, because that's when it happens in real life. Standalone add exists only from Customers → "+ Add customer" (same components).

```
S7 New job — step A: Which bike?
┌──────────────────────────────┐
│ ←  New job                   │
│                              │
│   ┌──────────────────────┐   │
│   │▌IND│ AP 39 AB 1234   │   │  RegPlate lg, live preview
│   └──────────────────────┘   │
│                              │
│  [AP][TS][BH]  recent: …     │  PlateKeypad
│  [A][B][C][D][E][F][G][H]…   │
│  [1][2][3]                   │
│  [4][5][6]   ⌫               │
│  [7][8][9]                   │
│     [0]                      │
├──────────────────────────────┤
│ (🎙 Say it)   [ Continue   ] │
└──────────────────────────────┘
```
- **Match found** (debounced lookup as you type): a card shows "Classic 350 · Ravi Kumar · last visit 12 Aug, 18,240 km" with **Use this bike** (primary) and "Different owner?" (secondary, P2, hidden in MVP).
- **No match:** "New bike. Add details." Step B.

```
S7 step B: New bike & customer
┌──────────────────────────────┐
│ ←  New bike   AP 39 AB 1234  │
│ Bike model                   │
│ [ 🔍 Classic 350          ▾] │  searchable catalogue + aliases ("bullet")
│   Royal Enfield · Motorcycle │
│ Customer mobile              │
│ [+91 98765 43210           ] │  → if phone exists: "Ravi Kumar, 2 bikes" auto-link
│ Customer name (optional)     │
│ [                          ] │
│ Odometer (km, optional)      │
│ [ 18,240                   ] │
├──────────────────────────────┤
│ [          Continue        ] │
└──────────────────────────────┘
```
- **Validation:**
  - Reg number format (Indian state series and BH series). On mismatch: warning "This doesn't look like a standard number. Use it anyway?" (allowed, plate shows dashed border).
  - Mobile is required (10 digits).
  - Model is required. If not in the catalogue, "Not in list? Type make and model" (free text).
  - Odometer must be numeric and ≥ last odometer, otherwise a warning (not a block).
- Then **step C, What's wrong?:** quick-job chips (General service, Oil change, Brake work, Chain adjust, Clutch, Electrical, Puncture, Washing), a complaint text field, **mic** ("Say what's wrong"), assign mechanic (chips with names). **Primary:** Create job → S8.
- **Offline:** the whole flow works offline (new IDs client-generated). The job shows "Will sync" until uploaded. A job number placeholder `#—` is replaced on sync. **[DECISION]** Job numbers are server-assigned, so offline jobs show a temporary "New" label. This is consistent with the architecture, which has no offline numbering.

---

## 5 & 6. Voice-based job intake and review (S10, S11)

Full specification in [VOICE-FLOW.md](VOICE-FLOW.md). Review wireframe:

```
S11 Check the job card
┌──────────────────────────────┐
│ ←  Check before saving       │
│ ▸ What we heard (tap to read)│  TranscriptCard, collapsed
│                              │
│ Bike                         │
│ ┌──────────────────────────┐ │
│ │▌IND│ AP 39 AB 1234 │🎙Heard│ │
│ │ Royal Enfield Classic 350 │ │  ✓ Matches a bike you've serviced
│ └──────────────────────────┘ │
│ Customer                     │
│ ┊ Mobile  Not mentioned ─ add┊│  warning, dashed — required
│                              │
│ Work done                    │
│ Engine oil   1 × ₹420  📦Parts list│
│ Brake shoe   1 × ₹350  📦Parts list│
│ Chain adjust   — ₹?   ┊add price┊ │
│ Labour         ₹500  🎙Heard "500 rupees"│
│                              │
│ Estimate total      ₹1,270*  │  *server-computed; excludes unpriced lines
├──────────────────────────────┤
│ Nothing is saved until you tap Save │
│ [ Discard ]   [ Save job card ] │
└──────────────────────────────┘
```

---

## 7. Job status tracking (S6 Jobs board, S8 Job detail)

### S6 Jobs
- Segmented tabs: **Waiting · Working · Ready · Done today**, each with a count. A list of `JobTag`s (FlashList), sorted by promised time, then age.
- Search (plate digits or customer name). Filter by mechanic (chip row).
- **Empty per tab:** "No bikes waiting." **Error:** cached list + banner.

### S8 Job detail
```
┌──────────────────────────────┐
│ ←  Job #42            ⋮      │
│ ╔════════════════════════╗   │  JobTag lg (manila)
│ ║ ○  #42      Working    ║   │
│ ║ ▌IND│ AP 39 AB 1234    ║   │
│ ║ Classic 350 · Ravi K.  ║   │
│ ║ "Brake noise, oil due" ║   │
│ ╚════════════════════════╝   │
│ Waiting ━━ Working ── Ready ── Delivered │  StatusStepper
│                              │
│ Work & parts           + Add │
│ ☑ Engine oil  1 × ₹420  ₹420 │
│ ☐ Brake shoe  1 × ₹350  ₹350 │
│ ☐ Labour             ₹500    │
│ Estimate            ₹1,270   │
│                              │
│ Mechanic: Suresh   (change)  │
│ Promised: Today 5 pm         │
│ Photos (2)        + Add      │  P1
├──────────────────────────────┤
│ [ Share estimate ] [Mark ready]│  primary changes with status
└──────────────────────────────┘
```
- **Primary action by status:** Waiting → Start work · Working → Mark ready · Ready → Create bill · Delivered → View bill.
- **Secondary:** Share estimate (owner/manager), mic (add work by voice).
- **Overflow (⋮):** Cancel job (confirm, reason), Call customer, WhatsApp customer.
- **Validation:**
  - Can't mark ready with zero lines ("Add at least one work item").
  - Delivered requires a bill (or owner "Deliver on credit" with reason, per API).
  - Invalid transitions are never offered.
- **Conflict (409):** "Suresh updated this job a moment ago" with a refreshed view.
- **Mechanic view:** no prices unless permitted. Primary actions are limited to Start/Ready and adding items.

---

## 8. Estimate and bill (S12, S13, S14)

### S12 Bill
```
┌──────────────────────────────┐
│ ←  Bill for job #42          │
│ Ravi Kumar · AP 39 AB 1234   │
│ ─────────────────────────────│
│ Engine oil      1 × 420  420 │
│ Brake shoe      1 × 350  350 │
│ Labour                   500 │
│ ─────────────────────────────│
│ Subtotal              ₹1,270 │
│ Discount  [ ₹ | % ] [  70  ] │
│ CGST 9% / SGST 9%   (GST only)│
│ Round off              ₹0.00 │
│ Total                 ₹1,200 │  money.lg, server-computed
│ Next service reminder: 24 Feb│  editable, from rule
├──────────────────────────────┤
│ [       Create bill #—       ]│
└──────────────────────────────┘
```
- **Confirm dialog:** "Create bill? Bill number INV/26-27/0043 will be used. Bills can't be edited after this. Wrong bill? You can void it (owner only)."
- **Online only:** offline shows a disabled button plus "Bills need internet to get a number. Your job is saved."
- Totals are re-fetched from the server preview on every discount change (debounced 300 ms). A skeleton shows on totals while loading. **The client never computes the total.**
- **Validation:** the discount can't exceed the subtotal. Percent is 0–100. It needs the `price:edit` permission.

### S13 Payment (bottom sheet after the bill is created)
- Amount (prefilled with the due, editable), method chips (Cash / UPI / Card / Other), optional UPI ref. **Primary:** Record ₹1,200. **Secondary:** "Customer will pay later" (leaves it due).
- Partial payment: "₹700 received, ₹500 due" with a clear confirmation.
- Overpayment is blocked inline: "More than the due amount (₹1,200)."

### S14 Share (sheet)
- Message preview in the garage's language: "Namaste Ravi garu, your bill from Sri Sai Bike Works is ₹1,200. View: wrenchly.in/b/…".
- **Primary:** Send on WhatsApp (opens the WhatsApp share intent with the customer's number). **Secondary:** Copy link, Other apps.
- **Estimate share** reuses this sheet with estimate wording.

---

## 9. Customer history (S15, S16, S17)

- **S15 Customers:** search (name/phone/plate) with results as rows (name, phone, plates as `RegPlate sm`, due badge). Empty search: "No match for '98765…'" + Add customer.
- **S16 Customer:** `CustomerCard` (call / WhatsApp), Due amount with **Record payment** and **Send reminder**, vehicles list, bills list (paid/due status).
- **S17 Vehicle history:** plate header, model, last odometer, and a timeline of jobs (date, km, top 3 items, amount, status). Tap an entry to open the job/bill. Empty: "First visit. History will appear here."

---

## 10. Settings and staff (S23)

- **More menu:** Dues, Reminders, Parts, Settings, Sync status, Help (WhatsApp support link), Profile (name, role, logout).
- **Settings → Garage:** name, address, phone, GST (on/off + GSTIN), bill prefix (locked after the first bill), logo (optional).
- **Settings → Staff:** list (name, phone, `RoleBadge`, active toggle). **+ Add staff** sheet: phone, name, role chips (Manager / Mechanic) with a one-line explanation of each role. Deactivate needs confirmation ("Suresh will be signed out within 15 minutes").
- **Settings → Permissions:** toggles for "Mechanics can see prices" and "Managers can see revenue".
- **Settings → Language:** app language and voice language.
- **Settings → Reminders:** service interval rules per job type (days, km) with defaults.
- **Owner only** (enforced server-side). Others don't see the Settings entry.
- **Validation:** can't remove the last owner. Phone is unique across garages (MVP constraint), with the error "This number is already used in another garage."

---

## 11. Remaining screens (brief)

| Screen | Key spec |
|---|---|
| S9 Add items | Search parts (fuzzy, aliases). "Common for Classic 350" top chips (from history). Labour presets. `QtyStepper`. Price prefilled from the parts list (editable with permission). Low-stock warning inline ("Only 1 left"). Free-text part allowed (shown "Not in parts list"). |
| S18 Dues | Sorted by amount and age. Row: name, amount (warning), oldest bill age. **Send reminder** opens the share sheet with dues wording. |
| S19 Reminders | Today and overdue. Row: plate, customer, "General service due (90 days)". **Send** → share sheet → marks sent. Dismiss. |
| S20–S22 Parts | List with stock qty and a low-stock chip. Part detail: prices (purchase price owner-only), reorder level, stock ledger. Stock in: supplier (optional), items, qty, cost. |
| S24 Sync status | Pending changes count, voice uploads queued, last synced time, **Sync now**, per-item failures with retry. |
