# 0007. Widen the reading column and trim the margins

- Status: Accepted, backfilled
- Decided: 2026-12-24
- Recorded: 2026-12-24

## Context

The original spec set the column at 26, 31 or 37 times the type size. At the default 19 pt, Medium was 589 pt, which the spec put at about 60 to 70 characters a line. In use, the page had too much empty space and showed too little text.

## Decision

| Setting | Before | Now |
| --- | --- | --- |
| Narrow, Medium, Wide column, × type size | 26, 31, 37 | 32, 40, 50 |
| Side allowance, wide or narrow reader | 108 or 44 pt | 96 or 40 pt |
| Vertical page padding, normal, compact or short window | 24, 12, 6 pt | 14, 10, 6 pt |
| Chapter opener, normal, compact or short window | 130, 94, 70 pt | 108, 84, 64 pt |

Medium at 19 pt is now 760 pt. The values are in `Measure.em` in `app_ui/src/look.blood` and `ReaderLayout.of` in `app_ui/src/layout.blood`.

## Alternatives

None are recorded. The old Medium of 31 now falls just below Narrow.

## Consequences

- More text fits on a page, so chapters have fewer pages.
- Lines are longer. Scaling the spec's estimate gives about 77 to 90 characters at Medium. No measurement of the new widths is recorded.
- Saved preferences store the names `narrow`, `medium` and `wide`, so existing readers get the new widths without choosing them.
- A column limited by the window still shows a note in the settings card.

## Sources

- `app_ui/src/look.blood`, `app_ui/src/layout.blood` and the original [reader UI spec](../design/reader-ui/SPEC.md) in commit `90432b6`
- Development conversation "Reader layout and keyboard fixes", 2026-12-24, which reports the empty space and asks for a wider page

## Not recorded

Why these exact widths were chosen, and whether the longer lines were weighed against the original 60 to 70 characters.
