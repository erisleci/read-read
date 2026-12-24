# 0006. Highlight the section that fills most of the page

- Status: Accepted, backfilled
- Decided: 2026-12-24
- Recorded: 2026-12-24

## Context

Contents highlighted the section at the first line of the page. If two lines of an old section sat above a page of new ones, the old one stayed highlighted. A short section that started and ended mid-page was never highlighted at all.

## Decision

`active_entry_for_page` in `app_ui/src/toc_panel.blood` counts the lines and figures each section has on the page, and highlights the one with the most. Each line and each figure counts as one. On a tie, the section nearer the top wins. The breadcrumb uses the same entry.

If the reader's position is past the start of the page, the section at that position wins. That happens after a jump to a heading in the middle of a page.

## Alternatives

- **First line of the page.** This was the old behaviour. It skips short sections.
- **Highlight every visible section.** Offered in the discussion and not chosen.
- **Start a page at each major section.** Rejected because it leaves half-empty pages.

## Consequences

- The highlight can name a section that starts below the top of the page.
- A large figure counts the same as one line, so a page that is mostly a figure can highlight the section with more text.
- The highlight depends on layout. Changing the type size or window can change it without the reader moving.
- Read and horizon marks in Contents do not use this rule. They still come from the confirmed horizon.

## Sources

- `app_ui/src/toc_panel.blood` and its test in `app_ui/src/tests.blood`
- Development conversation "Reader layout and keyboard fixes", 2026-12-24, which compares the options

## Not recorded

Why a figure counts as one line and not by its height.
