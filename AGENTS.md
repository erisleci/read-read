# read-read

A spoiler-safe EPUB, TXT and Markdown reader in Blood 0.0.19. It ships as a macOS app and also runs as a WebAssembly preview in the browser. [README.md](README.md) covers features and install.

If a rule here blocks the task, say so and ask before breaking it.

## Packages

| Package | Owns | Boundary |
| --- | --- | --- |
| `core/` | Loaders, table of contents, wrapping, the horizon and spoiler-safe context | `caps: []`. No files, clock, network or FFI. |
| `app_ui/` | All UI state, messages and drawing | `caps: []`. Must build to Wasm with 0 imports. |
| `storage/` | SQLite tables and row checks | No UI. |
| `desktop/` | Window, file picker, session load and save, updater, native code | The only package with C or Objective-C. |
| `ai/` | AI provider client: requests, HTTPS, streaming | Shared by `desktop` and `sync_srv`. `core` and `app_ui` must not depend on it. |
| `sync_srv/` | Server scaffold and a provider probe | Uses `ai` for all provider calls. |
| `ui_preview/` | Wasm shim, preview server, browser host | `host/` is vendored from Blood with local changes. Read [ui_preview/README.md](ui_preview/README.md) before touching it. |

- When `app_ui` needs the outside world, it sets state or a request flag and `desktop` acts on it. The updater and the file picker both work this way. Do not add a capability to `core` or `app_ui` to get around this. See [ADR 0001](docs/adr/0001-pure-core-and-ui.md).
- A new native function needs its symbol in `desktop/package.blood`, the implementation in `desktop/macos/`, and a stub with the same signature in `desktop/stub/`, listed for Linux and Windows. CI builds on Linux, so a missing stub passes on a Mac and fails there.
- `.blood/`, `.ui_preview_build/` and `dist/` are ignored by Git. The first two hold copies of dependencies and of this repo's own source, so exclude them from `find` and `grep -r`, and never edit them. Any `AGENTS.md` inside them belongs to a dependency.

## Commands

Run these from the repo root. `blood` is often missing from an agent's `PATH`.

```sh
export PATH="$HOME/.blood/bin:$PATH"
blood --version                              # must be 0.0.19
blood pkg fetch                              # once per clone

blood check
blood lint core storage ai app_ui desktop ui_preview sync_srv   # expect 0 findings
blood test                                   # everything

blood test core                              # one package
blood test core/src/toc_tests.blood          # one file
blood test storage -k "bookmark"             # by test name
```

The preview build needs `wasm-ld` (`brew install lld`) and the host tests need Node 22:

```sh
out="$(mktemp -d)"
./ui_preview/bin/blood-ui-preview build ./app_ui --out "$out"
node ui_preview/tests/host_test.mjs "$out"
```

While working, run the tests of the package you changed. Before you hand back, run `check`, `lint` and the full `test`. Also run the preview build and host tests if you changed `core`, `app_ui` or `ui_preview`, because `blood check` does not catch a Wasm import. If you changed `desktop`, build it as shown below.

If a test run says `refused` and `superseded`, a source file changed during the run. Run it again before you treat it as a failure.

A new package goes in `workspace.blood` and in the lint list here, in `README.md` and in both workflows.

Look up the language instead of guessing. `blood guide list` names the topics, and `traps`, `style`, `testing` and `ownership` help most. `blood show --callers SYMBOL` finds callers.

## Running the app

Without `--db`, the app opens the user's real library. Always pass a temporary one:

```sh
dir="$(mktemp -d)"
blood build desktop -o "$dir/read-read"
"$dir/read-read" --db "$dir/library.db" --no-update-check path/to/book.epub
```

- `--db` does not move the updater's state file, so `--no-update-check` is needed too.
- Unset `OPENAI_API_KEY` and `GEMINI_API_KEY` first, so a test question cannot send book text to a provider or cost money.
- Never run `--update`. It replaces the installed app.
- Build outside `dist/`, which may hold files the user is keeping.
- The preview measures text approximately and does not draw images or icons. Check spacing and figures in the native window.

## Invariants

**The horizon moves only when the reader confirms.** It marks how far the reader has read, and everything after it is a spoiler. [ADR 0002](docs/adr/0002-explicit-spoiler-horizon.md) has the full rule.

