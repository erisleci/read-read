# 0100. Answer companion questions with the provider the reader chooses

- Status: Accepted
- Decided: 2026-12-24
- Changed by: [ADR 0010](0010-settings-screen-and-keychain.md), which adds a settings screen and keeps keys in the Keychain

## Context

The companion panel answered from a canned function in `app_ui`. A tested streaming client for OpenAI and Gemini existed, but only inside `sync_srv`. `app_ui` and `core` must stay free of capabilities, because the browser preview is built from them with no Wasm imports. Book text may reach a provider only after the reader has chosen one, and never text past the confirmed horizon.

## Decision

**A shared `ai` package.** The client, protocol and SSE code moved from `sync_srv` to `ai`. `sync_srv` and `desktop` depend on it. It gained cancellation, a base URL override and typed failures. A reply now counts as complete only if the provider said it finished normally. For Gemini that means a `finishReason` of `STOP`. End of file is no longer enough.

**`app_ui` decides what is sent, and the host sends it.** `app_ui` builds a `ReplyRequest` from `core.build_spoiler_safe_context` and holds one `LiveReply` for the open book. A host takes the request, adds text by reply id, and finishes or fails it. The state ignores any id it is not waiting for. Opening another book drops the live reply, so late text has nowhere to go. A reply enters the history, and so the database, only when it is complete.

**What a request holds.** It holds the book title, the chapter and paragraph number of the horizon, up to 6,000 bytes of text ending at the horizon, a selection if all of it has been read, and the question. It leaves out chapter titles and earlier exchanges. If nothing is confirmed, or if Define or Who is it? concerns a withheld passage, the panel explains why and sends nothing.

**One worker in `desktop`.** It streams replies one at a time, apart from the update worker. The UI polls every 50 ms while a reply is due. After every UI turn the host compares the reply it is fetching with the one the app awaits, and cancels it if they differ. Stop, a book switch and closing the window all use that path.

**Environment variables for settings.** `READ_READ_AI_PROVIDER` must be `openai` or `gemini`. The key and model come from `OPENAI_API_KEY` and `OPENAI_MODEL`, or `GEMINI_API_KEY` and `GEMINI_MODEL`. A key alone turns nothing on, since it may be there for another program. `READ_READ_AI_BASE_URL` picks another server that speaks the same protocol. It must use HTTPS unless it is on this computer. The panel always names the receiver, by address when it is a custom server.

**Keys are not stored.** They are read from the environment at launch and never reach `app_ui.State`.

**Errors use our own words.** The panel never quotes a provider's error, because it could repeat the key or the book.

## Alternatives

- Keep the client in `sync_srv` and copy it into `desktop`. Two copies of the key handling would drift apart.
- Enter the key in the app and keep it in the macOS Keychain through `ui.desktop.CredentialHost`. The toolkit has no masked text field, so the key would show on screen and to accessibility clients. This can be added later without changing the rest.
- Turn the companion on whenever a provider key is present. Book text would then go out without the reader having chosen that.
- Let a reply finish in the background after a book switch. That needs one live reply per book, and cancelling is simpler to get right.

## Consequences

- An app opened from Finder does not see variables set in a shell. Start it from a terminal, or with `open --env`. The relaunch after an update loses them too, and the companion then reports that no provider is set up.
- Changing a setting needs a restart.
- The horizon limits what the app sends. The model may still know a published book, and only the system prompt asks it not to use that.
- Each question stands alone, so a follow-up such as "why?" lacks the earlier answer.
- A DNS lookup or connection attempt already under way cannot be interrupted. Connecting times out after 5 seconds, and closing the window can wait for that or for a slow lookup.
- Blood describes its TLS code as unaudited. The updater already relied on it, and now API keys and book text do too.
