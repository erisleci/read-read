# Reader UI · Blood 0.0.19

This spec describes the reader as the code draws it now. The [decision records](../../adr/README.md) explain why it changed from the first version. When this spec and the code disagree, trust the code and fix the spec.

## Walkthrough

Open [mockup.html](mockup.html) offline. Start in chapter four of an original short story. The **circle** tracks the passage on screen. The **copper diamond** ends the text the companion may use. Only an explicit confirmation moves that diamond.

The mockup is the first design and has not been updated. It has four themes, the old spacing and column widths, and no images, inline styles or idle hiding. Use it for the interaction ideas and this document for the numbers.

- At 1440 × 900 in Light, both panels show. Select a word with a double click, a long press or a drag. Try the text on either side of the diamond.
- At 1100 × 760, append `?empty&theme=Soft%20Dark` to see the empty companion.
- At 390 × 844, the page starts alone. Tap the middle to hide or reveal controls. Open the menu for Contents, Marks and Library. Use the star for the companion.

The prototype measures system fonts locally. All state lasts until reload. Replies are illustrative and local. Open book accepts small TXT/MD files up to 64,000 bytes as a single plain chapter. Keep the existing desktop and preview loaders, including EPUB, in production. The mockup starts with panels open at their docking widths to expose the design. For ordinary reading, restore the saved preference, initially both closed.

## Layout and rationale

All dimensions are logical pt, represented by CSS px at 1×. Settle the panel layout **before** wrapping. Use a horizontal root with full-height panels. Center the title, text and scrubber within the remaining reader.

| Window | Contents / Marks | Companion | Behaviour |
| --- | --- | --- | --- |
| ≥1180 | 280 | 340 | Both may dock. Center ≥560. |
| 900–1179 | 280 | 340 | Last opened wins. |
| 840–899 | 280 | Full sheet | Only the left fits beside 560. |
| <840 | Full sheet | Full sheet | One at a time. Close or choose a destination to read. |

On resize keep the most recently used panel if both no longer fit. Sheets cover the viewport, block background input and restore focus on close. Still compute the covered reader at full width so the page-end action has an exact target. Use independent scrolling lists, fixed panel heads and a pinned composer. Below a window height of 460 the Contents sheet scrolls as a whole under its head.

- Reserve 52 for the header and 64 for the footer, increasing the footer to 82 below 840. This gives controls room for touch, separates the two progress markers vertically and keeps a single toolbar row. On macOS the header sits in the unified titlebar, and whatever is at the top left leaves 84 for the window buttons. A double click on an empty part of a header follows the system's titlebar setting. See [ADR 0009](../../adr/0009-macos-unified-titlebar.md).
- Moving the pointer over the reader shows the controls. After 3 seconds without movement they hide, along with the rail, leaving page count and book percentage. Keep their boxes. They stay while the pointer rests on the header, footer or page-turn buttons, and while settings, the Skipped pages dialog, a selection or a scrub preview is active. A center tap, or Enter on the page, toggles them by hand, but the next pointer movement shows them again. The timer starts on the first movement or toggle, not when a book opens. Keyboard focus does not reveal hidden controls yet. See [ADR 0008](../../adr/0008-pointer-idle-controls.md).
- Set column width to the lesser of 32/40/50 × type size and available center minus 96, but never less than 120. When the center is below 600 subtract 40 instead and move the two 44-wide edge controls into the footer corners, clear of the prose. Show a width-limit hint in Aa when constrained. Use 14 vertical page padding, 10 below 840, 6 for heights ≤610. Reserve opener height 108/84/64 respectively on page one only. A chapter title may take two lines, and the opener grows by one title line for the second. Longer titles are truncated. Leave the opener out when fewer than two lines of prose would fit below it. See [ADR 0007](../../adr/0007-wider-reading-column.md).
- Begin at 19 pt Serif, Medium, Normal, which gives a 760 pt column when the window allows it. Left align. A line is one text run, or several when it has inline styles. Paragraph gap 22. Move a paragraph to the next page if only its first of several lines would fit. At a paragraph end use that existing gap for the horizon rule. At page end or within a line use a 2 pt caret and small diamond at the exact byte. Neither changes the budget.
- Show the book's nested contents. EPUB books use the EPUB 3 `nav`, the EPUB 2 NCX, or their chapters and headings. TXT and Markdown use their headings. Marks are simple saved places.
- Notes, highlights, book search, time estimates, continuous scroll and spreads are deferred. Pages is the sole mode. Add a mode selector only when the alternative works. Consider spreads when center ≥1010. There is no page-turn animation.

