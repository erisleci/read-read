# 0010. Set up the companion in a settings screen and keep keys in the Keychain

- Status: Accepted
- Decided: 2026-12-24

Replaces two parts of [ADR 0100](0100-live-ai-companion.md): environment variables as the only settings, and not storing keys. The rest of it stands.

## Context

The companion could only be set up with environment variables, which an app opened from Finder does not see. The user asked for a settings screen that also opens from the app's menu. The key was left out before because the toolkit has no masked text field.

## Decision

- `app_ui/src/settings.blood` draws a settings screen over the reader and the library, with the sections Appearance, AI companion and General. It opens from the macOS app menu, with Command-comma or Control-comma, from the Library bar, from the Aa card, and from a failed reply.
- `desktop/macos/settings_menu.m` adds "Settings…" to the menu the toolkit builds. Choosing it writes to a pipe that the window loop watches with `Shell.fd`.
- `SecretField` holds a key while it is typed. The toolkit's field only gets dots, so the key is not drawn, announced to accessibility clients or copied. The state drops the key when it is saved or the reader leaves the section.
- `CompanionAccount` in `desktop` stores keys through `ui.desktop.CredentialHost`, one for each provider. It reads a key only when a question needs it. The new `ai_settings` table holds the provider, model, server address and whether a key is stored.
- A library opened with `--db` uses its own Keychain entries, so test runs cannot read or remove the user's keys.
- `READ_READ_AI_PROVIDER` still works. When it is set, the environment replaces every choice on the screen, and the screen says so.
- Each provider has its own server address, so changing provider cannot send a key to the other one's server.
- Choosing another provider, or removing the key, stops the reply that is arriving.

## Alternatives

- A separate native settings window. It would need a second set of controls in Objective-C, and other systems would have none.
- Combining single values from the environment and the screen. It would be hard to tell who receives the text.
- Reading the key at launch. macOS could then ask for permission before the reader has asked anything.

## Consequences

- macOS ties a Keychain entry to the app's signature. Releases are ad-hoc signed, so macOS asks for permission again after each update. The window does not respond while that dialog is open. A Developer ID signature would end this.
- Linux and Windows have no credential store here, so saving a key fails there with a message that points to the environment variables. They have no app menu either.
- The model and server address are stored in the open. Text that starts like a key is refused in those fields.
