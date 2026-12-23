# Reader UI · Blood 0.0.19

## Walkthrough

Open [mockup.html](mockup.html) offline. Start in chapter four of an original short story. The **circle** tracks the passage on screen. The **copper diamond** ends the text the companion may use. Only an explicit confirmation moves that diamond.

- [1440 × 900 · Light](reader.png) shows both panels. Select a word with a double click, a long press or a drag. Try the text on either side of the diamond.
- [1100 × 760 · Soft Dark](companion.png) shows the empty companion. Append `?empty&theme=Soft%20Dark` to start there. [Black](selection.png) shows the selection tools and conversation.
- [390 × 844 · Sepia](mobile.png) starts with the page alone. Tap the middle to hide or reveal controls. Open the menu for Contents, Marks and Library. Use the star for the companion.

The prototype measures system fonts locally. All state lasts until reload. Replies are illustrative and local. Open book accepts small TXT/MD files up to 64,000 bytes as a single plain chapter. Keep the existing desktop and preview loaders, including EPUB, in production. The mockup starts with panels open at their docking widths to expose the design. For ordinary reading, restore the saved preference, initially both closed.

## Layout and rationale

All dimensions are logical pt, represented by CSS px at 1×. Settle the panel layout **before** wrapping. Use a horizontal root with full-height panels. Center the title, text and scrubber within the remaining reader.

| Window | Contents / Marks | Companion | Behaviour |
| --- | --- | --- | --- |
| ≥1180 | 280 | 340 | Both may dock. Center ≥560. |
| 900–1179 | 280 | 340 | Last opened wins. |
| 840–899 | 280 | Full sheet | Only the left fits beside 560. |
| <840 | Full sheet | Full sheet | One at a time. Close or choose a destination to read. |

On resize keep the most recently used panel if both no longer fit. Sheets cover the viewport, block background input and restore focus on close. Still compute the covered reader at full width so the page-end action has an exact target. Use independent scrolling lists, fixed panel heads, a pinned composer and a scrollable whole sheet when the keyboard leaves little height.

- Reserve 56 for the header and 64 for the footer, increasing the footer to 82 below 840. This gives controls room for touch, separates the two progress markers vertically and keeps a single toolbar row. Calm mode hides the controls and rail, leaving page count and book percentage. Keep their boxes. Hover or focus on live controls temporarily reveals them. The center toggle is persistent. No automatic timeout while reading.
- Set column width to the lesser of 26/31/37 × type size and available center minus 108. Below 600 subtract 44 instead and move the two 44-wide edge controls into the footer corners, clear of the prose. Show a width-limit hint in Aa when constrained. Use 24 vertical page padding, 12 below 840, 6 for heights ≤610. Reserve opener height 130/94/70 respectively on page one only. Measure unusually long chapter headings and grow the opener or truncate to two lines with the full name in Contents. Allow vertical overflow scrolling when even one line cannot fit.
- Begin at 19 pt Serif, Medium, Normal. The measured 589 pt column fits about 60–70 characters in this sample, with more generous line spacing than the suggested 18 pt. Left align, one run per line. Paragraph gap 22. Move a paragraph to the next page if only its first of several lines would fit. At a paragraph end use that existing gap for the horizon rule. At page end or within a line use a 2 pt caret and small diamond at the exact byte. Neither changes the budget.
- Keep the flat chapter list until the EPUB loader exposes a navigation tree. Prototype Marks as simple saved places to make the tab useful immediately. Defer notes, highlights, search, time estimates, rich text, continuous scroll and spreads. Pages is the sole mode for now. Add a mode selector only when the alternative works. Consider spreads when center ≥1010. No page-turn animation in this release.

## Tokens

Hex sRGB, opaque. Accent colors controls and browsing. Copper always denotes the confirmed boundary or a withheld passage. Distinct labels, shapes and ticks keep status legible without color.