### Headings, inline styles and blocks

The loaders keep paragraph text plain and store formatting beside it, so formatting never changes a byte offset. See [ADR 0004](../../adr/0004-formatting-in-side-tables.md). The chapter's own title is drawn in the opener.

| Content | Source | Drawn as |
| --- | --- | --- |
| Major heading | EPUB `h1` and `h2` in the body, Markdown `###` | Bold face, 1.26 × type size, line height 1.32 × its own size, gap above 34 |
| Minor heading | EPUB `h3` to `h6` and marked subtitles, Markdown `####` to `######`, any heading in a callout | Bold face, 1.10 × type size, line height 1.34 × its own size, gap above 28 |
| Inline italic, bold, code | EPUB elements such as `em`, `strong` and `code`, and a fixed list of class names | Matching face. Code is monospace at 0.89 × type size. |
| Callout | EPUB `aside`, and `div` or `section` marked as a tip, note, warning or similar | Panel-color box with a 3 pt bar, insets 18 left and 14 right |
| Quote | EPUB `blockquote` | 2 pt bar, insets 18 left and 8 right |
| Code block | EPUB `pre`, fenced Markdown | Panel-color box in monospace, insets 14 |
| Definition term | EPUB `dt` | Gap of 6 before its description |

Sizes round to whole points, and a heading line is never shorter than a body line. The gap below a heading is 14. Boxes have 10 of padding above and below, and 10 between paragraphs of the same box. A heading or definition term moves to the next page if the first line after it would not fit.

Code blocks lose their line breaks and indentation, because the loaders collapse whitespace. Inline Markdown such as `*emphasis*` stays as typed. The loaders do not read CSS.

### Figures

EPUB images and inline SVG drawings appear between paragraphs. An image inside a paragraph moves to just after it. See [ADR 0005](../../adr/0005-epub-images.md) for formats and limits.

- Center each figure in a frame with 8 of padding. Fit it to the column and page and keep its proportions.
- Raster images never grow past their natural size. SVG drawings grow to at least 420 wide when the column allows it.
- Move a figure to the next page when it does not fit below the text. A figure that is first on a page shrinks to fit.
- Use the paper color behind figures in light themes and `F4F2EB` in dark ones, so transparent diagrams stay readable.
- Show a card with the alt text, or "Illustration", when there is no decoded image. This is what the browser preview, Linux and Windows always show.

## Tokens

Hex sRGB, opaque. Accent colors controls and browsing. Copper mainly denotes the confirmed boundary or a withheld passage. Distinct labels, shapes and ticks keep status legible without color. Moonrise is the default.

| Theme | Paper | Panel | Ink | Quiet | Rule | Hover | Selected | Accent | On accent | Copper | Text selection |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Light | FCFBF7 | F5F4EE | 232923 | 58615B | D9DCD3 | E9ECE5 | DCEBE5 | 17594F | FFFFFF | 934821 | F1D7A7 |
| Sepia | F6EBD3 | F0E3C7 | 422E20 | 67533E | D7C5A4 | EBDBBB | E6D5B0 | 434C28 | FFF8E7 | 803719 | EBC68E |
| Soft Dark | 1E2222 | 232929 | E5E3D9 | B5BEB7 | 3D4745 | 2D3635 | 303F3D | 9ADBC6 | 142E29 | F6B183 | 614629 |
| Black | 000000 | 0B0B0B | D3D0C9 | A39F99 | 353535 | 191919 | 242424 | B1DBC9 | 141414 | EAAE7D | 503E24 |
| Moonrise | 101B31 | 182940 | F7F3DF | B5C4D7 | 374B63 | 20364D | 22465A | 94D9CD | 102E32 | FFBB74 | 63452D |
| Twilight | 1A1D3B | 24294D | F0ECFC | C2C1E0 | 454B75 | 30365B | 393E68 | BBB8FF | 212349 | FFB79A | 654051 |

