# Typography

## 1. Typefaces

| Role | Family | Why |
|---|---|---|
| UI text (all scripts) | **Hind** (Latin + Devanagari), **Hind Guntur** (Telugu), **Hind Madurai** (Tamil) | One design family across Latin, Hindi, Telugu and Tamil, by Indian Type Foundry. Mixed-script lines ("Brake shoe మార్చాం") look consistent. Open licence (OFL) via Google Fonts. Clear on low-DPI screens. |
| Plates, job numbers, money totals | **Barlow Semi Condensed** (SemiBold 600 / Bold 700) | Condensed, plate-like and engineered. Fits `AP 39 AB 1234` at large sizes on narrow phones. Distinct from Hind, so numbers read as "data". |

**Verify in M1 (assumption):** tabular-figure (`tnum`) support in Barlow on Android via `fontVariant: ['tabular-nums']`. If unsupported, use a monospaced fallback for totals columns only.

Only the weights we use are loaded: Hind 400/500/600, the script variant matching the garage's UI language at 400/600, and Barlow Semi Condensed 600/700. They're loaded with the `expo-font` config plugin (fonts embedded at build time, no runtime flash) per Vercel `fonts-config-plugin`. Other script fonts are bundled but only applied when that language is selected.

## 2. Type scale (sp, Android)

| Token | Size / line height | Weight | Family | Use |
|---|---|---|---|---|
| `display` | 34 / 40 | 700 | Barlow SC | Job number on tag, today's revenue |
| `plate.lg` | 28 / 32 | 700 | Barlow SC, +0.5 tracking | Plate on job detail |
| `plate.md` | 20 / 24 | 700 | Barlow SC | Plate in lists |
| `title` | 22 / 30 | 600 | Hind | Screen titles |
| `heading` | 18 / 26 | 600 | Hind | Section headings |
| `body.lg` | 18 / 28 | 400 | Hind | Primary list text, review fields |
| `body` | 16 / 24 | 400 | Hind | Default body (**minimum for content**) |
| `label` | 16 / 20 | 600 | Hind | Buttons, chip labels |
| `meta` | 14 / 20 | 400 | Hind | Timestamps, hints, secondary meta (never sole carrier of key info) |
| `money.lg` | 28 / 32 | 700 | Barlow SC, tabular | Bill total |
| `money` | 18 / 24 | 600 | Barlow SC, tabular | Line amounts |

Indic scripts need more vertical room for vowel signs. For `te`, `ta` and `hi`, line heights are multiplied by **1.15** (theme-level, not per component).

## 3. Rules

- **Sentence case everywhere.** No ALL-CAPS labels or eyebrows. Plates are the only uppercase text, because plates are uppercase.
- No italics for emphasis (Indic scripts have no true italic). Use weight 600.
- Don't accent single words in a different colour.
- Respect OS font scaling. Layouts must work at **1.3×**, and essential screens (job, bill, voice review) must work at **2.0×** with wrapping, not truncation. Set `maxFontSizeMultiplier` to 2.0 only on plates and job numbers (fixed-shape objects), never on body text.
- Truncate with an ellipsis only for names in dense lists, and show the full text on the detail screen.
- Numbers: Indian grouping (`₹1,23,456`), via one cached formatter (`Intl.NumberFormat('en-IN')`, hoisted at module scope per Vercel `js-hoist-intl`). Show paise only when non-zero (`₹499.50`).
- Dates: "Today 4:30 pm", "Yesterday", "12 Nov". Never ISO strings in the UI.

## 4. Copy voice

Plain, direct, respectful. Short sentences. Use the garage's words.

| Instead of | Write |
|---|---|
| Invoice generated successfully | Bill #42 created |
| Submit | Save job card |
| Error: Network request failed | No internet. Your job is saved on this phone and will upload automatically. |
| Customer entity not found | No customer with this number. Add them? |
| Extracted entities | What we heard |
| Receivables | Money due |
| Inventory SKU | Part |

Buttons name the action, and the confirmation repeats the same verb: **Send bill** → toast "Bill sent".
