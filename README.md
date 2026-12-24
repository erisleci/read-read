<img src="assets/icon.svg" width="64" height="64" alt="read-read icon">

# read-read

A calm, spoiler-safe desktop and browser ebook reader written in [Blood](https://github.com/anomalyco/blood) `0.0.19`.

`read-read` tracks two distinct places in every book: **where you are currently browsing** (shown as a circle on the rail) and your **confirmed reading horizon** (marked with a copper diamond `◆`). Browsing ahead, jumping through the table of contents, or adding bookmarks never moves your horizon — only explicitly confirming a page moves it, so companion questions and recaps stay strictly spoiler-safe.

## Features

- **Book formats**: DRM-free **EPUB** (EPUB 3 `nav` and EPUB 2 `toc.ncx` nested table-of-contents trees) plus **TXT** and **Markdown** (`.txt`, `.md`, `.markdown`).
- **Rich EPUB pages**: Images and inline SVG drawings, section headings and subtitles, italic, bold and code text, callout boxes, block quotes and definition lists. Markdown files get heading levels and fenced code blocks.
- **Three-pane responsive reader UI**: Collapsible **Contents & Marks** sidebar, centered paginated reading column, and collapsible **Companion** panel that dock or adapt cleanly into overlays at narrow widths.
- **Controls that stay out of the way**: Moving the pointer shows the reader controls, and they hide after 3 seconds without movement. Arrow keys, Page Up, Page Down and Space turn pages.
- **Typography & themes**: Six reading themes (**Moonrise** default, **Twilight**, **Light**, **Sepia**, **Soft Dark**, **Black**) and a live **`Aa` settings popover** with **Serif / Sans / Mono** typefaces, 13–28 pt text size slider, line spacing, and column width controls.
- **Spoiler-safe reading horizon**:
  - Explicit **Mark read** confirmation with a **6-second Undo toast**.
  - **Skipped pages Catch-Up modal** whenever confirming a page would leap over unread text.
  - Floating **selection action pill** (`Ask`, `Define`, `Who is it?`) that withholds selections crossing past your confirmed horizon.
- **AI companion**: Ask about what you have read, and get a streamed reply from OpenAI or Google Gemini with your own API key. It is off until you choose a provider. See [AI companion](#ai-companion).
- **Navigation & Marks**: Interactive byte-weighted whole-book **scrubber** with chapter ticks and horizon diamond, jump-back history, and per-book **Marks** (bookmarks).
- **Library & local persistence**: Upgraded **Library** grid with deterministic typographic bookcloth covers, search/sort (`Recent`, `Title`, `Author`), book removal, and local SQLite persistence (`bsqlite`) for books, reading progress, confirmed horizons, bookmarks, reading preferences, and companion chat history.
- **100% Wasm-pure core & UI**: `core/` and `app_ui/` declare `caps: []` and compile to WebAssembly with **0 Wasm imports**, powering an instant browser preview alongside the native desktop app.

### Limits

- Book files can be up to 64 MiB, with up to 32 MiB of text. TXT and Markdown files must be UTF-8.
- PDF files and DRM-protected EPUBs do not open.
- Only the macOS app draws images. The browser preview and the Linux and Windows builds show a card with the image's alt text.
- The reader keeps up to 512 images per book, 16 MiB each and 48 MiB in total, and skips the rest.
- Code listings lose their line breaks and indentation. Inline Markdown such as `*emphasis*` is shown as typed.

---

## Installing on macOS

Prebuilt native **Apple Silicon (`arm64`, macOS 15+)** releases are published on [GitHub Releases](https://github.com/erisleci/read-read/releases).

1. Download **`read-read-vX.Y.Z-macos-arm64.dmg`** (or `.zip`) from the [latest release](https://github.com/erisleci/read-read/releases/latest) and verify its SHA-256 against `SHA256SUMS.txt`.
2. Open the `.dmg` and drag **`read-read.app`** into **`/Applications`**.
3. **First launch (ad-hoc signed builds)**: Releases are currently ad-hoc signed rather than Apple Developer ID notarized. On macOS 15 Sequoia, when Gatekeeper blocks the first launch:
   - Attempt to open **`read-read.app`**, click **Done** on the warning dialog, then open **System Settings → Privacy & Security**, scroll to **Security**, and click **Open Anyway** next to `read-read.app`.
   - Alternatively, if you have already verified `SHA256SUMS.txt` and want to clear quarantine from Terminal: `xattr -dr com.apple.quarantine /Applications/read-read.app`.

Open `.epub`, `.txt`, or `.md` files via **Library → Open book** or pass file paths on the command line:

```sh
/Applications/read-read.app/Contents/MacOS/read-read ~/Books/my-book.epub
```

### Local Data Location

Library data (SQLite database and preferences) is stored outside `read-read.app` with this precedence:

1. `--db <path>` CLI flag (when provided)
2. `$XDG_DATA_HOME/read-read/read-read.db` (when `XDG_DATA_HOME` is set)
3. `$HOME/.local/share/read-read/read-read.db` (on Linux, or on macOS if that file already exists)
4. `$HOME/Library/Application Support/read-read/read-read.db` (default on macOS)

---

## AI Companion

Open **Settings** from the macOS app menu, with `Cmd`+`,` (`Ctrl`+`,` elsewhere), or from the Library. Under **AI companion**, choose a provider and save its API key. On macOS the key is kept in your Keychain. macOS may ask you to allow access again after an update.

A question sends the provider the book's title, how far you have read, up to 6,000 bytes of the text just before your horizon, and any passage you selected and have already read. The panel names who receives it. Nothing is sent while the companion is off.

Environment variables replace those settings, and are the only way to add a key on Linux and Windows:

| Variable | Value |
| --- | --- |
| `READ_READ_AI_PROVIDER` | `openai` or `gemini`. The other variables have no effect without it. |
| `OPENAI_API_KEY`, `GEMINI_API_KEY` | The key for that provider |
| `OPENAI_MODEL`, `GEMINI_MODEL` | The model, if not the default |
| `READ_READ_AI_BASE_URL` | Another server that speaks the same protocol. It must use HTTPS unless it is on this computer. |

## Automatic Updates

The macOS desktop app includes a built-in, non-blocking auto-updater backed by GitHub Releases (`erisleci/read-read`):

- **Background checks**: On startup, `read-read` runs a rate-limited (every 6 hours), non-blocking HTTPS check against `latest.json` without delaying launch or showing errors when offline. Rate-limit state is stored in a dedicated updater state directory (`~/Library/Application Support/read-read/updater/` on macOS), separate from your library database.
- **Manual check**: Click **Check for updates** in the **Library** view, or run from Terminal:

  ```sh
  /Applications/read-read.app/Contents/MacOS/read-read --check-update
  /Applications/read-read.app/Contents/MacOS/read-read --update
  ```

- **Verified one-click install & relaunch**: When a newer semantic version is available, a non-intrusive update banner offers **Update to vX.Y.Z** / **Dismiss**. Installing an update:
  1. Enforces a strict HTTPS host/path allowlist bound to `github.com/erisleci/read-read/releases/` (and GitHub's official release asset CDNs on redirects) and validates that `latest.json` and `SHA256SUMS.txt` agree on the exact tag, filename, and digest.
  2. Downloads the `.zip` archive into a private `0700` staging directory and verifies its **SHA-256** digest via both Blood's `Sha256` and macOS `/usr/bin/shasum -a 256` before extracting anything.
  3. Preflights the ZIP central directory (entry count, expanded-size caps, bundle path containment, zero symlinks), extracts with `/usr/bin/ditto`, parses `Contents/Info.plist` XML (`CFBundleIdentifier`, `CFBundleExecutable`, `CFBundleShortVersionString`, `ReadReadVersion`), checks Mach-O executable permissions/header, and runs `codesign --verify --deep --strict`.
  4. Refuses to proceed if your active database resides inside the `.app` bundle, swaps `read-read.app` atomically via macOS `renamex_np(..., RENAME_SWAP)` while retaining the previous bundle until the updated version starts cleanly, flushes SQLite, and relaunches preserving `--db` and `--no-update-check`.
- **Trust note**: Automatic updates verify HTTPS transport and SHA-256 integrity against GitHub Releases; builds are currently ad-hoc signed (not yet Apple Developer ID notarized).
- **Opting out**: Pass `--no-update-check` on the command line or set `READ_READ_NO_UPDATE_CHECK=1` in your environment.

---

## Browser Preview (WebAssembly)

Because `core/` and `app_ui/` compile to zero-import WebAssembly, you can run and live-reload the UI in any browser (including importing local `.epub`, `.txt`, and `.md` files right in the browser):

```sh
./ui_preview/bin/blood-ui-preview serve ./app_ui --port 8790 --watch
```

Then open <http://127.0.0.1:8790/> (or forward port `8790` over SSH). See [ui_preview/README.md](ui_preview/README.md) for all preview options.

---

## Development & Testing

### Prerequisites

- **Blood `0.0.19`** (`blood --version` -> `blood 0.0.19`, downloads at [anomalyco/blood releases](https://github.com/anomalyco/blood/releases/tag/v0.0.19))
- **`wasm-ld`** (`lld` package on Linux, or `brew install lld` on macOS) for building the WebAssembly preview
- **Xcode Command Line Tools** on macOS (for native linking, `swift`, `iconutil`, `codesign`, `ditto`, `hdiutil`)
- **Python 3.9+** and **Node.js 22+** (for `blood-ui-preview` and browser host tests)

### Common Commands

```sh
# Fetch locked Blood packages (once after cloning)
blood pkg fetch

# Typecheck the full workspace
blood check

# Lint all 7 workspace packages (expected: 0 findings)
blood lint core storage ai app_ui desktop ui_preview sync_srv

# Run all unit & integration tests
blood test

# Build the native desktop binary
blood build desktop --release -o dist/read-read

# Build the Wasm browser preview (asserts 0 Wasm imports) and run host tests
./ui_preview/bin/blood-ui-preview build ./app_ui --out /tmp/read-read-preview
node ui_preview/tests/host_test.mjs /tmp/read-read-preview
```

### Packaging a macOS Release Locally

On an Apple Silicon Mac (macOS 15+):

```sh
blood build desktop --release -o dist/read-read
scripts/package-macos.sh dist/read-read 0.1.0 dist erisleci/read-read
```

Or push a tag matching `v*` (or trigger **Release macOS** via GitHub Actions `workflow_dispatch`) to build, verify, package, and publish `.dmg`, `.zip`, `SHA256SUMS.txt`, and `latest.json` automatically to GitHub Releases.

---

## Repository Layout

| Path | Description |
| --- | --- |
| `core/` | 100% pure (`caps: []`) EPUB/TXT/Markdown loaders, nested TOC tree, image extraction, text wrapping, and spoiler-safe horizon/context engine |
| `storage/` | Local SQLite persistence (`bsqlite`) for books, progress, confirmed horizons, chat history, preferences, and bookmarks |
| `app_ui/` | 100% Wasm-pure (`caps: []`, 0 imports) 3-pane reader UI, Library view, themes, typography, Marks, and pure update banner state |
| `desktop/` | Native desktop runner, SQLite session hydration/flushing, native file picker, macOS image decoding and titlebar actions, CLI flags, and HTTPS SHA-256 macOS auto-updater |
| `ai/` | Streaming HTTPS client for OpenAI and Gemini, shared by `desktop/` and `sync_srv/` |
| `ui_preview/` | Zero-dependency Wasm build shim, browser preview server (`blood-ui-preview`), and Node host test suite |
| `sync_srv/` | Sync server scaffolding and a provider connection probe |
| `scripts/` | macOS `.app` / `.zip` / `.dmg` / `SHA256SUMS.txt` / `latest.json` release packaging script |
| `.github/workflows/` | CI (`ci.yml`) and macOS Apple Silicon release (`release.yml`) workflows |
| `docs/design/reader-ui/` | [Reader UI design specification](docs/design/reader-ui/SPEC.md) and interactive mockup |
| `docs/adr/` | [Architecture decision records](docs/adr/README.md): what was decided, why, and what follows from it |