Controls are cool or green and the boundary is copper, so browsing and confirmation read differently. Calculated minimum contrast of ink, quiet, accent and copper over paper, panel, hover and selected is 5.21, 5.03, 5.78, 5.90, 5.66 and 5.53 to 1 respectively by theme. Ink on text selection ≥6.63 and primary labels ≥8.14 to 1. Keep disabled text opaque. Rules are decorative.

| Role | Token |
| --- | --- |
| Prose | Serif / Sans / Mono, 13–28 in steps of 1, line height 1.38 / 1.62 / 1.88 × size |
| Chapter | Serif regular 36, compact 28, short window 24. Chapter number 11 semibold with two 32 × 1 rules. Use plain capitals if tracking is unavailable. |
| Interface | System sans 14/21, panel head 15 semibold, labels 13, metadata 12, reader title 16 serif. Limit truncation to chrome. |
| Geometry | Gaps 4, 8, 12, 16, 22, 24, 32. Radius 2 for highlighting, 7 buttons, 10 field, 12 overlays and question, half-height chips. Hairlines 1. |
| Motion | None. Controls, layout and page turns change at once. |

## Controls and Blood mapping

`Look.of` in `app_ui/src/look.blood` holds the theme and type tokens. Intern `ui.Style` once per draw. Compose `v.row`, `v.col`, `v.stack`, `v.spacer`, `v.rect` and `v.text_box` with fixed line heights. Use `text_lines` and `one_line` for variable labels. Give controls explicit widths where the preview's approximate text measurement could clip. Figures use `v.image` with a texture from the host. There are no canvas strokes and no icon painter. Library covers are plain cloth in one of eight colors with a spine, title and author. The menu button is three `v.rect` bars. Other icons are text glyphs.

