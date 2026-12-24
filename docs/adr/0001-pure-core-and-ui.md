# 0001. Keep `core` and `app_ui` free of capabilities and Wasm imports

- Status: Accepted, backfilled
- Decided: 2026-12-23
- Recorded: 2026-12-24

## Context

The same reader runs as a native desktop app and as a browser preview. The preview's Wasm module gets no host functions, so any file, clock or network access in shared code would break it.

## Decision

`core/` and `app_ui/` declare `caps: []` in their `package.blood`. `core` parses books, wraps text and builds the companion's context. `app_ui` holds state, handles messages and draws.

Host work goes through state. `app_ui` sets a request such as `pending_open_picker` or `pending_titlebar_double_click`. `desktop/` polls it, does the native work and writes the result back. The preview passes imported file bytes to `app_ui.import_file_bytes`.

`blood-ui-preview` refuses to build a module that has any import, and CI runs that build.

## Alternatives

None are recorded.

## Consequences

- Book loading, spoiler rules and layout can be tested without a window, a disk or a network.
- Each native feature needs a request in `app_ui` and a handler in `desktop`. [ADR 0005](0005-epub-images.md) and [ADR 0009](0009-macos-unified-titlebar.md) both work this way.
- The preview can lack a native feature, so `app_ui` must draw something sensible without it. Image placeholders are one case.
- `app_ui` depends on the `ui` package with `allow_ffi: true`. The guarantee is therefore "no capabilities and no Wasm imports", not "no FFI anywhere in the dependency tree".

## Sources

- `core/package.blood`, `app_ui/package.blood` and `.github/workflows/ci.yml`
- `ui_preview/README.md` and `ui_preview/bin/blood-ui-preview`
- Commits `7e4cdfc` (workspace), `fd456c7` (browser preview) and `122cbe5` (opening books in the preview)

## Not recorded

The preview explains the zero-import rule. No source says whether testability or security was also a reason for empty capability lists.
