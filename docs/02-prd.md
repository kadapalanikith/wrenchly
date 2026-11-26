# 02 — Product Requirements Document (PRD)

> **Status:** Draft v0.1 (2026-11-26). Scope is provisional until Phase 1 discovery (`01-discovery-and-competitors.md`) confirms the core pains.
> Tags: **[FACT]**, **[ASSUMPTION]**, **[DECISION]** (a choice we made that can be revisited).

---

## 1. Problem

Independent two-wheeler garages run on notebooks, memory and WhatsApp. **[ASSUMPTION]** This causes:

1. **Lost money:** forgotten customer dues, and parts used but not billed.
2. **Lost repeat business:** no one reminds customers when the next service is due.
3. **Disputes:** verbal estimates don't match final bills.
4. **No visibility:** the owner can't see today's revenue, pending jobs or stock without asking around.

Existing software is either generic billing (no vehicle or job context) or desktop-era GMS that is slow to use with greasy hands at a busy counter.

## 2. Goals and non-goals

### Goals (MVP / pilot)
| ID | Goal | Metric | Target (pilot) |
|---|---|---|---|
| G1 | Faster job intake than paper | Median time from "bike arrives" to "job card saved" | ≤ 45 s (tap), ≤ 30 s (voice) |
| G2 | Daily habit | Pilot garages creating ≥ 70% of their jobs in Wrenchly | ≥ 5 of 8 garages by week 4 |
| G3 | Money recovered | ₹ of dues collected after a Wrenchly reminder plus revenue from reminder-driven repeat visits | Visible per garage. Target set after baseline. |
| G4 | Trustworthy records | Invoices with total mismatches between line items and total | **0** (deterministic calculation) |
| G5 | Willingness to pay | Pilot garages converting to paid after trial | ≥ 3 |

### Non-goals (MVP)
Accounting/ledgers, GST e-invoicing/e-way bills, payroll, customer-facing app, online booking, multi-branch, car workshops, AI diagnosis, text-to-speech. See §7.

## 3. Personas

### P1 — Ravi, owner-mechanic (primary buyer and user)
- 38, runs a 3-mechanic garage, ~10–20 bikes/day. **[ASSUMPTION]**
- Speaks Telugu (or the local language) day to day, mixes in English part names. Reads basic English and numbers.
- Budget Android phone (~₹10–15k), mobile data, sometimes weak signal inside the shed.
- Uses WhatsApp, YouTube and PhonePe. Tried a billing app once and stopped because "too many fields".
- **Wants:** to know who owes him money, get customers back for service, finish billing fast at closing time.
- **Fears:** looking slow in front of customers, losing data, monthly fees with no visible return.

### P2 — Suresh, senior mechanic (daily user, not buyer)
- 26, works on 6–8 bikes/day. Hands are dirty, phone in pocket.
- **Wants:** to log work without stopping, and to know what's assigned to him.
- **Will not:** type long text, fill forms, or handle money flows.
- **Implication:** voice capture and very large tap targets. Mechanic role sees only their own jobs and no prices by default (owner-configurable).

### P3 — Lakshmi, counter manager / service advisor (secondary, larger garages)
- Handles intake, estimates, customer calls and payments in 5+ mechanic garages.
- **Wants:** a status board of all bikes, quick customer lookup by phone or reg number, one-tap WhatsApp share.

### Anti-persona
Authorised dealer service centres, multi-city chains and car workshops. Do not design for them in the MVP.

## 4. End-to-end user journeys

### J1 — Onboarding (target: < 5 minutes, no training)
1. Download from Play Store, then enter phone number, then OTP.
2. Garage name, area, language preference (UI + voice), GST yes/no (GSTIN optional).
3. Optional: add staff by phone number with a role.
4. Optional: add top 20 parts from a **pre-filled two-wheeler parts template** (edit prices only).
5. Land on "New job" with a 10-second coach mark on the mic button.

### J2 — Walk-in to estimate (the core loop)
1. Tap **New Job**. Type or speak the reg number (e.g. `AP 39 AB 1234`).
2. **Known vehicle:** customer, model and last service auto-fill.
   **New vehicle:** reg number, make/model picker (searchable two-wheeler catalogue), customer phone, name.
3. Capture complaints/work by **voice** (J3) or by tapping common jobs (chips: "General service", "Oil change", "Brake pads", "Chain adjust"…).
4. Add parts from inventory and labour lines. Totals are computed by the backend.
5. Tap **Share estimate**. WhatsApp opens with the estimate link prefilled. Customer approves verbally or by link (approval recorded).
6. Assign mechanic. Status: `Open`.