| Component | Input and states | Primitive and binding |
| --- | --- | --- |
| Shared controls | Rest clear, hover wash, pressed selected fill, selected adds accent and weight or underline. Primary uses accent/on accent and a hover outline. Focus 2 pt accent with 2 gap, inverse on toolbar. Disabled has quiet label, no activation or tab stop. Hits ≥36 desktop, about 44 compact. | `v.button_box`, `hover_bg`, `pressed_bg`, `focus_for`. For custom rows attach `on_click` immediately inside the open row before descendants. For disabled use a styled box with `v.describe(ui.DISABLED, "")` and no route. Remove the existing disabled-to-DismissNotice fallback. |
| Header and edges | Menu, clipped centered title, Aa, Ask. Controls toggle, × closes. Omit unavailable direction at book ends. Center click or Enter on page toggles chrome. Pointer movement reveals it. | Equal flexible side slots. Keep interactive hit boxes for `hover_within`, including calm mode. A clear surface covers the whole header, so hovering or double-clicking works between the buttons. Tests find the page-turn buttons with `edge_id("prev")` and `edge_id("next")`. |
| Contents and Marks | Highlight the section that fills most of the page, or the one jumped to when it starts mid-page. The breadcrumb names the same section. See [ADR 0006](../../adr/0006-dominant-section-highlight.md). ✓ marks a section confirmed to its end and ◆ the one holding the horizon. Rows fold. A Find button beside the breadcrumb shows or hides a filter, a "Go to" field and "Hide titles ahead". They start hidden for each book. Opening moves focus to the filter. Closing, or Escape in either field, clears both fields and returns focus to Find. Marks add or remove the current page and jump by excerpt. | `active_entry_for_page` picks the section. Draw at most 250 rows around it and list at most 200 filter matches. Marks never confirm reading. |
| Footer | Chapter, local page/total, whole-book %, Back after jumps. Drag or tap track to preview chapter and percent. Commit once on release. Cancel restores original. Keyboard arrows step, Home/End reach limits. | Custom `stack` with 3 pt rail, 2 × 7 chapter ticks, 15 pt round thumb and diamond below. Use `on_drag` with clamped (x − rect.x)/width, `on_key` on focus owner. Keep byte math in u64. Announce both positions. |
| Aa | Live size slider, ± disabled at limits, named swatches and single-choice type, leading and measure. Escape, outside press or × closes and restores focus. Consume outside press. | Top-right overlay, width 340, or viewport minus 24 below 420, scroll inside. A full-viewport backdrop takes outside presses. The size slider is custom and uses the ratio helpers from `ui.kit` for 13–28. Six theme swatches sit in two rows of three. |
| Settings screen | Sections Appearance, AI companion and General. Opens from the macOS app menu, Command or Control with a comma, the Library bar, "All settings…" in Aa, and a failed reply. Escape, outside press or × closes. A key shows as dots and is dropped if it is not saved. | Centered dialog up to 820 × 580 over a scrim, in both screens. Sections are a 184 column on the left, or a row on top below 640. Appearance shares its rows with Aa. See [ADR 0010](../../adr/0010-settings-screen-and-keychain.md). |
| Selection | Drag or hold selects. Floating actions Ask, Define, Who is it?, Clear. Beyond the horizon show Withheld, a confirm button when the page is unconfirmed, and Clear. Escape or blank tap clears. | Draw highlight rectangles under the glyphs in `prose_line`. Place a nonmodal stack in front of the page, clamped above the first selected run or below if needed. Only toolbar buttons capture clicks. The toolbar changes no line heights. |
| Companion | Empty prompt, per-book conversation, optional safe quote above composer. Recap uses confirmed context. Define without selection explains selection. Disable Send for blank entry. Enter submits. Disable mark when already covered or empty. A reply streams in above the history, and Send becomes Stop. A stopped or failed reply says why, offers Try again and Dismiss, and is not saved. A line under the composer names who receives the text. | Pinned horizon and action above `v.scroll`, composer below. Reuse `v.field`, focused `on_key(.Enter,…)`, `Exchange` and existing actions. Show the newest exchange first. `LiveReply` holds the reply that is arriving. See [ADR 0100](../../adr/0100-live-ai-companion.md). |
| Library | Menu → Library. Back to reader returns, Open book uses the host picker. Search by title or author, and sort by Recent, Title or Author. A card opens or resumes, showing both current place and validated horizon. Remove asks again in place. | `Screen.Library`, `SelectBook`, `RequestOpenBook`, loading/error notices and disk revalidation. Use a centered scroll column ≤960 with a grid of two to four cards, or a single list below a window width of 520. Show unvalidated entries as Saved until checked. Keep empty and error states actionable. |

### Position and safety contract

