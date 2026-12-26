# Privacy and data

[English](Privacy-and-data.md) · [简体中文](Privacy-and-data-zh-CN.md) · [Home](Home.md)

2P version 0.1.4 is an independent Decky plugin. It separates local tools on your Steam Deck from model inference at your provider. 2P has no telemetry, built-in web search, or always-on game capture.

## Local tools and model inference

The agent loop, file reads, commands, approvals, history, folder browsing, screenshot browsing, and `Local Whisper` run on the Deck. Your provider handles model inference. A custom OpenAI-compatible server on `http://127.0.0.1:11434/v1` keeps inference local.

| Data | On device | Leaves the Deck |
| --- | --- | --- |
| Prompt, context, game name, AppID | Local history | On `☰ Send` |
| Project files and tool output | Read locally | During `Code R1` tasks |
| Live game frame | Memory only | Once per prompt if `Game screen` is `Auto` |
| Selected `Screenshots` | Originals stay in Steam | On `☰ Send` and tool turns |
| `Local Whisper` audio | Temp WAV deleted | Never |

`L1 Chat` blocks project tools. `Code R1` reads plain text in the chosen folder, so outputs may include private data. Path filters only lower accidental reads. Every send refreshes the active game name and AppID. New local voice setups default to `English`, keeping `Chinese`, `Auto`, and existing preferences. Replies match your language and accept Chinese input.

## Opt out of screen capture

With `Auto` on, asking "What does this icon mean?" can read one frame and show `Game screen captured`. 2P checks the active game before and after capture, never falling back to the desktop or album. Only a hash stays in memory. Attached `Screenshots` skip live capture.

1. Open `More`, then `Settings`, then `Game screen`.
2. Select `Off`, then `Save`.
3. Ask again. 2P sends only text and game info.

## Storage, sign-out, and voice

Settings and history live unencrypted in `DECKY_PLUGIN_SETTINGS_DIR` (usually `~/homebrew/settings/2P`, folder `0700`, files `0600`) as `config.json`, `voice.json`, `chatgpt.json`, and `sessions.jsonl`. Managed voice models live in `~/.local/share/2p/models/`. Custom `~/.local/share/2p/whisper.bin` stays untouched. Exports save to `Documents/2P`.

Signing out tries to revoke the refresh token and removes local tokens while keeping history and account links. If offline, disconnect 2P in [ChatGPT settings](https://chatgpt.com/settings/usage). `Local Whisper` never switches to the cloud on failure. Older cloud voice setups must re-select OpenAI API in `Voice settings`. OpenAI API voice stays separate from ChatGPT sign-in and sends audio to `gpt-transcribe` on the second `Y Voice` press with API key billing.

## Uninstalling 2P

Decky also calls uninstall during an upgrade. To preserve your settings and history across updates, 2P keeps them outside the plugin folder.

1. Stop active tasks, recordings, and model downloads. To disconnect ChatGPT, sign out of each linked account while online. To free up model storage, remove downloaded models in `Voice settings`.
2. Uninstall 2P in Decky settings. This removes the plugin and its bundled executable.
3. **Optional, after uninstall only.** To erase saved keys, sign-in data, preferences, and history, remove only 2P’s settings directory (usually `~/homebrew/settings/2P`). Check the folder before deleting it. Any remaining managed models are in `~/.local/share/2p/models/`.

Keep your custom `~/.local/share/2p/whisper.bin`, exports in `~/Documents/2P`, and project files unless you intend to delete them.

## Shared devices and command risk

The same Linux user or approved commands can read unencrypted settings and history. `Screenshots` scans local Steam folders and can show other local users' images.

2P requests no root and has no sandbox. `Allow once` runs the full Bash command as your user, allowing network and outside-project access with a 45-second low-priority timeout. `Stop task` cannot undo written files, sent requests, or charges. Check drafts with `Edit`, `Remove`, or `Clear` before `☰ Send`, watch for `Game screen captured` in chat, and review command diffs and transcripts. History keeps source game names without images.
