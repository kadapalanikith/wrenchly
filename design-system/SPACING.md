# Spacing, Layout, Shape and Elevation

## 1. Spacing scale (4-pt grid, dp)

| Token | dp | Typical use |
|---|---|---|
| `space.0` | 0 | — |
| `space.1` | 4 | Icon-to-text gap inside chips |
| `space.2` | 8 | Between related items (label to input) |
| `space.3` | 12 | Inside dense rows |
| `space.4` | 16 | **Screen gutter**, card padding, list row padding |
| `space.5` | 24 | Between sections |
| `space.6` | 32 | Major breaks, above bottom action bar content |
| `space.7` | 48 | Empty-state vertical padding |

## 2. Touch targets

| Element | Min size |
|---|---|
| Any tappable element | **48 × 48 dp** (hit slop allowed for small visuals) |
| Primary / secondary buttons | **56 dp** tall, full width in action bar |
| Chips | 44 dp tall visual + hitSlop to 48 dp |
| List rows | 64 dp min (72 dp with plate) |
| Mic button | **60 dp** circle in the bottom action dock (whole control incl. label is the tap target); 120 dp on full-screen recorder |
| Dock New job button | 52 dp tall, full remaining width |
| Spacing between adjacent targets | ≥ 8 dp |

## 3. Screen layout

```
┌──────────────────────────────┐  status bar (edge-to-edge, safe area)
│ ←  Title              ⟳ sync │  header 56 dp (back + title + sync indicator)
├──────────────────────────────┤
│                              │
│  content (scroll)            │  16 dp side gutters
│                              │
│                              │
├──────────────────────────────┤
│ [ Secondary ] [  PRIMARY   ] │  bottom action bar 56 dp + 16 dp padding + nav inset
└──────────────────────────────┘  gesture/nav bar inset
       Home  Jobs  Bills  More     bottom tabs (only on top-level screens)
```

- **Bottom action dock** (Home, Jobs, My jobs): a fixed `bgSurface` strip with a top divider, an in-flow sibling below the scroll view (never an overlay), above the tab bar. It adds no bottom inset; the tab bar owns the system-navigation inset.
- **Bottom action bar** holds the screen's one primary action (right or full width) and at most one secondary. It's always above the system navigation inset.
- Bottom tabs appear only on the 4 root screens. Detail screens hide tabs and show the action bar.
- Content is **left-aligned**. Centre alignment only for empty states and the recorder.
- Max content width 560 dp (tablets and future iOS iPad), centred.
- Android edge-to-edge is on (Expo default on recent SDKs). Use `react-native-safe-area-context` insets; for scroll views use `contentInsetAdjustmentBehavior` / padding per Vercel `ui-safe-area-scroll`.

## 4. Shape (radii)

Radii encode hierarchy; we don't put the same radius on everything.

| Token | dp | Use |
|---|---|---|
| `radius.sm` | 6 | Chips, inputs, status chips |
| `radius.md` | 10 | Buttons, list cards |
| `radius.lg` | 16 | Bottom sheets (top corners), dialogs |
| `radius.full` | 999 | Mic button, avatar, count badges |
| `radius.plate` | 4 | RegPlate (real plates have small radii) |
| Job tag | 8, plus a 45° clipped top-right corner and punched hole | Signature shape (see COMPONENTS) |

## 5. Elevation

Flat by default. Separation comes from surface colour (white on concrete), not shadows.

| Level | Use | Android elevation |
|---|---|---|
| 0 | Lists, cards on concrete | 0 (1 dp `border.subtle` if needed) |
| 1 | Bottom action bar | 4 (on scroll only) |
| 2 | Bottom sheet, toast | 8 |
| 3 | Dialog, mic while recording | 12 |

## 6. Lists and density

- List rows: plate or avatar on the left, two lines of text, trailing amount or status chip. No chevrons unless the row isn't obviously tappable.
- Use FlashList for any list that can exceed ~30 items (jobs, customers, parts, bills), per Vercel `list-performance-virtualize`.
- Group lists by day with sticky headers ("Today", "Yesterday").
