# Design system

The design follows one idea: **the films are the interface.** Everything else is quiet, exact and out of the way, in the spirit of Apple's TV app. The tokens are in `design/tokens.json` and `design/tokens.css` (generated). The ministry's logo files are in `design/logos`. The full brand book with live components is shared separately as a link.

## Principles

1. Remove first. If nothing breaks without it, it goes.
2. One idea per screen: one subject, one main action.
3. Deference: film images lead; controls are thin, translucent and few.
4. Reverence through restraint: calm pacing, generous space, no hype.
5. Exact facts only.

## Type: sans only

| Use | Font |
| --- | --- |
| Titles and headlines | SF Pro Display (Apple platforms) / Inter elsewhere, weight 600 |
| Everything else | SF Pro Text / Inter |
| Indian scripts | Noto Sans for each script |
| Hebrew words | Noto Sans Hebrew |

No serif anywhere in the product. The only serif is the lettering inside the ministry logo, which is artwork. Smallest text is 14 px.

## Colour (night theme, default)

| Token | Value | Use |
| --- | --- | --- |
| `bg` | `#0b0a09` | Background |
| `surface` / `surface-raised` | `#161412` / `#1f1c19` | Sheets, menus, secondary buttons |
| `ink` / `ink-muted` | `#f5f1ea` / `#a39c91` | Text |
| `lamp` | `#d9b36c` | The one accent: progress, small labels. Never large fills |
| `selected` | `#f5f1ea` | Primary button and the selected tab (text `on-light` `#14110e`) |
| `hairline` | 12% ink | The only border |

All text meets 4.5:1 contrast. A day theme exists for print and light pages (`data-theme="day"`).

## Shape, space and motion

- Corners: 6, 10, 14 (buttons), 18 (cards), 28 (panels), pill (tab bar, chips).
- 8-point spacing grid; 80 px side margins at 1920 px (also the TV safe area).
- One spring curve: `cubic-bezier(0.32, 0.72, 0, 1)`. Press 160 ms (scale 0.97); focus 320 ms (scale 1.06 plus lift); panels 600 ms in, 160 ms out. Only `transform` and `opacity` animate. Reduced motion turns movement into short fades.

## Logo

Use the ministry's logo exactly as supplied: colour on light, white on dark, symbol for small places, app icon as the white symbol on olive `#506133`. Never redraw, retype or recolour it. Vector originals are still to be requested from the ministry's designers.
