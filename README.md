# Wrenchly

**The smarter way to run your garage.**

Wrenchly is a mobile-first, voice-first garage management app for independent two-wheeler repair workshops in India. It handles job cards, estimates, bills, spare parts, dues and service reminders, in the mechanic's own language.

> **Project status:** Foundation and discovery (Phase 1–3). No production code yet, by design: the product requirements and technical foundation come first.

## Documentation

| # | Document | What's inside |
|---|---|---|
| 01 | [Discovery & competitors](docs/01-discovery-and-competitors.md) | Facts vs assumptions, competitor landscape, differentiation, field-interview plan and go/no-go criteria |
| 02 | [PRD](docs/02-prd.md) | Problem, goals, personas, user journeys, requirements with acceptance criteria, MVP in/out scope, pricing hypotheses |
| 03 | [Architecture](docs/03-architecture.md) | Decisions, architecture diagram, auth/RBAC/tenancy, offline strategy, AI voice pipeline, security checklist, environments |
| 04 | [Database schema](docs/04-database-schema.md) | ERD, PostgreSQL DDL reference, integrity rules |
| 05 | [API specification](docs/05-api-spec.md) | REST conventions, endpoints, voice draft contract, permission matrix |
| 06 | [Mobile app](docs/06-mobile-app.md) | Expo stack, folder structure, screen list, garage-floor UX rules |
| 07 | [Roadmap & costs](docs/07-roadmap-and-costs.md) | Milestones with gates, infra/API/AI costs in INR, unit economics, risks |

### Design (proposal v0.1)

| Document | What's inside |
|---|---|
| [design-system/MASTER.md](design-system/MASTER.md) | Visual direction ("Tag & Plate"), principles, tooling status; links to colours, type, spacing, components, motion, accessibility, `tokens.json` |
| [design/SCREENS.md](design/SCREENS.md) | Navigation model, per-screen specs and wireframes for the 10 priority workflows |
| [design/VOICE-FLOW.md](design/VOICE-FLOW.md) | Voice intake state machine, review screen rules, failure handling |
| [design/IMPLEMENTATION-PLAN.md](design/IMPLEMENTATION-PLAN.md) | Design-to-code plan mapped to milestones |
| [design/hifi/](design/hifi/) | Source of the high-fidelity frames (Design canvas `.dc.html` files): Home, New job, Recording, Voice review, Job detail, Bill, tokens sheet |

## Planned stack

- **Mobile:** React Native + Expo + TypeScript (Android first)
- **Backend:** Python + FastAPI + Pydantic, modular monolith
- **Database:** PostgreSQL + SQLAlchemy 2.0 + Alembic, with row-level security per garage
- **AI:** Speech-to-text (Sarvam / Google, chosen by evaluation) + LLM structured extraction (Claude Haiku / Gemini, chosen by evaluation). The LLM never computes money.
- **Infra:** Docker, a single VM in an Indian region for the pilot, GitHub Actions, Sentry, FCM

## Repository layout (planned)

```
backend/     FastAPI app, Alembic migrations, tests
mobile/      Expo app
docs/        Product and engineering foundation
research/    Discovery notes (anonymised; no customer PII)
```

## Conventions

- `main` is protected. Use feature branches and small commits.
- Never commit `.env` files, credentials, customer data or voice recordings.
- Money is stored as integer paise. Billing math lives only in the backend.
