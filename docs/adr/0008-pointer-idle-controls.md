# 0008. Hide the reader controls when the pointer is idle

- Status: Accepted, backfilled
- Decided: 2026-12-24
- Recorded: 2026-12-24

## Context

The original spec said "The center toggle is persistent. No automatic timeout while reading." Hidden controls came back only while the pointer was over them, so they were hard to find. The request was to show them as soon as the mouse moves and hide them after a few seconds without movement.

## Decision

This reverses that part of the spec.

- Moving the pointer over the reader shows the controls and starts a 3-second timer, `CHROME_IDLE_MS`.
- While the controls are visible, movement restarts the timer at most once every 400 ms.
- When the timer ends, the controls hide. They stay if reading settings, the Skipped pages dialog, a selection or a scrub preview is active.
- Controls also show while the pointer rests on the header, footer or page-turn buttons, whatever the timer says.
- A tap in the middle of the page, or Enter on the page, still toggles the controls. Showing them this way starts the same timer.

Hidden controls keep their space, so the text never moves.

## Alternatives

- **No timeout.** The original rule, reversed here.
- **Reveal on hover over the whole top bar only.** This was the first fix that day. Movement anywhere replaced it, and the hover rule stayed as an addition.

## Consequences

- Any pointer movement brings back controls the reader hid by hand. Nothing keeps them hidden for good.
- The timer starts on movement or on a toggle, not when a book opens. The controls stay visible until one of those happens.
- If the timer ends while something keeps the controls visible, they stay until the next movement starts a new timer.
- Keyboard focus on a hidden control does not reveal it. The original spec asked for that, and the code has only the hover check.

## Sources

- `app_ui/src/update.blood`, `app_ui/src/view.blood` and the tests for calm mode and idle hiding in `app_ui/src/tests.blood`
- Original [reader UI spec](../design/reader-ui/SPEC.md) in commit `90432b6`
- Development conversation "Reader layout and keyboard fixes", 2026-12-24

## Not recorded

- Why the spec first ruled out a timeout.
- Why "a few seconds" became 3.
- Whether focus reveal was dropped on purpose.
