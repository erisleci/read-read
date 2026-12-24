# 0009. Draw the header inside the macOS titlebar

- Status: Accepted, backfilled
- Decided: 2026-12-24
- Recorded: 2026-12-24

## Context

On macOS the window buttons sat too close to the reader's header, and double-clicking the header did not zoom or minimize the window.

## Decision

On macOS, `desktop.window_spec` asks for a unified toolbar, so the app draws its header in the titlebar area. The header is 52 pt high instead of 56, which puts its controls level with the window buttons. Whatever sits at the top left leaves 84 pt for those buttons.

A double click on an empty part of a header sets a request in `app_ui`. `desktop/macos/window_actions.m` then follows the system setting `AppleActionOnDoubleClick`: minimize, do nothing, or zoom. Other systems link a stub that does nothing.

## Alternatives

None are recorded.

## Consequences

- `desktop` now compiles Objective-C and links AppKit, Foundation, CoreGraphics and ImageIO on macOS. [ADR 0005](0005-epub-images.md) uses the same setup.
- `HEADER_H` is 52 pt on every platform, although the reason is specific to macOS.
- A new screen or panel that can reach the top left must apply `MACOS_TRAFFIC_LIGHT_INSET` when `State.macos_chrome` is set.

## Sources

- `desktop/src/desktop.blood`, `desktop/package.blood`, `desktop/macos/window_actions.m` and `app_ui/src/layout.blood`
- Development conversation "Reader layout and keyboard fixes", 2026-12-24

## Not recorded

Whether a standard titlebar with more spacing was considered.