1. `current_pos: core.ReadingPos` is canonical. `PageSlice` carries the first and last visible places from its first and last line or figure. Resolve the last page whose start ≤ the clamped UTF-8 anchor. At a break space use the preceding page. Next/previous commits the target first byte, including the previous chapter's last page. Derive these destinations while wrapping in draw, pass actual positions in messages. Layout and selection alone never dirty reading progress. See [ADR 0003](../../adr/0003-byte-positions-and-book-identity.md).
2. During a selection prioritize its first byte on reflow. Keep a transient display anchor if clearing would otherwise snap the reader back. Preserve the original saved position until navigation. A selection longer than the new page retains its full single-paragraph range, painting the visible intersection. No reflow on hover, selection, notice or horizon change. Use an overlay for notices.
3. `Book.offset_of` adds up `Chapter.byte_len()` with one interchapter separator. `Book.percent_of` divides by the total and floors. `Book.locate` is the inverse and lands on a UTF-8 boundary. Figures have no length on the rail. Handle empty books and zero length without division. Back pops exact source positions from chapter, mark and scrub jumps. Turns do not push. Reset on book change. Percentage describes location, independent of type settings and completion.
4. Only the confirm controls, such as **Mark read** and **Mark read to end of this page**, advance the horizon. Use the exclusive end of the last line or figure, even inside a paragraph. Ask again if the page was reached by jumping over unread text beyond whitespace. Name the destination and warn that all skipped text becomes available. Pages turned in order need no second question. Offer Undo for 6 seconds, until the companion is asked. Reject stale actions after a book, page, layout or horizon change. Never regress through this action. Construct via `core.ReadingHorizon.at`, update progress dirty flags and sync normally. An invalid restored horizon exposes nothing. See [ADR 0002](../../adr/0002-explicit-spoiler-horizon.md).
5. At send time call `core.build_spoiler_safe_context` with `CONTEXT_BYTES`. Withhold the **entire** crossing selection to avoid misleading partial definitions, even though core can clip it. Never interpolate raw selection or browsed chapter titles into prompts, exchange labels, logs or history. Keep questions user-authored. Scope history and draft to the active book. A validated position restricts supplied context, not a guarantee about future model knowledge.

### Gestures and keyboard routing

Use a single page hit plane. `v.on_drag` on the page button reports presses, moves and releases. On a press, convert relative x/y to a line and byte with the same metrics used for wrapping, headings, inline styles and block insets included. Move ≥5 pt starts word-snapped selection, clamped to the starting paragraph. A 450 ms hold via `cmds.after` or double click selects a word. Cancel stale timers with a gesture token. Delay single taps on words until double-click disambiguation (400 ms, or 300 ms in the mockup). Blank regions and explicit buttons respond immediately. Left/right 37% turn, middle 26% toggles controls. Cancel on blur and pointer cancellation.

The page owns the keyboard. It takes focus when a book opens, after navigation, and after settings, the scrubber or a notice closes.

| Key | On the page | On the header, page-turn, Back, Mark read and Undo buttons |
| --- | --- | --- |
| Right, Down, Page Down | Next page | Next page |
| Left, Up, Page Up | Previous page | Previous page |
| Space, Shift+Space | Next, previous page | Space presses the button |
| Shift+Right, Shift+Left | Start or adjust a selection by a word | None |
| Enter | Move to the selection's actions, or toggle the controls | Press the button |

On the rail, Left and Right move by a hundredth of the book, or to the next or previous page if that is further. Home and End go to the ends. The size slider keeps its own arrow keys. Text fields, sheets and question editing keep every key. Never bind paging to the whole window.

Key order is focused `on_key`, focused `on_input`, scope/window `key`, toolkit defaults. A parent cannot assume it receives a descendant's key. Tab reaches all actions. Escape unwinds the top overlay first. Closing settings with Escape returns focus to Aa, where the paging keys still work.

`ui_preview/host/host.js` forwards navigation keys to the app as key events. It maps Left 63234, Right 63235, PageUp 63276, PageDown 63277, Space 32, Shift flag 2, and also Up, Down, Home and End. The old search for Next and Prev buttons is opt-in. Preserve editable-target, composition, external control and modifier guards. Test both bare surface and focused controls.

### State and messages

The names below are in `app_ui/src/app_ui.blood`, and `app_ui/src/update.blood` handles the messages.

