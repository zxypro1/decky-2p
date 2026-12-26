# 2P v0.1.1 · In-game helper and dev tool for Steam Deck

Press `…` in-game, open Decky, and ask 2P about the scene or switch to Code mode. The agent and local tools run on Steam Deck. Model inference uses your service (ChatGPT, API key, or local compatible endpoint). These English notes document the unchanged Chinese build.

**[Download 2P-0.1.1.zip](https://github.com/zxypro1/decky-2p/releases/download/v0.1.1/2P-0.1.1.zip)** (9.66 MiB) · [SHA-256 checksum](https://github.com/zxypro1/decky-2p/releases/download/v0.1.1/2P-0.1.1.zip.sha256.txt)

## Highlights

- **Screen.** The model decides from context whether to capture and may skip it. Attach up to four saved Steam images via `更多 → 本地截图`.
- **Drafts.** Sidebar (`R3`) and fullscreen split view (`全屏`) share typing, voice, and sending. Replies render Markdown (`L2`/`R2` scroll).
- **Controls.** `L1` opens chat. `R1` switches to Code mode to pick a project folder. The physical Menu button `☰` sends, and `B` returns. Button-group and split-view direction errors are fixed.
- **Voice.** If unconfigured, `Y` opens voice settings. Select `下载并启用` under Base Q5, then press `B`. Press `Y` to record, `Y` again to transcribe into a draft, or `B` to discard.

> Auto capture defaults on, sending one frame per tool call. Screenshots skip auto reading that turn. Turn it off (`关闭`) under Game screen (`更多 → 设置 → 游戏画面`) and save.

## Install or upgrade

1. Save both files to `Downloads`. Skip GitHub's `Source code` ZIP. Finish active tasks and drafts first.
2. Verify in Desktop Mode Konsole without extracting.

   ```bash
   cd ~/Downloads
   sha256sum -c 2P-0.1.1.zip.sha256.txt
   ```

3. Enable Decky developer mode in Game Mode, then install or reinstall the ZIP ([install steps](https://github.com/zxypro1/decky-2p/blob/v0.1.1/docs/DECK.md#安装)).
4. Open `… → Decky → 2P`, then Settings (`更多 → 设置`). Pick a service or check sign-in. For ChatGPT, approve in browser, wait for `2P 已收到登录回调`, pick a model, and save. More (`更多`) holds history, branches, export, and usage (`管理用量`).

## Privacy and limits

- Auto capture needs tool calling and image support.
- Local Whisper stays on device. Cloud transcription needs a separate OpenAI API key.
- Chats and attachments go to your service. Shared Decks may expose others' screenshots.
- Approved Bash commands run unsandboxed with external file and network access. Inspect diffs or commands in trusted projects before allowing once. Settings and history stay unencrypted.
- One Steam UI freeze occurred exiting a game via the Steam menu on 0.1.0. Its cause is unconfirmed. The D-pad fix is unproven for that separate issue.

## Verification

Verified on Steam Deck OLED, SteamOS 3.9.10, Decky Loader 4.0.0. 74 backend and 17 frontend tests passed. [Device log](https://github.com/zxypro1/decky-2p/blob/v0.1.1/docs/DECK.md#本轮实测) · [v0.1.1 README](https://github.com/zxypro1/decky-2p/blob/v0.1.1/README.md#本机模型和隐私)

SHA-256 `e11603fc1d96a7148183bd4b793955804f64282043edf06f177c3919f5138079`