### J3 — Voice job card (differentiator)
1. Mechanic holds the mic button and speaks:
   *"Royal Enfield Classic 350, AP 39 AB 1234. Engine oil changed, brake pads replaced, chain adjusted. Labour 500 rupees."*
2. The app uploads audio (queued if offline). The server transcribes and extracts structured fields.
3. **Review screen:** every extracted field is shown with a **confidence marker**. Missing fields are blank and flagged, never guessed. Parts are matched to inventory where possible ("Brake pad: matched to *Brake Shoe – Front* in stock"). Unmatched items are shown as free text.
4. Mechanic or advisor corrects and taps **Confirm**. Only then is a job card created or updated.
5. Prices spoken aloud are used **only** if spoken. Otherwise the inventory price is used, or the field is left blank. All totals are computed by the backend.

### J4 — Work in progress to completion
1. Mechanics see "My jobs". They add parts used and mark items done (voice or tap).
2. Parts added deduct stock immediately (stock ledger entry).
3. Mechanic taps **Ready**. The advisor gets a notification. Optional WhatsApp to customer: "Your bike is ready."

### J5 — Billing and payment
1. Advisor opens the ready job and taps **Create invoice**. Lines are snapshotted from the job card and the invoice number is assigned.
2. Apply discount (₹ or %, permission-controlled).
3. Record payment: Cash / UPI / Card / **Partial / Credit (due)**.
4. Share invoice (PDF link via WhatsApp). Job moves to `Delivered`.

### J6 — Collect dues
Dashboard shows "₹18,400 due from 12 customers". Tap a customer to get a one-tap WhatsApp reminder with the amount and UPI details. Record payment when received.

### J7 — Service reminders
On invoice, a reminder date is set automatically from the job type (e.g. general service: 90 days or 2,500 km, configurable). Each morning the **Reminders due** list shows customers. One tap sends a pre-written WhatsApp message. Track whether the customer returned.

### J8 — Owner end-of-day
Dashboard: today's revenue (cash vs UPI), jobs completed / pending, dues outstanding, low-stock parts.

## 5. Functional requirements and acceptance criteria (MVP)

Priority: **P0** = pilot cannot start without it. **P1** = within pilot. **P2** = after pilot.

### A. Auth and garage setup
| ID | Requirement | Pri | Acceptance criteria |
|---|---|---|---|
| A1 | Phone + OTP login | P0 | Given a valid Indian mobile, OTP is delivered in < 30 s. 5 failed attempts lock for 15 min. Session persists for 30 days with refresh. |
| A2 | Garage profile | P0 | Name, address, phone, logo (optional), GST on/off + GSTIN validation (format + checksum), invoice prefix, UI language. |
| A3 | Staff and roles | P0 | Owner can invite by phone with role Owner / Manager / Mechanic and deactivate staff. A deactivated user's tokens are revoked within 1 refresh cycle (≤ 15 min). |
| A4 | Role permissions | P0 | Matrix in `05-api-spec.md` §3 is enforced **server-side**. Mechanic cannot see revenue or dashboard, or change prices (unless the owner enables it). |

### B. Customers and vehicles
| ID | Requirement | Pri | Acceptance criteria |
|---|---|---|---|
| B1 | Customer record | P0 | Name (optional at intake), mobile (required, unique per garage, normalised to E.164), notes. |
| B2 | Vehicle record | P0 | Reg number (normalised: uppercase, no spaces; validated against Indian formats including BH series; override allowed with warning), make, model, variant (optional), year (optional), odometer at each visit. |
| B3 | Lookup | P0 | Search by partial phone, reg number or name returns in < 500 ms for 10k records. Works on cached data when offline. |
| B4 | Service history | P0 | Vehicle screen lists past jobs with date, odometer, work and amount. |
| B5 | Ownership change | P2 | Vehicle can move to a new customer while keeping history. |

### C. Job cards
| ID | Requirement | Pri | Acceptance criteria |
|---|---|---|---|
| C1 | Create job card | P0 | Vehicle + complaint required. Gets a sequential per-garage job number. Creation works offline and syncs later without duplicates (idempotency key). |
| C2 | Line items | P0 | Labour (description, amount) and parts (from inventory or free text, qty, unit price). Totals computed server-side in integer paise. |
| C3 | Status flow | P0 | `draft → open → in_progress → ready → delivered` plus `cancelled`. Invalid transitions are rejected with 409. Every transition is audit-logged with user and time. |
| C4 | Assign mechanic | P0 | Assigned mechanic sees the job in "My jobs". |
| C5 | Estimate share + approval | P1 | Shareable read-only link (unguessable token, expires in 30 days). Approval timestamp and method recorded. |
| C6 | Photos | P1 | Up to 5 photos per job (before/after, damage), compressed client-side to ≤ 300 KB each. |
| C7 | Status board | P1 | Kanban-style list by status for Manager/Owner. |

