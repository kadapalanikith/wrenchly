# 07 — Roadmap, Milestones and Operating Costs (INR)

> **Status:** Draft v0.1 (2026-11-26).
> **Planning assumption:** one full-time developer (founder) plus occasional help. Adjust the timeline if that's wrong.
> **FX assumption:** US$1 = ₹88. All USD-priced services move with the exchange rate.

---

## 1. Roadmap and milestones

Each milestone ends in a **gate**. Don't start the next milestone until the gate passes or you've consciously decided to override it.

| Milestone | Weeks | Scope | Gate (exit criteria) |
|---|---|---|---|
| **M0 Discovery** | 1–3 | 15–20 interviews in one city, 50–100 consented voice samples with labels, 2-week concierge test with 3–5 garages, trial 4 competitors | Discovery criteria met (`01` §5.4). Pilot city/language chosen. ≥ 5 garages committed to pilot. |
| **M1 Foundation** | 4–5 | Monorepo, Docker Compose, CI (lint/type/test), FastAPI skeleton, Alembic, OTP auth, garage + staff, RLS + tenancy test suite, Expo app with login + onboarding, staging deployed | A new garage can sign up on a real Android phone against staging. Tenancy tests green. |
| **M2 Core loop** | 6–9 | Customers, vehicles (+ catalogue seed), job cards + status flow, items, parts + stock ledger, billing calc (pure + property tests), invoices + numbering, payments, PDF, share links, intake→invoice screens | Internal dogfood: 50 realistic jobs end-to-end. Median intake ≤ 45 s. Zero total mismatches. |
| **M3 Voice** | 8–12 (overlaps) | Eval harness on M0 recordings, STT × LLM comparison, voice worker pipeline, validator, review screen, cost tracking | PRD F6 met on the held-out eval set in English + pilot language. Cost per draft within budget (§3). |
| **M4 Pilot-ready** | 12–13 | Offline queue + sync status, dues, reminders, today dashboard, push, Sentry, backups + **tested restore**, privacy notice, Play Store internal testing track, onboarding polish, security checklist (`03` §7) | Security checklist done. Restore drill passed. 3-day soak with 2 friendly garages without data loss. |
| **M5 Pilot** | 14–21 | 5–10 garages. Visit weekly, measure the PRD §2 metrics, fix top issues weekly (OTA) | PRD G2 (habit) and G5 (≥ 3 willing to pay) met. |
| **M6 Monetise and scale prep** | 22+ | Pricing test, collect payment (UPI first, Razorpay subscriptions when > 20 paying), second language, referral via distributors, move to managed DB if needed | 20 paying garages. Monthly churn < 5%. |

**Phase mapping:** M0 = Phase 1–2 · M1 = Phase 3 · design (Phase 4) runs as low-fi wireframes in weeks 3–5, validated with garages, not as polished mockups first · M2 = Phase 5–6 · M3 = Phase 7 · Phase 8 testing runs **continuously**, with a hardening pass in M4 · Phase 9 is a minimal deploy in M1, hardened in M4 · M5–M6 = Phase 10.

**What gets cut first if behind schedule:** photos (C6), status board (C7), period reports (H2), stock-in (E3). **Never cut:** billing correctness tests, tenancy tests, backups.

## 2. Fixed infrastructure cost (monthly)

> All figures are **[ASSUMPTION] estimates**. Verify current prices in each provider's console before committing. Indian region (Mumbai) assumed for latency and data residency.

### Pilot (≤ 50 garages)
| Item | Choice | Est. ₹/month |
|---|---|---|
| App + DB server | 1 VM, 2 vCPU / 4 GB (AWS Lightsail or EC2 Mumbai), Docker Compose | 2,000–2,700 |
| Backups + object storage | S3 (Mumbai): DB dumps, WAL, audio, PDFs, photos (< 50 GB) | 100–300 |
| Domain + DNS | .in or .com domain | ~100 (amortised) |
| Error tracking | Sentry free tier | 0 |
| CI/CD | GitHub Actions free tier | 0 |
| Mobile builds | EAS free tier (limited builds/month) | 0 |
| Push | Firebase Cloud Messaging | 0 |
| **Total fixed** | | **≈ ₹2,300–3,100** |
| One-time | Google Play developer account (US$25) | ≈ ₹2,200 once |

### Growth (~200–500 garages)
| Item | Est. ₹/month |
|---|---|
| Managed Postgres (small instance, Multi-AZ optional) | 4,000–9,000 |
| 2 app/worker containers + load balancer | 4,000–7,000 |
| Storage, backups, bandwidth | 500–1,500 |
| Monitoring / logging (paid tier if needed) | 0–2,500 |
| EAS paid plan (if build volume requires) | 0–1,700 |
| **Total fixed** | **≈ ₹8,500–21,700** |

## 3. Variable cost per garage per month

**Usage assumption [ASSUMPTION]:** 12 jobs/day × 26 days ≈ **310 jobs/month**, ~60% via voice (≈ 190 drafts), ~40 s audio per draft, so ≈ **2 hours of audio/month**.

