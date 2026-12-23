# ui_preview

Preview a portable Blood `ui` app in a browser. The app's own `draw` and `on` run as WebAssembly, so you can click, type and scroll in it from another computer over SSH. With `--watch`, the page reloads when the source changes.

You need `blood` 0.0.19 and Python 3.9 or later. There is nothing else to install.

## Start

On the machine with the code:

```sh
ui_preview/bin/blood-ui-preview serve ./app_ui --watch
```

It prints the command to run on your own computer, for example:

```sh
ssh -N -L 8790:127.0.0.1:8790 you@devbox
```

Then open <http://localhost:8790/>. The server listens on `127.0.0.1` only, so nothing is reachable except through SSH. If you connect with a host alias, use it in place of `you@devbox`.

The first build takes around 10 to 30 seconds. After that, a change shows up in a few seconds. A build error covers the page until the code compiles again. Reloading starts the app from its initial state.

## What the app must provide

A package that depends on `ui`, but not on `ui.app` or anything else that needs an operating system, with these public names in its namespace:

```blood
pub fn State.default() -> State
pub fn draw(s: State, mut v: ui.View<Msg>)
pub fn on(mut s: State, move msg: Msg, mut cmds: ui.Cmds<Msg>)
```

These are the functions `ui.app.run` takes, so a desktop app needs no changes once its UI has its own package. An `on` that takes `move cmds` and returns it also works.

The app can also have any of these. The CLI finds them by name and connects them:

```blood
// Gives the message that focuses the first control, or `.None`. Asked before every frame.
pub fn take_focus_msg(mut s: State) -> Option<Msg>
// Releases what `State.default()` reserved and no destructor frees, when the preview closes.
pub fn drop_state(mut s: State)
// Opens a file picked or dropped in the browser. `false` when it can't be read.
pub fn import_file_bytes(mut s: State, name: [u8], data: [u8]) -> bool
// Whether the app has asked for the browser's file picker since the last call.
pub fn take_file_picker_request(mut s: State) -> bool
```

Without `take_focus_msg`, no control has the keyboard until the first click or Tab.

If your names differ, pass them in full:

```sh
blood-ui-preview serve ./shop --namespace shop.screens \
    --state shop.screens.Model --msg shop.screens.Act \
    --init 'shop.screens.Model {}' --draw shop.screens.view --on shop.screens.update
```

The app doesn't need to depend on `ui_preview`, and `ui_preview` doesn't need to be in the app's workspace or repository.

## Commands

`serve APP_PACKAGE_DIR` builds and serves. `build APP_PACKAGE_DIR --out DIR` writes a static site you can host anywhere, or check in CI.

| Option | Meaning |
|---|---|
| `--port N`, `--host ADDR` | Where to listen. Default `127.0.0.1:8790`; port `0` picks a free one. |
| `--watch` | Rebuild and reload when a `.blood` file, manifest or lock changes. |
| `--once` | Build once and keep serving that build. This is the default. |
| `--window WxH` | Fixed surface size, such as `1100x760`. The default fills the browser window. |
| `--dev` | Unoptimized build. |
| `--blood PATH` | The compiler. Otherwise `$BLOOD`, then `PATH`, then `~/.blood/bin/blood`. |
| `--build-dir DIR` | Scratch directory. Default `.ui_preview_build` in the app's workspace. |

In the page, the Size menu or `?size=390x844` changes the surface size, and `?renderer=2d` turns WebGPU off.

## How it differs from a native window

- **Text is laid out with approximate widths.** `ui.web` counts every character as 7 pt wide at 13 pt. Boxes that hug their text can come out slightly wide or narrow, and wide text such as capitals can stick out of a button. Check final spacing in a native window.
- **Only shapes and text are drawn.** The `ui.web` 0.0.19 host has no painter for icons, images or canvas strokes. The status bar says how many a frame left out.

## How it works

The CLI copies the app and the local packages it uses into the scratch directory, next to a generated package. Your files, `package.lock` and `.blood` store aren't modified, and the versions pinned in your lock are kept. The generated package holds the `@export` functions that `host/window.js` calls, one line each, because exports can't be generic. Their bodies are in `src/ui_preview.blood`:

- `PreviewRuntime<S, Msg>` holds an app's state and its `ui.web.Surface`, with `open`, `step` and `edit`.
- `open`, `close`, `step`, `edit` and twelve `read_*` functions do the same through a `u64` handle.

The CLI rejects a module that imports anything or lacks an export the host needs.

## Tests

```sh
blood check ui_preview && blood test ui_preview
ui_preview/bin/blood-ui-preview build ./app_ui --out /tmp/preview
node ui_preview/tests/host_test.mjs /tmp/preview
```

## Updating the vendored host

**Vendored** from Blood `v0.0.19`, under the license in `host/LICENSE-blood`: `abi.js`, `window.js`, `host.js`, `render.js`, `editor.js` and `trap.js` from `pkg/ui/web/js/`, and `ui.wgsl` from `pkg/ui/linux/shaders.wgsl.inc`. `host/vendor.json` records the package hashes, and the CLI warns when an app locks different ones.

Two of them are changed. Carry these over when you copy newer files:

- `render.js`: `paintRun` draws the lines `text.js` lays out. The original squeezed long text to fit and put wrapped paragraphs on one line. `readRuns` also reads the `RUN_TRIM_CAP` flag.
- `host.js`: `start` takes `wasmUrl`, `data-autostart="false"` stops it from starting by itself, and the stats line counts what isn't drawn. Arrow, Page, Home, End and Space keys reach the app as real keys. The original pressed a control named exactly `Next` or `Prev` instead; `legacyPageButtons: true` or `data-legacy-page-buttons="true"` on the surface brings that back. Enter in a text field reaches the app too, except with a modifier or while an input method is composing.
