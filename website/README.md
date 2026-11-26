# Wrenchly website

Marketing site for Wrenchly ("The smarter way to run your garage."). It's an independent Next.js app: it doesn't import from, or depend on, `mobile/` or `backend/`.

**Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, Motion (`motion/react`) and Lucide icons. Fonts (Barlow Condensed, Barlow Semi Condensed, Hind) are self-hosted at build time through `next/font`.

## Run it

```bash
cd website
npm install
cp .env.example .env.local    # optional for development
npm run dev                   # http://localhost:3000
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (all pages are prerendered except `/api/early-access`) |
| `npm run start` | Serve the production build (`-- -p 3100` to change the port) |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests for form validation and theme logic (Node's built-in runner) |

## Environment variables

See `.env.example`.

| Variable | Where it's used | Required |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Canonical URL, sitemap, robots, Open Graph | Yes in production |
| `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_WHATSAPP` | Footer contact links; hidden when empty | No |
| `EARLY_ACCESS_WEBHOOK_URL` | Where early-access leads are delivered | Yes, to accept sign-ups in production |
| `EARLY_ACCESS_WEBHOOK_TOKEN` | Optional bearer token for that webhook | No |

`NEXT_PUBLIC_*` values are baked in at build time, so rebuild after changing them.

## Early access form

`src/app/api/early-access/route.ts` is the integration boundary.

1. The browser validates the fields (`src/lib/early-access.ts`), and the server validates them again with the same code.
2. **With `EARLY_ACCESS_WEBHOOK_URL`:** the route POSTs JSON `{ name, garage, phone (E.164), city, bays, source, submittedAt }` to the webhook, with an 8 s timeout. The visitor only sees "Thank you" when the webhook answers 2xx. Any webhook that accepts JSON works: a Google Apps Script bound to a Sheet, Zapier, Make, a CRM, or your own service.
3. **Without it:**
   - In development, the route answers with a labelled mock, and the success screen says nothing was stored.
   - In production, it answers **503**, and the visitor sees "Early access sign-ups aren't open on this site yet". No lead is ever reported as saved when it wasn't.
4. Basic abuse protection: a hidden honeypot field and a best-effort per-IP limit (5 per 10 minutes per server instance). Use your host's firewall or rate limiting for anything stronger. Leads' personal details are never logged.

The garage-management backend in `backend/` is intentionally not involved.

## Product screens and assets

- **There are no screenshot files.** The phone screens in `src/components/product/screens.tsx` are faithful re-implementations of the real app screens (`mobile/src/app`): same labels, layout, tokens and flows, with example data. They stay sharp at any size, follow the site's light or dark theme, and weigh no image bytes.
- **When the app changes,** update those components to match. If real device screenshots are captured later, add them under `public/screenshots/`, render them with `next/image` (explicit `width` and `height`), and keep the alt text descriptive.
- **Generated assets:** the Open Graph image is built from `src/app/opengraph-image.tsx`, and the favicon is `src/app/icon.svg`.

## Design and behaviour notes

- **Theme.** Light, Dark and System are stored in `localStorage` (`wrenchly-theme`). An inline script in `<head>` applies the choice before first paint, so there's no flash. "System" leaves the CSS `prefers-color-scheme` query in charge. The tokens in `src/app/globals.css` come from `design-system/tokens.json`.
- **Motion.**
  - The hero entrance is pure CSS, so there's no JavaScript on the critical path.
  - Section reveals, the showcase and the workflow use Motion and animate only transform and opacity.
  - `MotionConfig reducedMotion="user"` and a `prefers-reduced-motion` CSS block turn motion off for users who ask.
  - The hero status tag plays once (about 5 s) and stops.
- **Accessibility.**
  - There's a skip link, semantic landmarks and a heading order.
  - The showcase is a tablist with arrow, Home and End keys. The FAQ uses native `<details>`.
  - The mobile menu supports Escape and moves focus.
  - Focus rings are visible, form errors are labelled and announced, and the first invalid field is focused.
- **Accuracy.**
  - Only shipped features are described.
  - Voice intake is labelled "In development", because live speech-to-text isn't connected.
  - Availability is "early testing", not on the Play Store yet.
  - There are no testimonials, ratings, statistics or prices.

## Deploying

This is a standard Next.js app, so it runs on any Node host or on Vercel.

1. Set the environment variables above, especially `NEXT_PUBLIC_SITE_URL` and `EARLY_ACCESS_WEBHOOK_URL`.
2. Run `npm ci && npm run build && npm run start` behind HTTPS, or import the `website/` directory as the project root on Vercel.
3. After deploy, submit a test lead and confirm it arrives at your webhook.
