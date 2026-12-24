# 0005. Extract EPUB images in `core` and decode them in `desktop`

- Status: Accepted, backfilled
- Decided: 2026-12-24
- Recorded: 2026-12-24

## Context

The reader showed no images or drawings from books. [ADR 0001](0001-pure-core-and-ui.md) keeps native decoders out of `core` and `app_ui`, but pagination needs image sizes before anything is drawn. EPUB files are untrusted, so the memory they can take needs a limit.

## Decision

**`core` extracts.** It reads `<img>`, `<object>` with an image type, SVG wrappers around one image, and inline `<svg>` drawings. It keeps the encoded bytes in `Book.images` and reads the width and height from file headers. Each figure takes one empty paragraph in its chapter, so it has its own position and adds no text.

**`app_ui` lays out.** It fits each figure to the column and page. It draws the texture if the host supplied one, and otherwise a card with the alt text.

**`desktop` decodes.** On macOS, `desktop/macos/image_decode.m` tries ImageIO and then `NSImage`, which handles SVG. Linux and Windows link `desktop/stub/image_decode_stub.c`, which decodes nothing. Textures exist only for the chapter on screen.

| Limit | Value | Where |
| --- | --- | --- |
| Encoded size of one image | 16 MiB | `MAX_IMAGE_BYTES` in `core/src/image_meta.blood` |
| Encoded size of all images in a book | 48 MiB | `MAX_TOTAL_IMAGE_BYTES`, same file |
| Images in a book | 512 | `MAX_BOOK_IMAGES`, same file |
| Longest side after decoding | 2,048 px | `MAX_DECODED_IMAGE_DIM` in `desktop/src/desktop.blood` |
| Textures for one chapter | 128 | `MAX_CHAPTER_UPLOADED_IMAGES`, same file |

`core` drops images over its limits, 1 × 1 images whose size it can read, broken references, and `http`, `https` and `data:` sources. The book still opens.

## Alternatives

None are recorded.

## Consequences

- Only the macOS app shows images. The browser preview, Linux and Windows show placeholder cards.
- Decoding runs in the desktop event loop when a chapter opens, so a chapter with many large images can delay the interface.
- Dark themes put a light card (`#F4F2EB`) behind figures, so transparent diagrams with black lines stay readable.
- Image-only documents, such as covers, are now chapters.
- **Saved places in illustrated EPUBs can shift.** New figure slots and image-only chapters move later paragraph and chapter indexes, but `PARSER_VERSION` is still 1. A saved horizon is protected by its anchor and normally resets. Reading positions and bookmarks have no anchor, so they can land on earlier text. This affects books first opened in a build without images. It needs a decision before release.

## Sources

- `core/src/image_meta.blood`, `core/src/epub.blood`, `core/src/xhtml.blood`, `app_ui/src/paginate.blood`, `app_ui/src/look.blood`, `desktop/src/desktop.blood`, `desktop/macos/` and `desktop/stub/`
- Development conversation "Reader layout and keyboard fixes", 2026-12-24, which asks for images and describes the caps as memory limits

## Not recorded

- How the specific limits were chosen.
- Whether leaving `PARSER_VERSION` at 1 was deliberate.
- Whether Linux, Windows and preview decoding is planned.