| Theme | Paper | Panel | Ink | Quiet | Rule | Hover | Selected | Accent | On accent | Copper | Text selection |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Light | FCFBF7 | F5F4EE | 232923 | 58615B | D9DCD3 | E9ECE5 | DCEBE5 | 17594F | FFFFFF | 934821 | F1D7A7 |
| Sepia | F6EBD3 | F0E3C7 | 422E20 | 67533E | D7C5A4 | EBDBBB | E6D5B0 | 434C28 | FFF8E7 | 803719 | EBC68E |
| Soft Dark | 1E2222 | 232929 | E5E3D9 | B5BEB7 | 3D4745 | 2D3635 | 303F3D | 9ADBC6 | 142E29 | F6B183 | 614629 |
| Black | 000000 | 0B0B0B | D3D0C9 | A39F99 | 353535 | 191919 | 242424 | B1DBC9 | 141414 | EAAE7D | 503E24 |

The warm starting palette now pairs cool green controls with copper so browsing and confirmation read differently. Calculated minimum contrast of ink, quiet, accent and copper over paper, panel, hover and selected is 5.21, 5.03, 5.78 and 5.90 to 1 respectively by theme. Ink on text selection ≥6.63 and primary labels ≥8.14 to 1. Keep disabled text opaque. Rules are decorative.

| Role | Token |
| --- | --- |
| Prose | Serif / Sans / Mono, 13–28 in steps of 1, line height 1.38 / 1.62 / 1.88 × size |
| Chapter | Serif regular 36, compact 28, short window 24. Chapter number 11 semibold with two 32 × 1 rules. Use plain capitals if tracking is unavailable. |
| Interface | System sans 14/21, panel head 15 semibold, labels 13, metadata 12, reader title 16 serif. Limit truncation to chrome. |
| Geometry | Gaps 4, 8, 12, 16, 22, 24, 32. Radius 2 for highlighting, 7 buttons, 10 field, 12 overlays and question, half-height chips. Hairlines 1. |
| Motion | 150 ms opacity for chrome, instant layout and page turns. Snap all changes under reduced motion. Never fade focus. |

## Controls and Blood mapping

Extend `Look.of` in `app_ui/src/look.blood` with theme and type tokens. Intern `ui.Style` once per draw. Compose `v.row`, `v.col`, `v.stack`, `v.spacer`, `v.rect` and `v.text_box` with fixed line heights. Reuse `wrapped_block` for variable labels. Give controls explicit widths where the preview's approximate text measurement could clip. No images, canvas strokes or icon painter. Build the decorative cover from a spine, rounded rectangle sun and five short rules. Use text glyphs with words as fallback for missing glyphs.

