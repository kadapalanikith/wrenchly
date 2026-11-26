# Accessibility and Inclusive Use

**Target:** WCAG 2.2 AA equivalents for native mobile, plus garage-floor realities (gloves, grease, glare, noise, low literacy, shared phones).

## 1. Standards

| Area | Requirement |
|---|---|
| Contrast | Text ≥ 4.5:1 (≥ 3:1 for ≥ 24 sp bold), UI boundaries and icons ≥ 3:1, in both themes. Verified values are in COLORS.md. |
| Targets | ≥ 48 dp with ≥ 8 dp spacing. Primary 56 dp. Mic 88 dp. |
| Text scaling | Usable at 1.3× everywhere and 2.0× on job, bill and voice review. No clipped text, and wrapping is preferred to truncation. |
| Screen reader (TalkBack) | Every interactive element has a role and a label. Labels are in the UI language. Grouped rows read as one item ("Job 42, AP 39 AB 1234, Classic 350, Working, assigned to Suresh"). |
| Focus | Logical order (top to bottom, then action bar). Visible focus ring for D-pad and keyboard. Focus moves to the first error on failed validation, and to the sheet title when a sheet opens. |
| Motion | Reduce motion honoured (ANIMATIONS §1.5). Nothing flashes more than 3 times per second. |
| Colour independence | Every status has an icon and a word. Provenance badges have text. |
| Time limits | None, except recording (90 s), which is announced and gives a warning at 80 s. |
| Live regions | Toasts, processing steps and sync changes are announced (`accessibilityLiveRegion="polite"`). Errors are announced assertively. |

## 2. Garage-floor requirements

- **Voice is never the only path.** Every voice-captured field can be entered by tap. A mechanic who can't or won't speak loses nothing.
- **Tap-to-start / tap-to-stop recording** (not hold-to-talk) for motor accessibility and greasy hands. See VOICE-FLOW §1 for the rationale.
- **Low literacy:** icons accompany key actions. Numbers are large. Avoid paragraphs; one instruction per line.
- **Glare:** light theme default, no low-contrast greys for important text, no thin font weights (< 400).
- **Noise:** never rely on sound. Every audio cue has a visual and haptic equivalent.
- **Shared phones:** the role and name are visible in More → Profile. Switching users is an explicit logout.
- **Data cost:** images compressed client-side. No autoplay media. Fonts bundled, not downloaded at runtime.

## 3. Localisation

- All strings in `i18n/<lang>.json`. No string concatenation; use ICU-style placeholders (`"Bill {number} created"`).
- Pseudo-localisation build (+40% length) runs in CI screenshot tests to catch overflow.
- Script-aware typography (TYPOGRAPHY §1–2). Test Telugu/Tamil with real copy written by native speakers. **Machine translations must be reviewed by a fluent garage-context speaker before pilot.**
- UI language and voice language are separate settings.
- Number formats stay Indian-English numerals (`₹1,23,456`) in all languages. **[ASSUMPTION]** Garages read Western digits on bills. Verify in discovery.

## 4. Pre-merge accessibility checklist (per screen)

- [ ] All interactive elements ≥ 48 dp and labelled
- [ ] TalkBack pass: can complete the screen's primary task eyes-free
- [ ] 2.0× font scale screenshot reviewed (no clipping on job/bill/review)
- [ ] Dark theme screenshot reviewed
- [ ] Reduce-motion path verified
- [ ] Loading, empty, error and offline states implemented and announced
- [ ] No colour-only meaning
- [ ] Strings externalised. Pseudo-loc screenshot shows no overflow.
- [ ] Tested on the reference budget device, outdoors, at least once per milestone
