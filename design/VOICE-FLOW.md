# Voice Job Intake — Interaction Design

> **Status:** v0.1 proposal. Implements PRD F1–F6 and the pipeline in `docs/03-architecture.md` §6. The server contract is `POST /voice/drafts` → upload → `submit` → poll/push → `confirm` (`docs/05-api-spec.md`).

## 1. Key UX decisions

| # | Decision | Rationale |
|---|---|---|
| V1 | **Tap to start, tap to stop** (with auto-stop at 90 s) instead of hold-to-talk | Holding a button for 30–60 s with greasy hands is tiring and error-prone, and it's inaccessible for TalkBack users. This **changes the wording of PRD F1 ("hold-to-talk")**, not its intent. Validate with mechanics in M0 paper tests; if they prefer walkie-talkie style, support both (press-and-hold also records, release stops). |
| V2 | **Recording is saved locally first, always** | No speech is ever lost to bad network. Upload is a separate, retryable step. |
| V3 | **The user can leave while processing** | Processing can take 3–10 s. A "Draft ready" toast or push brings them back. Drafts waiting for review show as a badge on Home ("1 voice job to check"). |
| V4 | **Review is mandatory, and save is an explicit tap** | PRD F3/F4: drafts never become jobs automatically. |
| V5 | **Missing information is shown as missing, never guessed** | Fields not in the transcript are empty with "Not mentioned". Money is never inferred. Prices may come only from (a) spoken words or (b) the garage's own parts list, and the source is labelled. |
| V6 | **Totals are server-computed** | The review shows the estimate from the server's preview of the draft. Unpriced lines are excluded and flagged. |
| V7 | **Transcript is available but not in the way** | Collapsed by default. Each field's evidence quote is one tap away. Mechanics trust what they can check. |
| V8 | **Voice is optional everywhere** | Every field on the review screen is a normal editable field. A failure always offers "Type it instead". |

## 2. State machine

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> PermissionNeeded: mic not granted
  PermissionNeeded --> Ready: granted
  PermissionNeeded --> Blocked: denied permanently → "Open settings"
  Ready --> Recording: tap mic
  Recording --> TooShort: stop < 2 s
  TooShort --> Ready
  Recording --> Cancelled: tap Cancel (confirm if > 10 s)
  Cancelled --> Ready
  Recording --> SavedLocal: tap Stop / auto-stop at 90 s
  SavedLocal --> Uploading: online
  SavedLocal --> QueuedOffline: offline
  QueuedOffline --> Uploading: network back
  Uploading --> UploadFailed: error (auto-retry ×3, backoff)
  UploadFailed --> Uploading: Retry
  Uploading --> Processing: submit OK (202)
  Processing --> Transcribed: server status = processing (transcript ready)
  Transcribed --> DraftReady: extraction done + validated
  Processing --> ProcessingFailed: STT/LLM error or timeout (> 45 s)
  Transcribed --> NoSpeech: empty/unintelligible transcript
  ProcessingFailed --> Processing: Try again (same audio, no re-record)
  ProcessingFailed --> ManualEntry: Type it instead
  NoSpeech --> Ready: Record again
  DraftReady --> Reviewing
  Reviewing --> Reviewing: edit / add missing / remove line
  Reviewing --> Saving: tap Save job card (required fields OK)
  Reviewing --> Discarded: tap Discard (confirm)
  Saving --> Saved: 201
  Saving --> SaveQueued: offline (confirm payload queued with idempotency key)
  Saving --> SaveFailed: 4xx validation → highlight fields
  SaveFailed --> Reviewing
  Saved --> [*]: go to Job detail