| Component | Input and states | Primitive and binding |
| --- | --- | --- |
| Shared controls | Rest clear, hover wash, pressed selected fill, selected adds accent and weight or underline. Primary uses accent/on accent and a hover outline. Focus 2 pt accent with 2 gap, inverse on toolbar. Disabled has quiet label, no activation or tab stop. Hits ≥36 desktop, about 44 compact. | `v.button_box`, `hover_bg`, `pressed_bg`, `focus_for`. For custom rows attach `on_click` immediately inside the open row before descendants. For disabled use a styled box with `v.describe(ui.DISABLED, "")` and no route. Remove the existing disabled-to-DismissNotice fallback. |
| Header and edges | Menu, clipped centered title, Aa, Ask. Controls toggle, × closes. Omit unavailable direction at book ends. Center click or Enter on page toggles chrome. | Equal flexible side slots. Keep interactive hit boxes for `hover_within`, including calm mode. Reveal on focus before activation. Use stable IDs `reader/prev` and `reader/next`. |
| Contents and Marks | Highlight current row and dot. Tick only complete chapters. Put the labeled horizon rule immediately below its row with paragraph number and “part” for partial text. Chapter tap jumps to its start. Marks add/remove the anchored place and jump by excerpt. | Replace `Screen.Chapters` with a panel, `v.scroll` keyed by book and tab, `row_ix` per item. Keep the current item visible on open. Marks never confirm reading. |
| Footer | Chapter, local page/total, whole-book %, Back after jumps. Drag or tap track to preview chapter and percent. Commit once on release. Cancel restores original. Keyboard arrows step, Home/End reach limits. | Custom `stack` with 3 pt rail, 2 × 7 chapter ticks, 15 pt round thumb and diamond below. Use `on_drag` with clamped (x − rect.x)/width, `on_key` on focus owner. Keep byte math in u64. Announce both positions. |
| Aa | Live size slider, ± disabled at limits, named swatches and single-choice type, leading and measure. Escape, outside press or × closes and restores focus. Consume outside press. | Top-right overlay, width 354 or viewport minus 24 on phones, scroll inside. Use the full-viewport backdrop pattern in `kit/popover.blood`, `Style.overlay` and `blocks_input`. Use `ui.kit.slider` or its snap/ratio helpers for 13–28. Kit surfaces are themed light/dark. Prefer custom fills for all four themes until rendered parity is verified. |
| Selection | Drag or hold selects. Floating actions Ask, Define, Who is it?, Clear. Beyond horizon show Withheld and Clear with a route to the companion. Escape or blank tap clears. | Keep `reader_line` highlight rectangles under glyphs. Place a nonmodal stack in front of the page, clamped above the first selected run or below if needed. Only toolbar buttons capture clicks. Remove `sel_h` and all marker-dependent heights. |
| Companion | Empty prompt, per-book conversation, optional safe quote above composer. Recap uses confirmed context. Define without selection explains selection. Disable Send for blank entry. Enter submits. Disable mark when already covered or empty. | Pinned horizon and action above `v.scroll`, composer below. Reuse `v.field`, focused `on_key(.Enter,…)`, `Exchange` and existing actions. Show newest reply in view. Fall back to existing newest-first log if scroll-to-end is unavailable. |
| Library | Menu → Library. Reader returns, Open book uses existing picker. Whole row opens or resumes, showing both current place and validated horizon. | Keep `Screen.Library`, `SelectBook`, `RequestOpenBook`, loading/error notices and disk revalidation. Use a centered scroll column ≤820. Show unvalidated entries as Saved until checked. Keep empty and error states actionable. |

### Position and safety contract

1. Make `current_pos: core.ReadingPos` canonical. Remove `page`, `page_from_para` and redundant chapter state after migration. Extend `PageSlice` with first and last visible text boundaries from `WrappedLine.start_byte/end_byte`. Resolve the last page whose start ≤ the clamped UTF-8 anchor. At a break space use the preceding page. Next/previous commits the target first byte, including the previous chapter's last page. Derive these destinations while wrapping in draw, pass actual positions in messages. Layout and selection alone never dirty reading progress.
2. During a selection prioritize its first byte on reflow. Keep a transient display anchor if clearing would otherwise snap the reader back. Preserve the original saved position until navigation. A selection longer than the new page retains its full single-paragraph range, painting the visible intersection. No reflow on hover, selection, notice or horizon change. Use an overlay for notices.
3. Prefix-sum `Chapter.byte_len()` with one interchapter separator. Add `Chapter.offset_of`, divide by total, floor percent. Invert via prefix lookup, `Chapter.locate` and `floor_char_boundary`. Handle empty books and zero length without division. Back pops exact source positions from chapter, mark and scrub jumps. Turns do not push. Reset on book change. Percentage describes location, independent of type settings and completion.
4. Only **Mark read to end of this page** advances the horizon. Use the last rendered line's exclusive end, even inside a paragraph. Show a second confirmation if there is intervening unread content beyond whitespace. Name the destination and warn that all skipped text becomes available. Reject stale actions after a book or page change. Never regress through this action. Construct via `core.ReadingHorizon.at`, update progress dirty flags and sync normally. An invalid restored horizon exposes nothing. Retire paragraph and chapter shortcuts from the reader surface.
5. At send time call `core.build_spoiler_safe_context` with `CONTEXT_BYTES`. Withhold the **entire** crossing selection to avoid misleading partial definitions, even though core can clip it. Never interpolate raw selection or browsed chapter titles into prompts, exchange labels, logs or history. Keep questions user-authored. Scope history and draft to the active book. A validated position restricts supplied context, not a guarantee about future model knowledge.

