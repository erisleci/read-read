# 0003. Store places as byte positions tied to the file's hash

- Status: Accepted, backfilled
- Decided: 2026-12-23
- Recorded: 2026-12-24

## Context

Page numbers change with the window, typeface and column width. Saved places must survive all of those. A saved horizon must also never reveal text if the file or the parser changed underneath it.

## Decision

A place is a `core.ReadingPos`: chapter index, paragraph index and UTF-8 byte offset in that paragraph. Pages are worked out from it on every layout.

A file-backed book's id is `sha256:` plus the hash of the exact file bytes, so an edited file is a different book. A `ReadingHorizon` also stores `core.PARSER_VERSION` and an anchor, which is up to 32 bytes of the text just before it. `is_valid` checks all three. A horizon that fails is reset to nothing. It is never moved to a nearby place.

Reading positions are treated differently. They are clamped to the nearest place that exists.

## Alternatives

Page and paragraph state (`page` and `page_from_para`) came first. The spec replaced it so that reflow keeps the reader's place.

## Consequences

- Resizing or restyling keeps the same text on screen.
- Editing or replacing a file starts a new library entry with no progress.
- Paragraph text and paragraph order are a stored format. A parser change that alters either must consider raising `PARSER_VERSION`, which resets every saved horizon.
- Reading positions and bookmarks have no anchor. If paragraph indexes shift, they can point at the wrong paragraph without any warning. [ADR 0005](0005-epub-images.md) describes a case that exists now.

## Sources

- `core/src/core.blood`, `content_book_id` in `core/src/loader.blood`, and `check_horizon` in `storage/src/storage.blood`
- [Reader UI spec](../design/reader-ui/SPEC.md), "Position and safety contract"
- Commits `e038206`, `a417cc5`, `b01608c` and `a2d3618`. The last one keeps `PARSER_VERSION` at 1 because its chapters and paragraphs did not change.

## Not recorded

Why the anchor is 32 bytes, and why bookmarks and reading positions have none.