```

## 3. Screen states

### 3.1 Ready (entry from Home, Jobs, Job detail or New job)
- Tapping the mic on Home or Jobs opens **S10 Recorder** as a full-screen modal.
- Tapping the mic on **Job detail** records "more work for this job". The draft carries `job_card_id`, and the review shows only work-item fields.
- The recorder opens with a one-line hint in the voice language:
  *"Say the bike number, model and the work done. Example: 'AP 39 AB 1234, Classic 350, engine oil change, brake shoe, labour 500.'"*
- The language pill (e.g. "తెలుగు + English") is tappable to switch the voice language for this recording.

### 3.2 Recording
```
┌──────────────────────────────┐
│ ✕ Cancel        తెలుగు+Eng ▾ │
│                              │
│            0:23              │  timer (title size), turns amber at 80 s
│                              │
│        ▁ ▃ ▆ ▃ ▁             │  live level bars (proves the mic hears you)
│                              │
│          ( ■ )               │  120 dp Stop button, pulsing ring
│        Tap to finish         │
│                              │
│  Speak close to the phone    │  shown if levels stay very low for 3 s
└──────────────────────────────┘
```
- Haptic on start. The screen stays awake (`expo-keep-awake`) while recording.
- **Too quiet for 3 s:** hint "We can't hear you. Hold the phone closer." **Too loud or clipping:** "Too noisy. Move away from the engine." (from metering).
- Audio: mono AAC, 16 kHz, ~32 kbps (≈ 240 KB/min).
- **Incoming call or app backgrounded:** recording stops and is saved (not discarded), and the user is told when they return.

### 3.3 Processing
```
┌──────────────────────────────┐
│           0:41 recorded      │
│  ✓ Saved on phone            │
│  ✓ Uploaded                  │
│  ● Listening…                │  (server: transcribing)
│  ○ Filling job card          │  (server: extracting)
│                              │
│  You can keep working.       │
│  We'll tell you when it's    │
│  ready to check.             │
│ [ Back to jobs ]             │
└──────────────────────────────┘
```
- Real steps only, mapped to server status. No fake percentage.
- **Offline:** "Saved on phone. Will upload when internet is back." The draft appears in S24 Sync status.

### 3.4 Transcription completed
Once the transcript arrives (before extraction finishes), it's shown progressively in the TranscriptCard on the processing screen, so the mechanic can sanity-check what was heard. Optional: a server status sub-step `transcribed` can be exposed via `GET /voice/drafts/{id}` (the `transcript` field is already in the contract).

### 3.5 Draft ready → Review (S11)
Field groups in fixed order: **Bike · Customer · Complaint · Work done · Charges**. Each value is a `ReviewField` with a provenance badge:

| Provenance | Shown as | Example |
|---|---|---|
| Heard | `🎙 Heard` badge; tap shows the quote | Reg no from "AP 39 AB 1234" |
| Matched | "✓ Matches a bike you've serviced" / "📦 Parts list ₹420" | Known vehicle, inventory price |
| Not mentioned | amber dashed box, "Not mentioned — add" | Customer mobile |
| Low confidence | amber solid box, "Check this" + quote | "AP 39 AB 1234" vs "AP 39 AV 1234" |
| You edited | no badge | Any corrected value |

**Required to save** (new job): reg no, model (or free text), customer mobile (only if the vehicle is unknown), and at least one complaint or work item. Missing required fields are listed above the Save button: *"Add 1 thing before saving: customer mobile."* Save stays enabled but tapping it scrolls to the first missing field. A disabled button with no explanation is worse.

**Unpriced work lines are allowed.** They show "₹ — add price", are excluded from the estimate total, and the total is labelled "Total of priced items".

**Footer, always visible:** "Nothing is saved until you tap Save job card." Discard needs confirmation ("Discard this voice job? The recording will be deleted.").

### 3.6 Edits and corrections
- Tap any field to edit it inline (plate opens PlateKeypad, model opens catalogue search, part opens parts search, price opens MoneyInput).
- Swipe a line left (or ⋮) → Remove. Undo toast for 5 s.
- "+ Add work" adds a line manually.
- **Re-record:** "Say more" appends a second recording to the same draft. The server re-extracts and **merges** without overwriting user edits (user-edited fields are locked). *This needs a small API addition (`POST /voice/drafts/{id}/append`), flagged as an open item. MVP fallback: a new recording on the resulting job via Job detail.*

### 3.7 Confirmation and success
- **Save job card** → `POST /voice/drafts/{id}/confirm` (idempotency key) → Job detail with a success toast "Job #42 saved", a haptic, and the tag highlight.
- If the vehicle matched an **open job** for the same plate: before saving, a sheet asks "AP 39 AB 1234 already has open job #39. Add this work to #39 / Create new job". This prevents duplicate jobs.
- **Offline save:** "Saved on phone. Job will sync automatically." The job appears with the "New" label.

### 3.8 Failures

| Failure | Message (voice of the UI) | Actions |
|---|---|---|
| Mic permission denied | "Wrenchly needs the microphone to take voice jobs." | Allow / Open settings / Type instead |
| Too short (< 2 s) | "That was too short. Tap and speak for a few seconds." | Record again |
| Upload failed after retries | "Couldn't upload. Your recording is safe on this phone." | Retry · auto-retries when online |
| Processing failed / timeout | "We couldn't read this recording." | Try again (same audio) · Type it instead (opens New job prefilled with nothing) |
| No speech detected | "We didn't hear any words. Check that nothing is covering the mic." | Record again |
| Daily voice cap reached (`429 voice.daily_cap`) | "Today's voice limit is used. Type the job, or ask the owner about the plan." | Type instead |
| Save validation error | Field-level errors on the review screen | Fix and save |

## 4. Measuring quality (design hooks)
- Every confirmed draft stores `extraction` vs `confirmed_payload` (schema has both). The UI tracks which fields were edited, which feeds the accuracy dashboard per language.
- Optional thumbs up/down after saving ("Did we hear it right?"): one tap, never blocking. Run it in the pilot only.

## 5. Open items
1. `append` endpoint for "Say more" (§3.6). Small API addition, needs approval.
2. Exposing the `transcribed` sub-status for progressive transcript display (§3.4). The existing field supports it; the worker needs to write the transcript before extraction.
3. Pending field test: tap-toggle vs hold-to-talk preference (V1).