### Gestures and keyboard routing

Use a single page hit plane. Attach `v.on_input` **after closing** its stack, never on a scroll. Handle primary Down with `.Send` to capture, convert relative x/y to line then `core.hit_test_line_x` with the same metrics used for wrapping. Move ≥5 pt starts word-snapped selection, clamped to the starting paragraph. A 450 ms hold via `cmds.after` or double click selects a word. Cancel stale timers with a gesture token. Delay single taps on words until double-click disambiguation (300 ms in HTML, match the toolkit's 400 ms click count if using it). Blank regions and explicit buttons respond immediately. Left/right 37% turn, middle 26% toggles controls. Cancel on blur and pointer cancellation.

**Verify in native Scene and Wasm before removing the original navigation row.** Key order is focused `on_key`, focused `on_input`, scope/window `key`, toolkit defaults. A parent cannot assume it receives a descendant's key. Give the page a focusable owner, focus it with `cmds.focus` on entry and after navigation. Handle Left/Right, PageUp/Down and Space/Shift+Space only there. Use focus-owned bindings for edge controls. Pass other keys through. Leave controls, sliders, tabs, sheets, IME and question editing alone. If the stack cannot own startup focus, use a focusable page control with `on_key` bindings and test the same routing. Never bind unconditional window paging. Tab reaches all actions. Shift+arrows on the page starts or adjusts a selection, Enter moves to its actions. Escape unwinds the top overlay first. Return focus to the opener.

In `ui_preview/host/host.js` replace the exact Next/Prev name search with one delivery of real key events. Map Left 63234, Right 63235, PageUp 63276, PageDown 63277, Space 32, Shift flag 2. Coordinate the access-container and window listeners with `defaultPrevented`. Preserve editable-target, composition, external control and modifier guards. Test both bare surface and focused controls. Migrate `bar/nav/next`, `prev`, Chapters and reader paths in headless and host tests in the PR changing each path.

### State and messages

Proposed names in `app_ui.blood` and `update.blood`. Retain existing library, question and history plumbing.

| State additions | Messages and effect |
| --- | --- |
| `display_anchor?: ReadingPos`, `back: Vec<ReadingPos>`, `scrub_preview?: ReadingPos` | Replace index-based GoPage with `Navigate { pos, kind }` for Turn or Jump. `JumpBack`, `PreviewScrub`, `CancelScrub`. |
| `nav_open`, existing `panel_open`, `last_panel`, `nav_tab`, `chrome_visible`, `settings_open` | `ToggleNav`, `TogglePanel`, `ChooseTab`, `ToggleChrome`, `ToggleSettings`, `DismissOverlay`. Compute effective docks from viewport. |
| `theme`, `face`, existing `font_pt`, `leading`, `measure`, `prefs_dirty` | `SetTheme`, `SetFace`, `SetSize`, `SetLeading`, `SetMeasure`. Store preferences locally independent of reading sync. |
| `gesture?` with origin, word, token and phase, existing `selection` and `anchor` | `PointerDown/Move/Up/Cancel`, `HoldElapsed`, `TapElapsed`, `ClearSelection`, `AskSelection`. Keep Define, WhoIs and Recap. |
| `pending_confirmation?: { book_id, start, end }`, per-book `marks: Vec<ReadingPos>` | `MarkPage { book_id, start, end }`, `ConfirmSkipped`, `CancelConfirm`, `ToggleMark`. Validate book identity, parser version and offsets before reuse. |

## Small PR sequence

Each step keeps the preview build import-free. Run affected Blood suites and preview host tests. Require visual checks of both native and Wasm before shipping.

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

## Decisions to confirm

- Should reopening a book restore its panel choices per book or use one global desktop preference? This design assumes global display settings.
- Is forward-only confirmation sufficient, or should a separate reviewed workflow allow correction of an accidental confirmation and handle prior conversations?
- Which serif can ship on all target systems with stable metrics? Georgia is a local mockup choice only.