| State | Messages |
| --- | --- |
| `current_pos`, `display_anchor`, `back`, `scrub_preview` | `TurnNext`, `TurnPrev`, `Jump`, `JumpBack`, `PreviewScrub`, `CommitScrub`, `CancelScrub`, `Nudge` |
| `nav_open`, `panel_open`, `last_panel`, `nav_tab`, `settings_open` | `SetNav`, `SetCompanion`, `ChooseTab`, `ToggleSettings`, `CloseSettings`, `DismissTop`. `ReaderLayout.of` computes which panels dock. |
| `chrome_visible`, `chrome_idle_token`, `last_pointer_ns` | `ToggleChrome`, `PointerActivity`, `ChromeIdle` |
| `theme`, `font_family`, `font_pt`, `leading`, `measure`, `prefs_dirty` | `Set { setting }`. Preferences are stored locally, apart from reading progress. |
| `gesture`, `pending_tap`, `selection`, `anchor` | `Page { event }`, `ClearSelection`, `AskSelection`, `Define`, `WhoIs` |
| `horizon`, `farthest_sequential_pos`, `armed_mark`, `catch_up`, `undo` | `MarkPage`, `ArmMark`, `ConfirmArmedMark`, `DisarmMark`, `ConfirmSkipped`, `CancelCatchUp`, `UndoConfirm` |
| `bookmarks`, `bookmarks_quarantined` | `AddBookmark`, `RemoveBookmark` |
| `input`, `history`, `assistant`, `live` | `InputChanged`, `Send`, `Recap`, `KeyIdeas`, `StopReply`, `RetryReply`, `DismissReply` |
| `settings_tab`, `ai`, `ai_from_env`, `ai_dirty`, `key_field`, `key_note`, `pending_key` | `OpenSettings`, `CloseSettingsScreen`, `ChooseProvider`, `ModelChanged`, `ServerChanged`, `KeyEdited`, `SaveKey`, `RemoveKey` |
| `image_handles`, `image_sizes` | None. The host fills these in with `State.set_image_texture`. |

## Original PR sequence

This was the build plan for the first version, kept for its test cases. It is not a status list, and its numbers and message names may be out of date. Every change still keeps the preview build import-free. Run affected Blood suites and preview host tests. Require visual checks of both native and Wasm before shipping.

1. **Position and page slices.** Restore mid-paragraph UTF-8, cross chapters in both directions, resize and toggle the panel at 900 on page eight of a 120-paragraph fixture. Same anchor remains visible.
2. **Floating selection and gestures.** Drag backwards, double click, hold, cancel and clear. Assert identical line breaks before and after. Check keyboard access and no accidental turns.
3. **Focus-owned paging and host bridge.** Test native and preview with no prior click, text-field caret, spaces, sliders, modal and IME. Each allowed event turns once. Remove host dependence on labels.
4. **Single bar, edges and footer.** Migrate test IDs. Check calm/revealed geometry, byte-based percent and first/last controls at three widths.
5. **Horizon and companion.** Verify partial last line, skipped-text cancel, already-read state, invalid hydration and withheld selections. Assert browsing and sending never move the horizon.
6. **Contents and responsive panes.** Replace Chapters, test 839/840, 899/900 and 1179/1180, keyboard focus return, current row, read ticks and horizon. Verify independent scroll.
7. **Typography parity.** Register serif with `Window.font`, map the face in `ui_preview/host/render.js`, supply matching serif and mono fallback advances in `metrics.blood`. Check wraps, highlight ends and hit tests with punctuation and non-ASCII. Until parity, default to supported Sans and hide unsupported faces.
8. **Aa and four themes.** Implement tokens and live settings. Check contrast, disabled states, focus, slider endpoints and reduced motion. Compare kit widgets in rendered Wasm with custom fallback.
9. **Jump history and interactive scrubber.** Verify cancellation, separator boundaries, exact Back after reflow and no horizon movement. Profile cold wrap and hover redraw before adding a cache. If needed key by content revision, chapter, usable size, metrics, type and spacing.
10. **Library and preference persistence.** Preserve picker, restore, changed files and error dismissal. Add a versioned local preferences record with defaults and clamping. Reopen with different window widths and validate dock choices.
11. **Marks.** Add per-book local storage and enable the second tab. Exercise add, remove, restart, jump and invalidation after book changes. No cloud schema change assumed.

## Questions from the first version

- **Panel choices per book or global?** Global. One stored preferences record covers all books.
- **Can a confirmation be corrected?** Only with Undo, for 6 seconds. There is no later way to move the horizon back.
- **Which serif?** The desktop app uses the first installed family of Georgia, Charter, Noto Serif, Liberation Serif, DejaVu Serif and Times New Roman. No font ships with the app.
