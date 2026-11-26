# 03 — System Architecture

> **Status:** Draft v0.1 (2026-11-26). Principle: **a boring, modular monolith** until real load proves otherwise.

---

## 1. Key architectural decisions

| # | Decision | Rationale | Trade-off accepted |
|---|---|---|---|
| AD1 | **Modular monolith** (one FastAPI app, domain modules) | 1–2 developers, < 1,000 garages for a long time. Microservices would add ops cost with no benefit. | Must keep module boundaries disciplined so we can split later. |
| AD2 | **Shared database, `garage_id` on every tenant row**, enforced in a repository layer **and** by Postgres Row-Level Security | Cheapest multi-tenancy, with defence in depth against cross-tenant leaks (the worst possible bug for trust). | RLS adds some query-planning and testing complexity. |
| AD3 | **Money as integer paise** (`BIGINT`), tax rates as basis points | Floats corrupt money. Deterministic, testable totals. | Conversion at API/UI edges. |
| AD4 | **Stock as an append-only ledger**, cached quantity on `parts` | Auditable, explains every number, and makes offline sync and corrections safe. | Must keep the cache consistent (same transaction). |
| AD5 | **Invoices are immutable snapshots** | Legal and trust requirement. Later price edits must not alter issued bills. | Some duplication of line data. |
| AD6 | **Voice processing is asynchronous** (job queue), never inside the request thread | STT + LLM take 3–10 s and can fail or retry. | Client polls or uses push for draft completion. |
| AD7 | **AI is behind a provider interface** (`SpeechToText`, `Extractor`) | Switch between Sarvam / Google / Claude / Gemini based on eval results and cost. | One extra abstraction layer. Implement **one** provider per interface at first. |
| AD8 | **LLM only extracts; backend computes.** The LLM never produces totals, taxes or stock numbers. | Correctness and trust. Requirement from the master prompt. | None. This is non-negotiable. |
| AD9 | **Offline-tolerant, not offline-first** | Full CRDT/sync engines are expensive. Queue writes with idempotency keys and cache reads. | Rare conflicts resolved by last-write-wins + audit log. |
| AD10 | **Android-first Expo app; customers never install anything** | Customers interact via WhatsApp links to public read-only pages. | Public pages need careful token security. |
| AD11 | **Postgres-backed job queue** (e.g. `procrastinate`, or `SELECT … FOR UPDATE SKIP LOCKED`) instead of Redis/Celery at first | One less service to run and pay for. | Lower throughput ceiling, which is fine below ~100 jobs/s. |

## 2. Architecture diagram

```mermaid
flowchart LR
  subgraph Client["Android app (Expo / React Native / TS)"]
    UI[Screens] --> Q[TanStack Query cache<br/>persisted to device]
    UI --> OQ[Offline mutation queue<br/>+ idempotency keys]
    UI --> REC[Audio recorder]
  end

  subgraph Edge
    CDN[HTTPS / reverse proxy<br/>Caddy or ALB]
  end

  subgraph API["FastAPI modular monolith (Docker)"]
    AUTH[auth]
    GAR[garage & staff]
    CRM[customers & vehicles]
    JOB[job cards]
    BILL[billing & invoices]
    INV[inventory ledger]
    NOTIF[notifications & reminders]
    VOICE[voice drafts]
    DASH[dashboard]
    PUB[public share pages]
  end

  subgraph Workers["Worker process (same codebase)"]
    WV[voice pipeline]
    WP[PDF render]
    WR[daily reminder scan]
  end

  DB[(PostgreSQL<br/>RLS by garage_id)]
  OBJ[(Object storage<br/>S3-compatible:<br/>audio, photos, PDFs)]

  subgraph External
    OTP[OTP provider<br/>SMS / WhatsApp OTP]
    STT[Speech-to-text<br/>Sarvam / Google]
    LLM[LLM extractor<br/>Claude Haiku / Gemini]
    FCM[Firebase Cloud Messaging]
    WA[WhatsApp<br/>share intent from device]
  end

  Q <--> CDN
  OQ --> CDN
  REC -->|signed upload URL| OBJ
  CDN --> API
  API --> DB
  API --> OBJ
  API -->|enqueue| DB
  Workers -->|dequeue| DB
  WV --> STT
  WV --> LLM
  WV --> OBJ
  WP --> OBJ
  AUTH --> OTP
  NOTIF --> FCM
  UI -.->|opens| WA
  WA -.->|customer taps link| PUB
```

