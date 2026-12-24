# 0004. Keep formatting in side tables next to plain text

- Status: Accepted, backfilled
- Decided: 2026-12-24
- Recorded: 2026-12-24

## Context

The EPUB parser flattened everything to plain paragraphs. Subtitles looked like body text, and italic, bold and code were lost. Tip and Note boxes looked like section headings.

Saved positions, the horizon, selection and the companion's context all count bytes in `Chapter.paragraphs`. Markup inside those strings would change every offset and could reach the companion.

## Decision

`Chapter.paragraphs` stays plain text. Formatting sits beside it in lists that point back by paragraph index:

| List | Holds |
| --- | --- |
| `headings` | Level 1 to 6 for headings and subtitles in the chapter body |
| `styles` | Byte ranges with italic, bold and code bits |
| `blocks` | Callout, quote, code block or definition term, and whether the paragraph starts or ends its group |
| `images` | Figure positions, covered by [ADR 0005](0005-epub-images.md) |

The parser records style ranges on the raw text. `clean_text_with_spans` then maps them to offsets in the cleaned text. `app_ui` wraps, hit-tests and paints with the metrics of each styled run.

## Alternatives

None are recorded.

## Consequences

- The text and byte offsets of a paragraph are the same with and without formatting. Selection and spoiler rules needed no new cases.
- Any step that adds, drops or reorders paragraphs must remap every list. `resolve_chapter_images` in `core/src/epub.blood` does this today.
- Lookups such as `Chapter.style_at` scan a list from the start. A chapter with many spans costs more to lay out.
- Whitespace is still collapsed, so a `<pre>` or fenced listing gets a code font and a box but loses its line breaks and indentation. Keeping them would change paragraph text, which [ADR 0003](0003-byte-positions-and-book-identity.md) treats as a stored format.
- Styling comes from element names and a fixed list of `class`, `epub:type` and `data-type` values. The parser does not read CSS.
- Markdown gets heading levels and fenced code blocks. Inline Markdown such as `*emphasis*` stays as typed.

## Sources

- `core/src/core.blood`, `core/src/xhtml.blood`, `core/src/loader.blood`, `core/src/txt.blood` and `app_ui/src/paginate.blood`
- Development conversation "Reader layout and keyboard fixes", 2026-12-24. It reports the missing subtitles, inline styles and callouts, and says the spans must not alter paragraph text or spoiler safety.

## Not recorded

Whether a tree of nodes or inline markers was considered.