### D. Billing
| ID | Requirement | Pri | Acceptance criteria |
|---|---|---|---|
| D1 | Invoice from job card | P0 | Snapshot of lines (later edits to parts/prices don't change issued invoices). Number is sequential per garage per financial year with no gaps. |
| D2 | Discounts | P0 | Line-level or invoice-level, ₹ or %. Rounding rule documented and tested (round half up to the rupee at invoice total only). |
| D3 | Tax | P0 | If garage is GST-registered: per-line GST rate, CGST/SGST split (intra-state), HSN/SAC fields. If not registered: a "Bill of Supply" style invoice with no tax lines. **[DECISION]** IGST and e-invoicing excluded from MVP. |
| D4 | Payments | P0 | Multiple payments per invoice (cash/UPI/card/other). Status = unpaid / partial / paid, derived from sums. Overpayment rejected. |
| D5 | Invoice PDF + share link | P0 | PDF renders in < 3 s and supports regional-language garage name. Share via WhatsApp intent. Public link shows invoice only, with no other customer data. |
| D6 | Void invoice | P1 | Void with reason (Owner only). Stock is not auto-restored; a prompt is shown instead. Number is retained (no reuse). |

### E. Inventory
| ID | Requirement | Pri | Acceptance criteria |
|---|---|---|---|
| E1 | Parts catalogue | P0 | Name, part no (optional), brand, unit, sale price, purchase price (owner-only), reorder level, GST rate/HSN if GST garage. Seeded from a 2W template. |
| E2 | Stock ledger | P0 | Every change is a ledger row (stock-in, job consumption, adjustment, return). Current qty = sum of ledger. Adding a part to a job deducts stock, and removing it restores stock. Negative stock is **allowed with a warning** (reality: parts get used before they're entered). |
| E3 | Stock-in | P1 | Record purchase: supplier, items, qty, cost. |
| E4 | Low stock | P1 | List of parts at or below reorder level. Dashboard badge. |
| E5 | Suppliers | P1 | Name, phone, notes. |

### F. Voice assistant
| ID | Requirement | Pri | Acceptance criteria |
|---|---|---|---|
| F1 | Record and upload | P1 | Hold-to-talk, max 90 s, compressed (AAC/Opus, ≤ 1 MB/min). Queued offline and uploaded when online. |
| F2 | Transcribe + extract | P1 | Returns a draft with fields: reg number, make/model, customer name/phone (if spoken), complaints, work items, parts, labour amounts, odometer. Each field is either a value with a source span from the transcript, or null. |
| F3 | No fabrication | P0 for voice | Any value not present in the transcript must be null. Enforced by schema + server-side check that numbers/reg numbers appear in the transcript. Covered by eval set. |
| F4 | Review and confirm | P1 | Nothing is persisted as a job card until the user taps Confirm. Draft and corrections are stored for quality measurement. |
| F5 | Languages | P1 | English + **one** regional language (chosen by pilot city) at launch. Others added after accuracy targets are met. |
| F6 | Quality bar | P1 | On the eval set: ≥ 90% field-level precision, **≥ 99% precision on money values** (wrong is worse than missing), and median end-to-end latency ≤ 6 s for 30 s audio. |

### G. Notifications and follow-ups
| ID | Requirement | Pri | Acceptance criteria |
|---|---|---|---|
| G1 | Customer messages via WhatsApp share intent | P0 | Estimate, ready, invoice, due reminder and service reminder use templated text in the garage's language with a link. **[DECISION]** MVP uses `wa.me` / share intent (free, sent from the garage's own number). WhatsApp Business API comes later. |
| G2 | Staff push | P1 | FCM push to staff for "job assigned" and "job ready". |
| G3 | Service reminders | P1 | Auto-created on invoice from job-type rules. Daily due list. Track sent / returned. |

### H. Dashboard
| ID | Requirement | Pri | Acceptance criteria |
|---|---|---|---|
| H1 | Today | P0 | Revenue collected today (by method), invoices issued, jobs by status, dues total. Numbers reconcile exactly with invoice/payment records. |
| H2 | Period report | P1 | Revenue and job count by day for a date range, plus top services and top parts. |
| H3 | Money recovered | P1 | Dues collected after reminder, and repeat visits after service reminder. |

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Core screens interactive in < 1.5 s on a ~₹10k Android phone (target device: 3–4 GB RAM, Android 11+). API p95 < 300 ms excluding voice. |
| Offline tolerance | Read: last-synced customers, vehicles, open jobs and parts are available offline. Write: create job, add items, change status and record payment queue offline with idempotency keys. **[DECISION]** No offline invoice *numbering*. Invoice finalisation needs a connection to guarantee gap-free numbers. |
| Reliability | Daily automated DB backups, 7-day point-in-time recovery, restore tested monthly. |
| Security | TLS everywhere, JWT access tokens (15 min) + rotating refresh tokens, server-side RBAC, tenant isolation tested, secrets in env/secret manager, rate limiting on auth. |
| Privacy (DPDP Act 2023) | Collect minimum customer data (phone, optional name). Notice to customers in shared messages. Garage can export and delete customer data. Voice recordings auto-deleted after 30 days unless the garage opts in to keep them for quality. **Have a lawyer review before paid launch.** |
| Localisation | UI strings externalised. English + pilot language at launch. Numbers in Indian format (₹1,23,456). |
| Accessibility | Tap targets ≥ 48 dp, high contrast, works in bright sunlight, min font 16 sp. |
| Observability | Structured logs with request ID and garage ID, error tracking, uptime check, AI cost per garage per day. |

## 7. MVP scope

### IN (pilot MVP)
Phone OTP auth · garage setup · 3 roles · customers & vehicles · job cards with status flow · estimate share link · invoice (GST and non-GST) + PDF + share · payments incl. partial/credit · dues list · parts catalogue (seeded) + stock ledger + low stock · service reminders with WhatsApp share · today dashboard · **voice job card (English + 1 regional language)** · offline-tolerant intake · Android only.

### OUT (explicitly excluded, with reason)
| Feature | Why excluded | Revisit when |
|---|---|---|
| iOS app | Target users are mostly Android **[ASSUMPTION]**; Apple dev fee + QA time | > 10% of leads ask for it |
| WhatsApp Business API automation | Per-message cost + BSP fees + template approval. Share intent is free and uses the garage's trusted number. | Garages ask for automatic sending |
| Razorpay subscriptions | Pilot is ≤ 10 garages; collect via UPI manually | > 20 paying garages |
| GST e-invoicing, e-way bills, IGST, GSTR export | Most target garages are likely below thresholds **[ASSUMPTION]** | Discovery shows GST garages are a big share |
| Accounting / ledgers / expenses | Vyapar etc. do this; not our wedge | Never, unless customers demand it |
| Purchase orders, supplier payments | Complexity; stock-in is enough | After pilot |
| Customer-facing app / online booking | Customers won't install an app for one garage | Maybe never |
| AI repair diagnosis / suggestions | Liability, trust, and not a validated pain | After voice accuracy is proven |
| Text-to-speech | Noisy environment; no clear use | Evidence of need |
| Multi-branch, franchise | Out of segment | Segment expansion |
| Full multi-device offline conflict resolution | Very expensive to build right; last-write-wins on a few fields is enough for the MVP | Pilot shows conflicts |
| Hindi / Tamil (beyond pilot language) | Each language needs its own eval set and tuning | After the first language hits the F6 bar |
| Car workshops | Out of segment | After 2W product-market fit |

## 8. Pricing hypotheses (to validate, not to build yet)

**[ASSUMPTION]** The proposed ₹299 / ₹699 / ₹1,499 ladder is probably **too high at the top** for this segment. A garage doing ~₹3–5k/day revenue will compare Wrenchly to the ₹5,000/year (≈ ₹417/month) one-time-ish tools and free billing apps.

Recommended hypothesis to test:
- **Free:** 30-day trial, everything included.
- **Basic, ₹199–299/month** (or ₹1,999–2,999/year): all MVP features, 1–3 staff, voice with a fair-use cap.
- **Plus, ₹499–699/month:** more staff, automated WhatsApp reminders (when built), reports.
- Drop the ₹1,499 tier until there is a segment (6+ mechanic garages) that clearly values it.
- **Annual prepaid with discount** probably converts better than monthly in this segment **[ASSUMPTION]**. Test both.

Unit economics: see `07-roadmap-and-costs.md`.

## 9. Open questions (resolve in Phase 1)
1. Which city/language for the pilot?
2. What share of target garages is GST-registered?
3. Does the owner or a mechanic hold the phone during intake?
4. Is a shared counter phone/tablet more common than per-mechanic phones?
5. Do garages want customers to receive messages from the garage's own WhatsApp number? (Supports the share-intent decision.)
6. How do garages price labour: fixed menu, or decided per job?