## 3. Backend structure

```
backend/
  app/
    main.py                # FastAPI app factory, middleware, routers
    core/                  # config (pydantic-settings), security, logging, errors, db session, tenancy
    modules/
      auth/                # router.py, service.py, schemas.py, models.py
      garages/
      customers/
      vehicles/
      jobs/
      billing/             # invoices, payments, numbering, tax calc (pure functions)
      inventory/
      notifications/
      voice/               # drafts, providers/, extraction schema, validators
      dashboard/
      public/              # token-based read-only pages
    workers/               # task definitions
  migrations/              # Alembic
  tests/                   # unit (pure calc), integration (DB), API, tenancy-isolation suite
  pyproject.toml
  Dockerfile
```

Each module owns `models.py` (SQLAlchemy 2.0), `schemas.py` (Pydantic v2), `service.py` (business logic, transaction boundaries) and `router.py` (HTTP only). **Routers never touch the ORM directly.**

Billing calculation is a **pure function module** (`billing/calc.py`): input lines, discounts and tax mode; output totals. It is 100% unit-tested, including property-based tests (Hypothesis) for rounding invariants.

## 4. Authentication and authorisation

- **Login:** phone number + OTP. The provider sends the OTP; our backend verifies it and issues tokens. Rate limits: 3 OTP requests per phone per 10 min and 10 per IP per hour. OTP attempts limited (A1).
  - Provider choice is open (see `07-roadmap-and-costs.md`). Indian SMS needs **DLT registration** for sender IDs and templates. Budget 1–2 weeks for that, or use a provider that handles it, or Firebase Phone Auth.
- **Tokens:** short-lived JWT access token (15 min; claims: `sub`, `garage_id`, `role`, `ver`) plus an opaque rotating refresh token (30 days, stored hashed, with reuse detection that revokes the whole token family).
- **RBAC:** permission strings (`job:write`, `invoice:void`, `report:read`, `price:edit`, …) mapped to roles in code. Owner can toggle a few mechanic permissions per garage (`garage_settings.mechanic_can_see_prices`).
- **Tenancy:** every request sets `SET LOCAL app.garage_id = :gid` inside its transaction. RLS policies filter on `current_setting('app.garage_id')`. The app DB role is **not** the table owner, so RLS can't be bypassed accidentally. A dedicated test suite tries to read and write across tenants on every endpoint.
- **Public share links:** 128-bit random tokens (stored hashed), scoped to one estimate/invoice, expiring and revocable, with no PII beyond what is on the document. Public pages are rate limited and carry `noindex`.

## 5. Offline strategy (MVP)

| Data | Strategy |
|---|---|
| Reads (customers, vehicles, open jobs, parts, last 30 days of invoices) | TanStack Query cache persisted to device storage, refreshed on reconnect, plus a delta endpoint (`?updated_since=`). |
| Creates (job, customer, vehicle, payment) | Client generates **UUIDv7** IDs and an `Idempotency-Key`. Mutations are queued and replayed in order. The server de-duplicates by key (24 h). |
| Updates | Include `version` (optimistic concurrency). On 409 conflict, the server wins and the UI shows "updated by X". |
| Invoice finalisation, numbering | **Online only** (gap-free numbering needs the server). The UI explains this clearly. |
| Voice | Audio is saved locally and uploaded when online. The draft appears when processed. |

## 6. AI voice pipeline