- `commit_horizon` in `app_ui/src/update.blood` is the only place it moves forward. Undo is the only way back. Turning pages, jumping, scrubbing, bookmarks and asking questions never move it.
- A confirmation names the page as it was drawn. Anything new that changes where a page breaks must feed `LayoutKey.signature` in `app_ui/src/paginate.blood`, or a reader can confirm text they never saw.
- Book text reaches an assistant only through `core.build_spoiler_safe_context`. This includes selections, chapter titles and anything added to a prompt later.
- Each `Exchange` stores the horizon it was asked with, and stays hidden while the current horizon is behind that.

**Positions are byte offsets into parsed paragraphs.** Horizons, bookmarks and chat rows all store them. See [ADR 0003](docs/adr/0003-byte-positions-and-book-identity.md).

- Splitting, merging, trimming or inserting paragraphs in a loader moves saved positions in books people already have. Treat it as a data format change.
- For such a change, raise `PARSER_VERSION` in `core/src/core.blood` and the matching default in `ReadingHorizon.parser_version`. The default is a separate literal, and if you miss it every new confirmation is invalid. Raising the version discards saved horizons, so ask the user first.
- `Chapter.paragraphs` holds plain text only. Formatting lives beside it in `images`, `headings`, `styles` and `blocks`, which point back by paragraph index. A step that adds, drops or reorders paragraphs must remap all four.
- Keep offsets on UTF-8 boundaries with `floor_char_boundary`.

**Saved data that cannot be read is reported, never overwritten.** `CREATE TABLE IF NOT EXISTS` does not change an existing table, so a new column needs an upgrade step like `upgrade_chat` in `storage/src/storage.blood`, and a test that opens a database with the old schema.

**Books are untrusted input.** Loaders cap sizes and counts. Give any new parsing a limit and a test for a file that exceeds it.

## Code and tests

- There is no formatter, and `blood fmt` fails. Match the file you are in: 4 spaces, one-line bodies for short functions, `priv` on anything the package does not export.
- Use `///` to say what an item promises. Use `//` only for a reason the code cannot show. Do not describe the change you just made.
- Handle a failure or return it. Discard a result with `let _ =` only when nothing can be done about it.
- Tests are `test "a sentence about behavior"` blocks in the package's existing test file. Check for existing coverage and reuse that file's helpers.
- A bug fix gets a test that failed before the fix.
- Test UI by sending input to a headless `ui.Scene`, as `app_ui/src/tests.blood` does. Test persistence by closing the store and opening it again.
- Tests that touch disk use a temporary directory and remove it. No test may contact a real server or use a real API key. A fake server on `127.0.0.1` is fine.
- When you change what the assistant can see, plant a sentinel string after the horizon and assert that it never appears.

## Decisions and docs

Read the ADRs that cover an area before you change it. The index is in [docs/adr/README.md](docs/adr/README.md), along with the numbering and format.

Write an ADR when a change moves a package boundary, adds a capability or dependency, changes what the companion may see, changes stored data or the meaning of a position, or reverses an earlier ADR or the reader spec. Also write one when you pick between workable options for a reason the code cannot show. Bug fixes, refactors and small visual changes do not need one. To change an accepted decision, write a new ADR that supersedes it.

Update `README.md` when a command, flag, data location or supported format changes. Update [the reader spec](docs/design/reader-ui/SPEC.md) when the reader's design changes.

## Git and approval

- The checkout may hold uncommitted work from the user or another agent. Run `git status` first, and leave changes you did not make alone. Never stash, reset, checkout or clean over them.
- Commit subjects are plain imperative sentences with no `feat:` prefix, such as `Make Moonrise the default theme and add Twilight`. When a body is needed, it explains the behavior and the reason.

Ask the user before you:

- commit, push or open a pull request
- push a `v*` tag or run the release workflow, since both can publish to users
- add or update a dependency, a capability or the Blood version, which is also pinned in both workflows and `ui_preview/host/vendor.json`
- raise `PARSER_VERSION`, or drop or rewrite saved data
- call a live AI provider, including `sync_srv --probe-tls`

For an approved release, change `core.version()` and `APP_VERSION` in `desktop/src/updater.blood` together. The tag must match both.
