# 2P v0.1.2 · English interface and updated defaults

Press `…` in-game, open Decky, and ask 2P about your screen or switch to Code mode with a new English interface. The agent and local tools run on Steam Deck. Model inference uses your provider (ChatGPT sign-in, API key, or local compatible server).

**[Download 2P-0.1.2.zip](https://github.com/zxypro1/decky-2p/releases/download/v0.1.2/2P-0.1.2.zip)** · [SHA-256 checksum](https://github.com/zxypro1/decky-2p/releases/download/v0.1.2/2P-0.1.2.zip.sha256.txt)

## What changed

- **English defaults.** Built-in UI, callbacks, errors, and docs use English. The assistant still replies in your language.
- **Voice default.** A new 2P installation defaults local `whisper.cpp` transcription to English, but saved language settings remain. Chinese and Auto stay available.
- **Saved data.** Upgrades keep settings, history, and user-maintained project prompts.
- **User guides.** Paired English and Simplified Chinese guides appear below.

> Auto capture defaults on, sending one frame when the model requests it. Disable via **More → Settings → Game screen → Off → Save**. Screenshots skip auto reading that turn.

## Install or upgrade

1. Save `2P-0.1.2.zip` and `2P-0.1.2.zip.sha256.txt` to `Downloads`. Skip GitHub's `Source code` ZIP. Finish active tasks first.
2. Verify against `9e0446f85cb7a8dca795687c378f2ea1d4e25dddc2d8a5cf2090f4de9e0a4c75` in Desktop Mode Konsole.

   ```bash
   cd ~/Downloads
   sha256sum -c 2P-0.1.2.zip.sha256.txt
   ```

3. Enable Decky developer mode in Game Mode. Install or reinstall the ZIP without extracting.
4. Open **… → Decky → 2P → More → Settings**. For ChatGPT, approve in browser, wait for the 2P callback notice, return, pick a model, and save. Recheck sign-in after upgrading.

## Key controls

- **Chat.** `L1` opens chat, physical Menu button `☰` sends, `L2`/`R2` scroll, `R3` expands the sidebar, **Full screen** splits columns, and `B` returns.
- **Screen.** Ask naturally. The model decides from meaning and context when to request a frame and may miss it. Attach up to 4 screenshots via **More → Screenshots**.
- **Voice.** If unconfigured, `Y` opens voice settings. Select **Download and enable** under Base Q5, then press `B`. Press `Y` to record, `Y` again to transcribe into a draft, or `B` to discard.
- **Code.** `R1` switches to Code mode to choose a project folder. Approve or deny edits and commands. **More** holds history, branches, export, and ChatGPT usage.

## Privacy and limits

- Auto reading needs tool-call and image support.
- Local Whisper stays on device. Cloud transcription needs a separate OpenAI API key.
- Chats and images go to your provider. Shared Decks may show others' screenshots.
- Approved dev commands run unsandboxed with external file and network access. Saved data stays unencrypted locally.
- One Steam UI freeze occurred exiting a game via the Steam menu on 0.1.0. Its cause is unconfirmed. The D-pad fix is unproven for that separate issue.

## Verification

76 Python and 17 frontend tests passed. Upgrading v0.1.1 to v0.1.2 on Steam Deck OLED passed Decky Loader layout, simulated D-pad, and local `/tree` checks. The ChatGPT link and local Whisper settings remained intact, with no live model calls.

[English user guide](https://github.com/zxypro1/decky-2p/blob/v0.1.2/docs/wiki/Home.md) · [简体中文使用手册](https://github.com/zxypro1/decky-2p/blob/v0.1.2/docs/wiki/Home-zh-CN.md) · [Read the v0.1.2 README](https://github.com/zxypro1/decky-2p/blob/v0.1.2/README.md)
