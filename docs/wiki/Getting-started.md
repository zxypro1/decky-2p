# Getting started

[English](Getting-started.md) · [简体中文](Getting-started-zh-CN.md) · [Home](Home.md)

Install 2P v0.1.3 on Steam Deck, verify the package, pick a provider, and test your first reply.

## Prerequisites and verification

You need Decky Loader installed on your Steam Deck.

1. Download `2P-0.1.3.zip` and `2P-0.1.3.zip.sha256.txt` from [the 2P v0.1.3 release](https://github.com/zxypro1/decky-2p/releases/tag/v0.1.3) to one folder. Skip the source ZIP.
2. Verify the checksum in a terminal.

```bash
sha256sum -c 2P-0.1.3.zip.sha256.txt
```

Expect `2P-0.1.3.zip: OK`.

## Install or upgrade

1. Enable Developer Mode in Decky settings and open the Developer page.
2. Choose to install from a local ZIP, select `2P-0.1.3.zip`, and confirm.
3. To upgrade, install the new ZIP the same way. Existing voice preferences stay intact, and first-time local voice defaults to `English`.

## Interface language in 0.1.3

Go to `More` → `Settings` → `Interface language` to choose `System`, `English`, or `简体中文`. System follows the Steam client and shows Simplified Chinese for Chinese locales and English otherwise. Changes apply immediately, even before sign-in. Whisper has its own language setting, and the assistant still replies in the language of your question.

If the menu is in Chinese, use `更多` → `设置` → `界面语言` → `English`.

## Connect a model provider

Open `More`, `Settings`, and `Model provider`. Local tools run on your Deck, while model inference uses the provider you select.

### Option A. Sign in with ChatGPT

1. Select `ChatGPT` and press `Continue with ChatGPT`.
2. In the browser that opens on the same Deck, sign in, choose a workspace, and allow 2P access.
3. When the page shows `2P received the sign-in callback`, close the browser and return to 2P. That message only confirms the callback reached 2P. Check the final authorization result inside 2P.
4. Pick an available model, press `Refresh models` if needed, and press `Save`.

Requests use your plan quota or allowed credits and stop at the limit with no API key fallback. Check limits in `More` and `Manage usage ↗`. Sign-in listens on `127.0.0.1` for up to 5 minutes.

### Option B. API key or local compatible server

Select OpenAI or another provider, add the model ID and API key, and press `Save`. For a compatible server, use HTTPS or loopback HTTP such as `http://127.0.0.1:11434/v1` with an installed model name.

## Check your first response

In `L1 Chat`, send `Reply with OK` using `☰ Send`. Expect `OK` back. Chinese input works and replies match your language.

## What not to share

Never forward the temporary sign-in link, callback URL, or API keys. Sending a prompt sends the game name, AppID, context, and any selected screenshots. With `Game screen` on `Auto`, the model may request one frame. Open trusted folders only in `Code R1`. Approving a command runs it as your user with access outside the project and to the network. Local settings and credentials stay unencrypted (folder `0700`, files `0600`). 2P sends no telemetry.
