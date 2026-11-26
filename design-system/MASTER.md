# Wrenchly Design System — MASTER

> **Status:** v0.1 **proposal** (2026-11-26). Not yet validated with garage users. Validate during M0/M1 with paper and clickable prototypes on a budget Android phone before treating it as final.
> This file is the **single source of truth** for visual and interaction rules. If another design file contradicts it, this file wins. Fix the other file.

## 1. Who we're designing for

A mechanic or owner standing at a bike, phone in one hand, often greasy, in a noisy open-front shed, sometimes in direct sunlight, with patchy mobile data. They're on a ₹10–15k Android phone. They're fluent in WhatsApp and PhonePe, not in "software".

Every design decision is judged by one question: **does this make the walk-in-to-estimate loop faster and more trustworthy?**

## 2. Visual direction: "Tag & Plate"

Wrenchly borrows its visual identity from two objects every garage already trusts:

1. **The manila job tag.** It's the paper tag tied to a bike's handlebar with string, carrying the job number and what's wrong. In Wrenchly, **every job card is a tag**: a manila-toned card with a punched-hole mark and a large condensed job number. It's the one memorable element, and we spend our visual boldness there.
2. **The number plate.** Vehicles are always shown as a **rendered Indian HSRP-style plate** (white with black type and a blue "IND" strip, or green with white type for EVs). A mechanic recognises a bike by its plate faster than by any name or ID. The plate is both identity and search key.

Everything else stays **quiet and disciplined**: cool concrete-grey backgrounds, white working surfaces, one strong action colour (Peacock teal), and plain typography. No gradients, no decorative illustrations, no glassmorphism, no card-kit shadows on everything.

**Why not the obvious options?** (frontend-design review)
- Generic SaaS blue + white cards: indistinguishable from every billing app, and it doesn't signal "garage".
- Black + neon "auto workshop" aesthetic: reads as aggressive or gaming, kills sunlight legibility and battery-friendly light mode, and owners want *trust*, not "racing".
- Warm cream + terracotta: currently a cliché of AI-generated design, and warm off-whites look dirty on cheap LCD panels.
- Peacock teal is distinctive among Indian SMB apps (which tend toward blue, purple or green-for-money), reads well in sunlight at the chosen darkness, and doesn't collide with semantic colours (success green, danger red, warning amber).

## 3. Design principles (in priority order)

1. **Thumb-first, one hand.** The primary action sits in a bottom action bar, ≥ 56 dp tall. Nothing critical sits in the top 25% of the screen.
2. **No keyboard on the happy path.** Use chips, steppers, the plate keypad and voice. The text keyboard is a fallback.
3. **Show the source of every number.** Money and AI-extracted values always say where they came from: *Heard*, *Parts list*, *You entered*, or *Not mentioned*. That is how we earn trust.
4. **Never lose work.** Every write shows its sync state. Offline is a normal state, not an error.
5. **Plain words, the user's language.** Sentence case, active verbs, no jargon ("Bill", not "Invoice document"; "Due", not "Receivable"). The PRD/API word "invoice" appears in the UI as **"Bill"**. The English UI copy uses Indian-English garage vocabulary.
6. **Motion only answers actions.** No idle animation except the recording indicator.
7. **Calm density.** Large type and generous tap targets, but no wasted chrome. One primary action per screen.

## 4. File map

| File | Contents |
|---|---|
| [COLORS.md](COLORS.md) | Palette, semantic tokens, status colours, light/dark, verified contrast |
| [TYPOGRAPHY.md](TYPOGRAPHY.md) | Typefaces (multi-script), scale, numerals, copy rules |
| [SPACING.md](SPACING.md) | 4-pt grid, layout, safe areas, tap targets, radii, elevation |
| [COMPONENTS.md](COMPONENTS.md) | Component inventory, anatomy, variants, states, iconography |
| [ANIMATIONS.md](ANIMATIONS.md) | Motion tokens, Reanimated/Gesture Handler specs, haptics |
| [ACCESSIBILITY.md](ACCESSIBILITY.md) | Standards, checklist, TalkBack, localisation |
| [tokens.json](tokens.json) | Machine-readable tokens (source for `mobile/src/theme`) |

Screen-level design lives in [`../design/`](../design/):
- `SCREENS.md` (inventory + per-screen specs + wireframes)
- `VOICE-FLOW.md`
- `IMPLEMENTATION-PLAN.md`

## 5. Non-negotiable rules (summary)

- Tokens only. No raw hex, font sizes or spacing values in component code. Colours come from `useTheme()` semantic tokens, and `src/theme/theme.test.ts` fails on any raw colour outside `src/theme`.
- **Appearance:** Light, Dark or System default (initial), chosen in More → Appearance. The change is immediate and persisted per phone. Every screen supports both palettes, and there are no theme-specific components. Physical plates keep their real colours in both themes.
- Body text ≥ 16 sp. Tap targets ≥ 48 dp. Primary buttons 56 dp (52 dp in the bottom action dock). Dock mic 60 dp; full-screen recorder 120 dp.
- All text contrast ≥ 4.5:1 and UI boundaries ≥ 3:1, in both themes.
- Animate only `transform` and `opacity`. Respect the OS "remove animations" setting.
- AI-extracted values are visually distinct until the user confirms them. Nothing AI-generated is saved without an explicit tap.
- Money is rendered only by `<Money>` (Indian grouping, ₹ prefix, tabular figures).
- Vehicles are rendered only by `<RegPlate>`.
- Every screen defines its loading, empty, error and offline states before it's built.

## 6. Design tooling status (verified 2026-11-26)

| Requested skill | Status | What we did instead |
|---|---|---|
| UI/UX Pro Max (nextlevelbuilder) | **Not installed.** Third-party. The npm CLI and Python `search.py` were not code-reviewed. | Applied its documented checklist items manually (SVG icons not emoji, reduced motion, contrast, text reflow). The design system here is hand-authored, not generated. |
| Anthropic frontend-design | Available in the official marketplace; **not installed as a plugin**. SKILL.md read locally. | Its direction and anti-cliché review was applied (§2). |
| Expo skills (`expo@claude-plugins-official`) | **Not installed.** Also wires an Expo MCP server that can trigger EAS builds. | Install at the start of M1 implementation: `claude plugin install expo@claude-plugins-official` |
| Vercel react-native-skills | **Not installed.** Markdown only. | Rules applied in COMPONENTS / ANIMATIONS / implementation plan |
| Vercel composition-patterns | **Not installed.** Markdown only. | Rules applied in COMPONENTS §1 |
| Vercel web-design-guidelines | **Not installed and not reviewed.** | Relevant only to public share pages. Review before building them. |

Install for the next session (after review): `npx skills add vercel-labs/agent-skills` (choose react-native-skills, composition-patterns).
