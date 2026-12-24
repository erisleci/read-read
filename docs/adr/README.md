# Architecture decision records

An architecture decision record (ADR) says what we decided, why, and what follows from it. The code shows how something works now. The ADR keeps the reason, so the next person can tell a deliberate choice from an accident.

## Index

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-pure-core-and-ui.md) | Keep `core` and `app_ui` free of capabilities and Wasm imports | Accepted, backfilled |
| [0002](0002-explicit-spoiler-horizon.md) | Move the spoiler horizon only on explicit confirmation | Accepted, backfilled |
| [0003](0003-byte-positions-and-book-identity.md) | Store places as byte positions tied to the file's hash | Accepted, backfilled |
| [0004](0004-formatting-in-side-tables.md) | Keep formatting in side tables next to plain text | Accepted, backfilled |
| [0005](0005-epub-images.md) | Extract EPUB images in `core` and decode them in `desktop` | Accepted, backfilled |
| [0006](0006-dominant-section-highlight.md) | Highlight the section that fills most of the page | Accepted, backfilled |
| [0007](0007-wider-reading-column.md) | Widen the reading column and trim the margins | Accepted, backfilled |
| [0008](0008-pointer-idle-controls.md) | Hide the reader controls when the pointer is idle | Accepted, backfilled |
| [0009](0009-macos-unified-titlebar.md) | Draw the header inside the macOS titlebar | Accepted, backfilled |
| [0010](0010-settings-screen-and-keychain.md) | Set up the companion in a settings screen and keep keys in the Keychain | Accepted |
| [0100](0100-live-ai-companion.md) | Answer companion questions with the provider the reader chooses | Accepted, changed by 0010 |

## Status values

- **Proposed.** Under discussion. Code should not depend on it yet.
- **Accepted.** In force.
- **Superseded by NNNN.** A later ADR replaced it. Link both ways.
- **Deprecated.** No longer applies, and nothing replaced it.

"Backfilled" after a status means someone wrote the record after the decision was already in the code. Each backfilled ADR lists its sources. Where nobody recorded a reason, the ADR says so under "Not recorded".

## When to write one

Write an ADR when a change does at least one of these:

- moves a boundary between packages, or gives one a new capability, FFI symbol or dependency
- changes what the companion may see, or what can move the reading horizon
- changes stored data, `core.PARSER_VERSION`, or the meaning of a saved position
- reverses an earlier ADR or a rule in the [reader UI spec](../design/reader-ui/SPEC.md)
- picks one of several workable options for a reason the code cannot show

Bug fixes, refactors and small visual changes do not need one.

## How to add one

1. Copy [template.md](template.md) to `NNNN-short-title.md`. Take the next free four-digit number after the highest one below 0100. Number 0100 is reserved for the live AI companion. When the sequence reaches 0099, continue at 0101.
2. Never reuse or renumber an ADR.
3. Add a row to the index in the same change.
4. Once an ADR is accepted, only fix mistakes and update its status. To change the decision, write a new ADR that supersedes it.
5. If the decision changes the reader's design, update the spec too. The spec describes current behaviour, and the ADR explains it.
