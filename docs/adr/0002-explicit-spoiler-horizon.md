# 0002. Move the spoiler horizon only on explicit confirmation

- Status: Accepted, backfilled
- Decided: 2026-12-23
- Recorded: 2026-12-24

## Context

The companion answers questions about a book the reader has not finished. It needs a limit on what it may see. The page on screen is a poor limit, because people jump ahead, scrub and follow Contents links.

## Decision

The reader has two places. `State.current_pos` is where they are browsing. `State.horizon` is a `core.ReadingHorizon` that marks the end of confirmed reading.

- Turning pages, jumping, scrubbing, adding a bookmark, changing the type and asking the companion never move the horizon.
- Only the confirm controls move it forward, to the exact last byte shown on the page. `commit_horizon` in `app_ui/src/update.blood` is the only function that does so.
- If confirming would cover text that was jumped over, the Skipped pages dialog asks first. Pages turned in order from the horizon do not trigger it.
- A confirmation names its book, page, previous horizon and layout. The app refuses it if any of those changed.
- A confirmation can be undone for 6 seconds. Asking the companion ends that window, because the confirmed text has been used.
- `core.build_spoiler_safe_context` returns only text before the horizon, up to the caller's byte limit. `app_ui` asks for at most 6,000 bytes.
- A selection that crosses the horizon is withheld whole. `core` could cut it at the horizon, but half a passage gives misleading definitions.
- An exchange stores the horizon it was asked with, and stays hidden while the current horizon is behind that.

## Alternatives

- Clip a crossing selection at the horizon. The spec rejects this because partial definitions mislead.
- Keep paragraph and chapter confirm shortcuts. The spec retires them in favour of one page action.

## Consequences

- Readers must confirm pages to give the companion more text. With nothing confirmed, it gets no book text.
- An invalid horizon reveals nothing. [ADR 0003](0003-byte-positions-and-book-identity.md) covers how a horizon becomes invalid.
- The rule limits what the app sends. It cannot limit what a model already knows about a published book.
- Figures have no text, so skipping one does not trigger the dialog. The context builder sends neither images nor their alt text.

## Sources

- `core/src/spoiler.blood`, `app_ui/src/update.blood` and `app_ui/src/companion.blood`
- [Reader UI spec](../design/reader-ui/SPEC.md), "Position and safety contract"
- Commits `3f26052`, `b01608c`, `6bbecd0` and `76953a0`

## Not recorded

- Why the undo window is 6 seconds and the context limit is 6,000 bytes.
- Whether automatic confirmation, such as by time on page, was considered.