```mermaid
sequenceDiagram
  participant M as Mechanic (app)
  participant API as FastAPI
  participant S3 as Object storage
  participant W as Voice worker
  participant STT as STT provider
  participant LLM as LLM extractor
  M->>API: POST /voice/drafts (lang hint) → upload URL + draft_id
  M->>S3: PUT audio (Opus/AAC)
  M->>API: POST /voice/drafts/{id}/submit
  API->>W: enqueue(draft_id)
  W->>STT: transcribe(audio, language, garage lexicon hints)
  STT-->>W: transcript (+ word timings)
  W->>W: normalise (numbers in words → digits, reg-number patterns)
  W->>LLM: extract(transcript, JSON schema, garage parts list, catalogue)
  LLM-->>W: structured draft (fields + evidence spans)
  W->>W: VALIDATE: every value must be grounded in transcript;<br/>reg no regex; money values must literally appear;<br/>fuzzy-match parts to inventory
  W->>API: draft ready (status=ready, confidence per field)
  API-->>M: push / poll → review screen
  M->>API: POST /voice/drafts/{id}/confirm (edited payload)
  API->>API: create/update job card (normal service path, normal validation)
```

**Anti-hallucination controls (defence in depth):**
1. **Structured output with a strict JSON schema.** Every field is nullable, and every field has an `evidence` string that must be a substring (after normalisation) of the transcript.
2. **System prompt rules:** extract only, never infer prices, never invent a customer name or phone, and leave a field null when unsure.
3. **Deterministic post-validator** that nulls any value without matching evidence. Money and phone values are checked digit by digit against the transcript.
4. **Human confirmation is mandatory.** Drafts can't become job cards without an explicit confirm.
5. **Measurement:** store the draft and the confirmed result, and compute a field-level diff. That gives our live accuracy metric per language, per garage and per provider.

**Evaluation before shipping:** the Phase 1 recordings plus human labels form the eval set. Run every candidate STT × LLM combination on it, compare per-field precision/recall, cost and latency, and pick the cheapest combination that meets PRD F6. Re-run on every prompt or provider change (CI job, manual trigger, because it costs money).

**Provider starting point [DECISION, revisit after eval]:**
- **STT:** Sarvam (Indian-language focus, ₹30/hour list price) with Google Cloud Speech-to-Text as comparison.
- **Extraction LLM:** Claude Haiku 5.5 (`claude-haiku-5-5`) with structured outputs. This is cheap enough that LLM cost is negligible per job (see costs doc). Benchmark a Gemini Flash-class model on the same eval. Escalate to Sonnet 5.5 only for drafts the validator flags as low-confidence, and only if the eval shows it helps.
- **No TTS** in MVP.

## 7. Security checklist (MVP baseline)

- [ ] TLS only. HSTS. No HTTP endpoints.
- [ ] Secrets via environment and secret manager. `.env` git-ignored. Separate keys per environment.
- [ ] Pydantic validation on every input, with max lengths on all strings and max audio size and duration.
- [ ] RLS + tenancy test suite (AD2).
- [ ] Rate limiting on auth, public pages and voice upload (per garage daily cap, which is also a cost control).
- [ ] Signed, short-lived (5 min) object storage URLs. Buckets private.
- [ ] Audit log for money-affecting actions (price edits, discounts, voids, payments, stock adjustments).
- [ ] PII minimised in logs (mask phone numbers; never log transcripts in production logs).
- [ ] Dependency scanning (Dependabot / `pip-audit` / `npm audit`) in CI.
- [ ] Backups encrypted, restore drill monthly.
- [ ] AI provider data handling reviewed (retention and training-use settings) before sending customer audio.

## 8. Environments and deployment

| Env | Hosting (initial) | Notes |
|---|---|---|
| local | Docker Compose: api, worker, postgres, minio | `make dev` |
| staging | Same single VM as prod or a smaller one, separate DB | Pilot builds via EAS internal distribution |
| prod (pilot) | **One VM in an Indian region** (e.g. AWS Lightsail / EC2 Mumbai) running Docker Compose (Caddy + api + worker + Postgres), nightly `pg_dump` + WAL archiving to S3 | Cheapest reliable option for ≤ 50 garages |
| prod (growth) | Managed Postgres (RDS) + 2× app containers behind a load balancer | Move when > ~100 garages or when uptime needs justify it |

CI/CD: GitHub Actions running lint (ruff, mypy, eslint, tsc), tests, Docker image build, and deploy to staging on `main`, with a manual promote to prod. Mobile: EAS Build plus OTA updates for JS-only fixes.

Monitoring: Sentry (free tier) for API and app errors, uptime checks, structured JSON logs, and a daily cost report (AI usage per garage from the `ai_usage` table).
