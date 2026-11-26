# Wrenchly

**The smarter way to run your garage.**

Wrenchly is a mobile-first, voice-first garage management app for independent two-wheeler repair workshops in India. It handles job cards, estimates, bills, spare parts, dues and service reminders.

> **Status:** MVP implementation in progress on branch `feat/mvp-implementation`. See [docs/IMPLEMENTATION-STATUS.md](docs/IMPLEMENTATION-STATUS.md) for what works, what was tested and what's left.

## Quick start (local development)

Prerequisites: Docker Desktop, Python 3.12+ (3.14 tested), Node 20+ (24 tested).

```bash
# 1. Database (Postgres 16 on 127.0.0.1:5433, plus a wrenchly_test DB for tests)
docker compose up -d db

# 2. Backend
cd backend
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # macOS/Linux: .venv/bin/python
cp .env.example .env            # then set WRENCHLY_JWT_SECRET
.venv/Scripts/python -m alembic upgrade head
.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
# API docs: http://localhost:8000/docs

# 3. Mobile (Expo, Android-first)
cd mobile
npm install
cp .env.example .env.local      # EXPO_PUBLIC_API_URL (10.0.2.2 for the Android emulator)
npx expo start                  # then press "a" for Android
```

```bash
# 4. Marketing website (independent Next.js app)
cd website
npm install
npm run dev                     # http://localhost:3000 (see website/README.md for env vars)
```

**Tests**

```bash
cd backend && .venv/Scripts/python -m pytest -q          # 30 tests against real Postgres
cd backend && .venv/Scripts/python scripts/smoke_e2e.py   # live API end-to-end (server must be running)
cd mobile  && npm run typecheck && npx expo lint && npm test
cd website && npm run typecheck && npm run lint && npm test && npm run build
```

## Repository layout

```
backend/          FastAPI modular monolith, SQLAlchemy 2, Alembic, pytest
  app/core        config, db session, security, RBAC + tenancy deps, errors
  app/modules     auth, garages, crm (customers/vehicles), jobs, billing, inventory,
                  dashboard (+reminders), share (links/messages), voice (AI boundary)
  migrations/     Alembic (initial schema + two-wheeler catalogue seed)
  tests/          unit + API tests (lifecycle, isolation, permissions, voice)
mobile/           Expo SDK 58 / React Native / TypeScript / Expo Router
  src/app         screens (routes)
  src/components  ui/ primitives + domain (RegPlate, JobTag, PlateKeypad, ShareComposer)
  src/theme       design tokens (Tag & Plate) and theme provider
  src/lib         API client, session, formatting/validation helpers
website/          marketing site: Next.js 16 / React 19 / Tailwind 4 / Motion (independent of mobile and backend)
  src/app         page, metadata, sitemap, robots, OG image, /api/early-access (configurable lead webhook)
  src/components  hero, sections, product screen renderings, showcase, workflow, navigation
docs/             product and engineering foundation, implementation status
design-system/    visual system (tokens, components, motion, accessibility)
design/           screen specs, voice flow, hi-fi frames
```

## Documentation

| # | Document | What's inside |
|---|---|---|
| 01 | [Discovery & competitors](docs/01-discovery-and-competitors.md) | Facts vs assumptions, competitor landscape, field-interview plan |
| 02 | [PRD](docs/02-prd.md) | Personas, journeys, requirements, MVP scope |
| 03 | [Architecture](docs/03-architecture.md) | Decisions, diagrams, auth/tenancy, offline, AI pipeline, security |
| 04 | [Database schema](docs/04-database-schema.md) | ERD, DDL reference, integrity rules |
| 05 | [API specification](docs/05-api-spec.md) | Conventions, endpoints, permission matrix |
| 06 | [Mobile app](docs/06-mobile-app.md) | Stack, structure, screen list |
| 07 | [Roadmap & costs](docs/07-roadmap-and-costs.md) | Milestones, INR costs, risks |
| — | [Implementation status](docs/IMPLEMENTATION-STATUS.md) | What's built, verified, pending |

Design: [design-system/MASTER.md](design-system/MASTER.md), [design/SCREENS.md](design/SCREENS.md), [design/VOICE-FLOW.md](design/VOICE-FLOW.md), [design/IMPLEMENTATION-PLAN.md](design/IMPLEMENTATION-PLAN.md).

## Conventions

- `main` is protected; work on feature branches with small commits.
- Never commit `.env` files, credentials, customer data or voice recordings.
- Money is integer paise; billing math lives only in the backend (`app/modules/billing/calc.py`).
- AI never saves anything by itself: voice drafts become jobs only after the user confirms.
