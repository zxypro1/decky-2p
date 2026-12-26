# Troubleshooting

[English](Troubleshooting.md) · [简体中文](Troubleshooting-zh-CN.md) · [Home](Home.md)

Common fixes for 2P version 0.1.2 on Steam Deck. For release downloads and checksums, use [2P v0.1.2](https://github.com/zxypro1/decky-2p/releases/tag/v0.1.2).

## Why did sign-in stall or show no models?

The browser message `2P received the sign-in callback` only means the callback reached 2P. The temporary listener on `127.0.0.1` runs for up to 5 minutes and closes after callback, cancel, timeout, or unload. Refreshing an old link fails. Complete sign-in on the same Deck and never share the temporary link or callback URL.

1. Open `More`, then `Settings`, then `Model provider`, then `ChatGPT` and `Continue with ChatGPT`.
2. Finish authorization on the Deck and close the browser tab.
3. If the model list stays empty, press `Refresh models`, pick a model, and select `Save`.

Never disable certificate checks. If Decky lacks default certificates, 2P loads `/etc/ssl/certs/ca-certificates.crt`. Upgraded preview keys and history stay intact.

## Why did a request stop at a usage limit?

Open `More`, then `Manage usage ↗` to check [ChatGPT settings](https://chatgpt.com/settings/usage). Requests use your plan allowance or enabled credits, stop at the limit, and never switch to an API key.

## Why is the panel cramped, blank, or missing tools?

Use `Expand` or `Full screen` if Steam's keyboard covers text, then `Collapse` or B to return. Finish or discard `Y Voice` first.

If the screen stays blank or `whisper-cli` is missing, confirm you installed the release ZIP and checked SHA-256. Run `~/homebrew/plugins/2P/bin/whisper-cli --help` in Desktop mode. Live capture needs `gamescopectl` and `xprop`. Recording needs `parec` or `pw-record`. Keep SteamOS read-only protection enabled.

## Why are screenshots or live capture failing?

For live reads, set `Game screen` to `Auto`, save, and confirm your model supports tools and images. Failed reads never fall back to desktop or album. In `Screenshots`, pick `This game` or `All games`. Attach up to 4 JPG, JPEG, or PNG files (32 MiB max, resized in memory via `ffmpeg` above 3 MiB).

## Why is voice input failing or stuttering?

Check SteamOS mic input, mute state, and `parec` or `pw-record`. New local setups default to `English`, with `Chinese` and `Auto` available. If `Download and enable` fails, 2P stays local. Place verified `ggml-base-q5_1.bin` or `ggml-small-q5_1.bin` weights in `~/.local/share/2p/models/`. If `Prefer Vulkan` stutters or fails, switch to `CPU · 2 threads` in `More`, then `Voice settings`.

## Why is my folder missing in `Choose project folder`?

The picker starts in your home folder, omitting hidden folders, symlinks, and 2P settings. Home itself is blocked. Enter the project, select `Use this folder`, or change via `Switch project`.

## How do I report an issue safely?

1. State 2P version, mode (`L1 Chat` or `Code R1`), and steps.
2. Give expected vs actual behavior, such as a failed `Refresh models` call.
3. Remove login links, callback URLs, API keys, `chatgpt.json`, and personal screenshots.

## How do I remove 2P without losing projects?

1. Before uninstalling, back up any projects and exports you want to keep, check separately for leftover settings, voice weights, and exports, and never share private settings.
2. Optionally delete managed models inside `More`, then `Voice settings`.
3. Uninstall 2P from Decky.
