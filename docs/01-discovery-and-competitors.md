# 01 — Product Discovery & Competitor Analysis

> **Status:** Draft v0.1 (2026-11-26). Nothing in this document has been validated with a real garage yet.
> Every claim is tagged: **[FACT]** = verifiable from a cited public source, **[ASSUMPTION]** = our hypothesis, must be validated, **[UNVERIFIED]** = third-party claim we have not checked hands-on.

---

## 1. The honest starting point

Wrenchly today is a hypothesis, not a product. The single biggest risk is **not technical** — it is that small two-wheeler garages will not change their habits or pay for software. Phase 1 exists to kill or confirm that risk cheaply, *before* we write production code.

**Our real competitor is not other software.** It is:

1. A paper job-card book or a notebook.
2. WhatsApp (photos of bikes, voice notes, sending totals).
3. UPI QR on the wall (PhonePe / GPay / Paytm).
4. The owner's memory.

This stack costs ₹0, needs no training, and works offline. Wrenchly must beat it on **speed and money recovered**, not on features.

---

## 2. Market facts vs assumptions

| # | Statement | Tag | Source / how to validate |
|---|---|---|---|
| M1 | India's registered two-wheeler parc was ~257M in 2023, projected toward ~365M by 2028. | [UNVERIFIED] — paid market report | [Ken Research](https://www.kenresearch.com/industry-reports/india-two-wheeler-aftermarket-services-market) |
| M2 | Independent local garages hold ~80% of two-wheeler after-sales (by share, not count). | [UNVERIFIED] — press article | [Entrepreneur India](https://www.entrepreneur.com/en-in/news-and-trends/heres-why-indias-two-wheeler-aftersales-market-needs-a/341300) |
| M3 | There is **no reliable public count** of independent two-wheeler garages. One report lists ~115k "players" without defining the term. | [FACT] that no official count was found | Ken Research (above). Treat any TAM slide number as a guess. |
| M4 | Most small two-wheeler garages are **not GST-registered** (service turnover below ₹20 lakh threshold; ₹10 lakh in special-category states). | [ASSUMPTION] — threshold is law, share of garages below it is unknown | Ask every interviewee. Confirm threshold with a CA. |
| M5 | Garage owners overwhelmingly use **Android** phones. | [ASSUMPTION] (strong) | Note phone model in every interview. |
| M6 | Owners lose real money from (a) forgotten credit/udhaar, (b) customers not returning for next service, (c) parts used but not billed. | [ASSUMPTION] — this is our core value hypothesis | Ask for specific recent incidents and ₹ amounts. |
| M7 | Mechanics will speak to a phone in a noisy workshop rather than type. | [ASSUMPTION] — **highest-risk product bet** | Record 100 real voice samples during discovery (with consent). |
| M8 | Owners will pay ₹299/month. | [ASSUMPTION] | Pre-sell: ask for ₹299 for the first month of the pilot. |

---

## 3. Competitor landscape

> Competitor details below come from vendor listings and directories found on 2026-11-26. **None have been trialled.** Action item: sign up for free trials of the top 4 and do a 30-minute teardown each (onboarding time, time-to-first-job-card, language support, price).

### 3.1 Direct: garage management software (India)

| Product | Positioning (per listings) | Notes | Tag |
|---|---|---|---|
| **TTN Garage** | Workshop management + **spare-parts procurement**; English & Hindi; job tracking, billing, inventory; targets 2W shops. | Most direct competitor. Parts procurement suggests a marketplace business model (software may be a loss-leader). | [UNVERIFIED] [Capterra](https://www.capterra.in/software/188986/ttn-garage) |
| **AllWheels** | GST billing, inventory, CRM, job management, **WhatsApp automation**; has a 2W option. | Already has the WhatsApp reminder story — reminders alone are not a moat. | [UNVERIFIED] [Capterra](https://www.capterra.in/software/1105545/AllWheels) |
| **RAMP Garage Management** | Hyderabad-based; lists 2W/3W workshops; 7-day trial. | Regional player in a likely target market. | [UNVERIFIED] [TechImply](https://www.techimply.com/profile/ramp-garage-management-software) |
| **MeriGarage** | Cloud GMS; ~₹5,000/year licence on IndiaMART. | ₹5,000/yr ≈ ₹417/month — a useful price anchor. | [UNVERIFIED] [IndiaMART](https://m.indiamart.com/impcat/garage-software.html) |
| **MotoSync, AUTOMATE, misc. IndiaMART vendors** | Generic GMS; IndiaMART listings ₹21k–₹40k one-time. | Desktop-era, sold by phone sales. | [UNVERIFIED] |
| **GarageGuru** (iOS) | Free app for spare parts and service charges. | Shows the "simple free app" end of the market. | [UNVERIFIED] [App Store](https://apps.apple.com/uy/app/garageguru/id6443813632) |

### 3.2 Indirect: general SMB billing apps

Vyapar, myBillBook, Khatabook, Zoho Invoice. **[ASSUMPTION]** These are already installed by many small Indian businesses. They do invoicing, GST and credit tracking well, but they know nothing about vehicles, job cards, mechanics or service intervals.

**Implication:** we must never lose on billing basics, but billing alone will not win. A garage already using Vyapar will only switch if Wrenchly is *faster for the vehicle-centric workflow*.

### 3.3 Not competitors, but context

- **OEM dealer DMS systems** serve authorised service centres, which are out of our segment.
- **GarageWorks, GoMechanic-style aggregators** are consumer-facing service networks. They compete *with* our customers for end-users, so some garages may see value in tools that help them retain customers.
- **Bosch 2-Wheeler Service Partner and similar franchise networks** bring their own tooling. Franchised garages are a lower-priority segment.

---

## 4. Defensible differentiation (and what is NOT defensible)

**Not defensible on its own:**
- "Voice input." Speech-to-text and LLM extraction are commodity APIs. Any competitor can add a mic button in a month.
- "WhatsApp reminders." AllWheels already claims this.
- "GST billing." Every billing app has it.

**Potentially defensible (each must be earned):**

1. **Speed of the core loop.** A walk-in bike goes to a shareable estimate in **under 30 seconds**, by voice or by 3 taps. This needs deep workflow design, not a feature checklist. Measurable, and hard to copy without rebuilding the UX.
2. **Code-mixed regional speech tuned to garage vocabulary.** Mechanics say things like *"chain set maarchi, clutch plate change, labour five hundred"*. A garage-specific lexicon of part names, slang and brand/model aliases (e.g. "Splendor", "Activa 6G", "Classic") in Telugu/Tamil/Hindi + English, evaluated on real recordings, compounds over time. Generic STT will be mediocre at this.
3. **Two-wheeler domain data.** A curated catalogue of makes, models, variants, common jobs, service intervals and part mappings means less typing and smarter reminders. It grows with every garage onboarded.
4. **Money-recovery ROI story.** "Wrenchly recovered ₹X in forgotten dues and brought back Y customers this month," shown on the dashboard. That turns software from a cost into an income line, and it is the only pitch that reliably sells to small business owners.
5. **Distribution.** Local parts distributors, mechanic associations and lubricant brand reps already visit every garage weekly. A channel partnership here beats any feature. (Out of scope for engineering, but critical for the business.)

**Positioning statement (draft):**
> For independent two-wheeler garage owners who run their shop from a notebook and WhatsApp, Wrenchly is the phone app that turns a spoken sentence into a job card, bill and reminder, in your language, so you stop losing money on forgotten dues and customers who don't come back. Unlike billing apps, it understands bikes, mechanics and service cycles.

---

## 5. Phase 1 discovery plan (this is your work, not code)

**Goal:** In 3 weeks, decide go / pivot / stop with evidence.

### 5.1 Who to interview
- **15–20 independent two-wheeler garages in ONE city** where you speak the local language. Do not spread across cities yet.
- Mix: 1–2 mechanic shops, 3–5 mechanic shops, one or two larger (6+).
- Talk to the **owner** and separately to **one mechanic** at each.

### 5.2 Interview script (30 min, in person, at the garage)
Ask about the past, not the future. "What did you do last time…" beats "Would you use…".

1. Walk me through the last bike that came in today, from arrival to payment.
2. How do you record what work was done? Can I see it? (Photograph the job book with permission.)
3. How do you tell the customer the estimate? How often do they dispute the final bill?
4. Who owes you money right now? How much in total? How do you track it?
5. When did a regular customer last stop coming? Do you contact customers for their next service?
6. How do you know when a part is running out? Has a part ever been used but not billed?
7. What apps are on your phone for the business? What have you tried and stopped using? Why?
8. Do you have GST registration? Do customers ask for GST bills?
9. **Voice test:** "Can you tell me what you did on that bike, as if telling a colleague?" Record 30–60 s on your phone, with consent. *This builds our STT evaluation set.*
10. If something solved [their top pain], what would it be worth per month? Would you pay ₹299 for a first month right now? (Ask for a real commitment and note the reaction.)

### 5.3 Also observe for 1–2 hours at 3 garages
Noise level, glove/greasy hands, phone sharing, connectivity (check signal bars), peak hours, who handles money.

### 5.4 Decision criteria (agree on these *before* interviewing)

| Signal | Go | Pivot / rethink |
|---|---|---|
| Garages with a painful, specific money-loss story (dues, lost repeat customers, unbilled parts) | ≥ 60% | < 30% |
| Owners who agree to a pilot | ≥ 8 of 20 | < 4 |
| Owners who will pay ₹299 for month 1 (or pre-commit) | ≥ 3 | 0 |
| Voice samples where a human can extract a correct job card | ≥ 80% | Mostly unusable (noise or slang), so voice becomes secondary and the product goes tap-first |
| Already happily using a GMS | < 25% | > 50% (the market is more contested than assumed) |

### 5.5 Concierge test (week 3, before building)
For 3–5 willing garages, run the service manually for 2 weeks. They send you a WhatsApp voice note per job; you reply with a formatted estimate/bill and send service reminders to their customers from a spreadsheet. If they don't keep sending voice notes when it's free and done by a human, software won't fix that.

### 5.6 Phase 1 outputs
- Interview notes (one page per garage) in `research/interviews/` (**strip customer phone numbers and names**).
- 50–100 consented voice recordings with human-written "correct job card" labels. This becomes the **AI evaluation set** (see `03-architecture.md` §6).
- Updated assumption table (§2) with each row marked validated or invalidated.
- Go / pivot / stop decision.