| Item | Unit price (source) | Typical garage | ₹/month |
|---|---|---|---|
| Speech-to-text (Sarvam) | ₹30/hour of audio, per-second billing ([Sarvam pricing](https://www.sarvam.ai/api-pricing); one Sarvam page lists ~₹0.41–0.49/min instead, so check the dashboard) | 2 h (range 1–4 h) | **60** (30–120) |
| LLM extraction, Claude Haiku 5.5 | US$0.10 / 1M input, US$0.50 / 1M output tokens (Anthropic list price, Nov 2026) | 190 calls × (~2,000 in + 500 out) ≈ US$0.00045 ≈ ₹0.04/call | **≈ 8** |
| *If Claude Sonnet 5.5 were used for every call* | US$2 / US$10 per 1M | ≈ ₹0.79/call | *≈ 150 (why Sonnet is escalation-only)* |
| OTP | ~₹0.15–0.50 per SMS/WhatsApp OTP **[ASSUMPTION]** | ~5 logins/month (30-day sessions) | ≈ 2 |
| Customer messages via WhatsApp **share intent** | Free (sent from the garage's own WhatsApp) | — | **0** |
| Object storage (PDFs, photos, 30-day audio) | ~₹2/GB-month **[ASSUMPTION]** | < 0.5 GB | ≈ 1 |
| Payment collection (UPI/Razorpay, once live) | ~0–2% **[ASSUMPTION]** | on ₹299 | 0–6 |
| **Variable total** | | | **≈ ₹70–140** |

### Why WhatsApp Business API is excluded from the MVP
Meta charges per delivered template message: India utility ≈ ₹0.11–0.15 and marketing ≈ ₹0.86 (third-party summaries, [Meta pricing docs](https://developers.facebook.com/docs/whatsapp/pricing)), plus BSP fees and 18% GST. Service reminders may be classed as **marketing**. At ~600 utility + ~100 reminder messages per garage, that is **≈ ₹200–300/month per garage**, which would consume almost all of a ₹299 subscription. Revisit only as a paid add-on.

### Development-time AI costs (separate from production)
- A Claude Pro/Max subscription **does not include API usage**. The production API is billed separately per token through the Anthropic Console. Set a monthly spend limit there.
- Eval runs: 100 samples × a few provider combinations × ~10 iterations ≈ a few hundred ₹ in STT and LLM costs. Budget **₹1,000–2,000/month** for development experiments. Sarvam lists ₹1,000 free credits on signup.
- Gemini: pricing not verified for this document. Benchmark it on the same eval before deciding, and track it in the same `ai_usage` table.

## 4. Unit economics (illustrative)

| Scenario | Garages | Revenue/mo (₹299, ex-GST) | Fixed infra | Variable (₹100 avg) | Gross margin |
|---|---|---|---|---|---|
| Pilot | 10 | 2,990 | ~2,700 | 1,000 | **negative** (expected) |
| Early | 100 | 29,900 | ~5,000 | 10,000 | ≈ ₹14,900 (50%) |
| Growth | 500 | 1,49,500 | ~15,000 | 50,000 | ≈ ₹84,500 (57%) |

**Takeaways:**
1. **Speech-to-text is the largest variable cost.** Protect margins with a per-garage fair-use cap (e.g. 3 h/month on the Basic plan), short recordings (hold-to-talk, 90 s cap), and possibly client-side silence trimming.
2. The LLM cost is tiny on a Haiku-class model. Spend effort on accuracy, not on LLM cost optimisation.
3. Infra is cheap. **The real cost is customer acquisition and support** (visits, phone calls, onboarding). Track CAC from the pilot. Field sales in this segment typically needs several visits per paying garage **[ASSUMPTION]**.
4. At ₹199/month, margins still work above ~150 garages. At ₹1,499 there is likely no demand in this segment. Test it, but don't plan on it.
5. GST: if Wrenchly is GST-registered, decide whether prices are quoted inclusive of GST (common for SMB tools) or exclusive. The ₹299 figure above is treated as **ex-GST**.

## 5. Top risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Garages don't form a daily habit | High | Fatal | Concierge test before build. Make the core loop faster than paper. Reminders = visible ROI. |
| Voice accuracy poor in noise/code-mixed speech | Medium–High | High | Eval set from real garages. Tap-first fallback is always complete without voice. Lexicon and alias tuning. |
| Low willingness to pay | High | Fatal | Pre-sell in discovery. Annual plans. Distributor bundling. |
| Cross-tenant data leak | Low | Fatal for trust | RLS + repository scoping + automated isolation tests. |
| Billing bug (wrong totals) | Low–Medium | High | Pure calc module, property-based tests, snapshots, nightly reconciliation. |
| SMS DLT/OTP delivery delays | Medium | Medium | Start DLT registration in M0, or use Firebase Phone Auth / WhatsApp OTP. |
| Founder spreads across too many features | High | High | This document's OUT list. Gates. |
