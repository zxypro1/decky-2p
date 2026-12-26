<p align="center">
  <img src="assets/idle.png" width="88" alt="2P"/>
</p>

# 2P (Player Two)

[English user guide](docs/wiki/Home.md) · [简体中文使用手册](docs/wiki/Home-zh-CN.md)

Open Decky via `…` on Steam Deck to ask 2P for help with a game, or choose `Code` to work with project files on your Deck. Tasks can keep running when the sidebar is hidden and pause for permission when required.

In v0.1.2, the UI is in English and model replies follow your language, while new local voice settings default to English and honor existing preferences including Chinese and Auto.

**[2P v0.1.2 release](https://github.com/zxypro1/decky-2p/releases/tag/v0.1.2)** · **[Download 2P-0.1.2.zip](https://github.com/zxypro1/decky-2p/releases/download/v0.1.2/2P-0.1.2.zip)** · [SHA-256 checksum](https://github.com/zxypro1/decky-2p/releases/download/v0.1.2/2P-0.1.2.zip.sha256.txt) · [Release notes](docs/RELEASE-0.1.2.md) · [Steam Deck OLED verification](docs/DECK.md#verification)

| `Chat` | `Code` |
| --- | --- |
| Talk about any topic without project tools | After choosing a project, read files, search, edit, and run commands |
| Includes the current game name and AppID by default | Includes the current game name and AppID by default |
| Reads one live game frame on demand for game questions | Reads one live game frame for game questions (project commands and file references do not trigger it) |

Ask questions in game like "How do I get past this level?" or "What does the icon in the top-right corner mean?" Move to a new area and ask "What about now?" The model weighs your question, prior messages, and the active game to decide if it needs to see the screen. The built-in `game-screen` skill reminds the model to call `read_game_screen` before giving advice that depends on the current scene, even when it read a frame on the previous turn. When a read succeeds, the conversation shows `Game screen captured`. This requires a model that supports tool calling and image input.

**Automatic reading is on by default.** When the model calls the tool, 2P sends one frame from the running game to your active model with no manual screenshot or per-image prompt. A model can occasionally skip a read or misread text restrictions. To prevent live frame reads, open `More > Settings > Game screen`, choose `Off`, and press `Save`. Use `Screenshots` when you want to pick specific images. Messages with attached screenshots do not also read a live frame.

2P opens in the Quick Access sidebar by default. Select `Full screen` to enlarge the workspace and press `B` to return to the sidebar. Typing may open the Steam on-screen keyboard. 2P has no built-in web search.

## Installation

### Prerequisites

- Steam Deck on x86-64 AVX2 SteamOS with glibc 2.38+, `libvulkan.so.1`, and Decky Loader installed.
- Separate access to a model provider, such as a ChatGPT subscription, an OpenAI API key, Claude, Grok, Gemini, or an OpenAI-compatible HTTPS or loopback HTTP endpoint (for example `http://127.0.0.1:11434/v1`). No model access or free usage is included.
- System tools used by Deck features. Audio recording uses `parec` or `pw-record`. Live frame capture uses `gamescopectl` and `xprop`. ChatGPT sign-in verifies signatures with `/usr/bin/openssl`. Screenshots larger than 3 MiB are optionally resized in memory with system `ffmpeg`.

### Quick start

1. Copy [2P-0.1.2.zip](https://github.com/zxypro1/decky-2p/releases/download/v0.1.2/2P-0.1.2.zip) and [2P-0.1.2.zip.sha256.txt](https://github.com/zxypro1/decky-2p/releases/download/v0.1.2/2P-0.1.2.zip.sha256.txt) to your Deck. Verify the SHA-256 checksum and keep the ZIP archive. Do not install the repository source ZIP.
2. Turn on Developer Mode in Decky settings, open the Developer page, install from the local ZIP file, and confirm. If your Decky version only offers URL installation, use the loopback steps in [docs/DECK.md](docs/DECK.md#installation).
3. Open `… > Decky > 2P > More > Settings`. Select **ChatGPT** to sign in and authorize, choose a model, and press `Save`. If you already have an OpenAI API key, select **OpenAI** instead. For other providers, fill in a model ID and API key. For a custom endpoint, enter an OpenAI-compatible HTTPS URL or a loopback HTTP URL such as `http://127.0.0.1:11434/v1` and supply the name of a model you have installed.
4. Press `R1` to enter `Code` mode and select **Choose project folder**. Press `A` to open a subfolder, `B` to go up one level, and `L2` / `R2` to change pages. Inside your project, select **Use this folder**. To change later, select **Switch project** next to the current folder name, or update or clear the selection under `Settings > Code project` and press `Save`.

The folder picker starts in your home directory and lists browsable folders only. Your home directory itself cannot be selected as a project. Hidden directories, symbolic links, and 2P's settings directory are hidden. Browsing folders sends nothing to the model. After you choose a project, `Code` tasks can read project files. **Approving a Bash command allows the current user to run the entire command, with access to files outside the project and the network.**

See [docs/DECK.md](docs/DECK.md) for testing, removal steps, and feedback templates. Earlier hardware results live in [docs/DECK.md](docs/DECK.md#verification) and apply to the prior release recorded there, rather than v0.1.2. For capability comparisons with Pi, project boundaries, and release scope, see [docs/SCOPE.md](docs/SCOPE.md#capabilities).

## Voice input

1. Press `Y` for the first time to open voice setup, or open `More > Voice settings`. Select **Base Q5**, then **Download and enable**. The package bundles `whisper.cpp`, and optional models download on demand from Hugging Face (`Base` is about 60 MB and `Small` is about 190 MB). You can cancel a download in progress. A model activates only after it passes size and SHA-256 checks.
2. Press `B` to return to the input box. **Press `Y` to start recording, press `Y` again to transcribe, or press `B` while recording to discard.** Recordings stop at 30 seconds and wait for your confirmation. Closing the sidebar discards unconfirmed audio. Transcripts append to your draft while keeping existing text and pending screenshots. Review the text before sending.
3. New installs default to English on CPU with two low-priority threads. You can switch to Chinese, `Auto` detection, or Vulkan-first acceleration. Short clips shrink the recognition window to fit their duration. The active game name and the current `Code` project folder name serve as local recognition hints. The process exits after transcription finishes, keeping memory free while idle.
4. Switch or delete downloaded models in `Voice settings`. On restricted networks, follow [docs/DECK.md](docs/DECK.md#offline-installation) and [docs/DECK.md](docs/DECK.md#local-voice) to place verified weights manually. An existing `~/.local/share/2p/whisper.bin` appears as a custom model and is never deleted by 2P.

In local mode, audio stays on your Deck and temporary WAV files are removed when transcription finishes. Failed downloads or recognition errors never switch to the cloud. Anyone who used older cloud transcription must explicitly choose OpenAI API again in `Voice settings`. When selected, the second `Y` press sends audio to OpenAI `gpt-transcribe`, billed separately through your API key. ChatGPT sign-in and voice settings are independent.

## ChatGPT sign-in

1. Open `More > Settings > Model provider > ChatGPT` and select **Continue with ChatGPT**. On a fresh install, you can also select **Set model and project**.
2. Complete OpenAI sign-in in the browser opened on **the same Deck**, select a workspace, and allow 2P to use your ChatGPT plan. Game Mode may open the Steam built-in browser. Identity sign-in alone cannot call models. If the browser does not open automatically, retry opening it or open the temporary sidebar link in a local browser on the Deck. Do not forward that link or the callback address.
3. After the page shows **2P received the sign-in callback**, close it and return to 2P to review authorization. First-time authorization shows a usage notice. Use Left/Right to pick an available model for your account and press `Save`. Open `More` to check the active plan and model. Image input and tool support depend on your model and account permissions.
4. Open `More > Manage usage` from the top-right of the sidebar or the left rail in `Full screen` to open [ChatGPT settings](https://chatgpt.com/settings/usage). Requests use your subscription allowance or enabled credits. When you hit a limit, requests stop without switching to an API key. Local voice input consumes zero subscription quota.
5. Add or switch accounts on the same settings screen. Each account stores its own history. Signing out tries to revoke the refresh grant and removes the local token while keeping registration mapping and chat history. If revocation cannot be confirmed, disconnect 2P in ChatGPT settings.

Sign-in uses [OpenAI's OAuth flow for local and open-source apps](https://developers.openai.com/siwc/token-sharing-open-source). 2P listens on a temporary `127.0.0.1` port only during active sign-in, for up to 5 minutes. The listener closes when authorization finishes, cancels, times out, or when the plugin unloads. Account availability depends on the authorization page. No Codex CLI or relay server is required.

## Controls

The top-right of the sidebar offers two larger views. `Expand` hides the mode bar to give messages more room while keeping input, attachments, recording, and sending available. `Full screen` puts modes, history, and settings on the left and the active conversation, `Code` task, or approval on the right, with the input area below messages. Both views share the same draft and pending screenshots. Finish or discard any recording (`Y` or `B`) before switching views.

The chat header, input box, and `Send` button stay pinned on screen, and long conversations scroll inside the message area only. Body text and input default to 16 px. When you scroll up, new output keeps your reading position. Select **Jump to latest ↓** to follow new output again. Attached images collapse into one row by default. Select a thumbnail to enlarge it and press `B` to close.

History and streaming replies render Markdown headings, emphasis, lists, quotes, tables, and code blocks. Links appear as text and external images never load automatically. Tool output, commands, and approval diffs stay verbatim.

| Button or entry | Action |
| --- | --- |
| D-pad / `A` / `B` | Move, confirm, or go back. During approvals, use the D-pad to choose deny or allow once |
| `L1` / `R1` | Switch between `Chat` and `Code` |
| `L2` / `R2` | Scroll messages and approvals up or down |
| `R3` / `Expand` | Toggle compact header and mode bar while keeping input and shortcuts active. Press `R3` or `B` to collapse |
| `Full screen` | Open two-pane view. `B` steps back one layer, or returns to the sidebar from main chat or approval. Switching views never approves an action |
| View button / `More` | Open `History`, `Settings`, new chat, and `Screenshots`, and show the current model name |
| `☰` (above right stick) | Send the current draft and pending screenshots without moving focus to `☰ Send`. Disabled while recording, generating, or approving |
| `More > Screenshots` | Browse local Steam screenshots (also linked from the left rail in `Full screen`). Works with no game running. Press `A` to toggle selection, `L2` / `R2` to change pages, `B` to go back, and `Attach` to add to your draft |
| `Y` / Voice | Opens `Voice settings` when unconfigured. Otherwise press `Y` to record, `Y` to transcribe, or `B` to discard |
| `Steer` / `Queue` | Add instructions after the current tool finishes (`Steer`), or wait until the current task finishes (`Queue`) |
| `More > History` | Continue from a message node, start a new chat, compact context, or export the active branch to `Documents/2P` |
| `More > Voice settings` | Download, switch, or delete models, and configure local language and CPU or Vulkan (`L2` / `R2` to change pages) |
| `More > Settings` | Pick a provider, manage ChatGPT sign-in and models, manage keys, toggle `Game screen`, and choose a project folder |

`Screenshots` sorts newest first by file modification time. While a game is running, switch between **This game** and **All games**. Select up to 4 images per message (badges mark send order). Select a draft thumbnail to enlarge it, use `L2` / `R2` to switch previews, and press `B` to close. **Edit** adjusts selected images, and **Remove** or **Clear** drops draft attachments only. Nothing is sent until you press `☰` or `Send`. Press `Steam + R1` to capture moments you want to share.

Input commands work directly in the text box. `/new` starts a new session, `/tree` shows branches, and `/compact` asks the model to summarize context. In `Code` mode, `@src/main.py` references a text file, `!git status` runs a command after per-command approval, `/skill:review` runs `.agents/skills/review/SKILL.md` in your project, and `/review` expands `$1`, `$2`, and `$@` inside `.2p/prompts/review.md`. A root `AGENTS.md` file is added to `Code` instructions.

## Privacy and permissions

- **Local tools and model inference stay separate.** The agent loop, file access, subprocesses, approvals, and history run locally on your Deck. Model inference for `Chat` and `Code` runs on the provider you choose. You do not need Pi, Node, Codex, or Claude Code on the Deck. Pointing a custom provider at a local model server keeps inference local when that model supports streaming chat, tools, and the image format used.
- ChatGPT sign-in uses the streaming Responses API. OpenAI API key, Claude, Grok, Gemini, and compatible endpoints use separate configs. Subscription sign-in for Claude, Grok, and Antigravity is not yet supported.
- Sending includes the game name, AppID, and active session context. `Code` mode lets the model read ordinary text files in the selected project by default. Tool output can contain source code and private data and is sent to your active provider. Sensitive-path filtering lowers accidental read risk only. Select trusted projects only, and review commands, voice transcripts, screenshots, and providers yourself. 2P sends no telemetry.
- 2P checks Steam for the active game on every send and tells the model to follow the new game after a switch. Automatic `Game screen` reads trigger on demand at most once per message and never record continuously in the background. 2P verifies the underlying Gamescope surface and game AppID before and after taking a frame. On failure, it skips reading and leaves your desktop and gallery untouched. Frames are used for the next single inference call only and are never saved to your gallery or session file. Only a numeric value used to detect identical image data stays in memory for the same game, and it cannot be used to view earlier frames. Games can display personal information, and automatic detection can make mistakes. Turn `Game screen` to `Off` in sensitive scenes.
- `Screenshots` scans JPG, JPEG, and PNG files in your local Steam default screenshot folder only when opened, without downloading cloud images. Shared Decks may show screenshots saved by other Steam users on the same device. Browsing and previewing stay local. Sending attaches only the images you checked and their game metadata. Attachments may be re-sent across multiple model calls during the same task. History keeps the source game name without saving image data, and later messages do not carry previous attachments forward.
- Screenshots larger than 3 MiB are optionally downscaled in memory with system `ffmpeg`, leaving the original file untouched. Source files are capped at 32 MiB. Multi-image quality depends on the selected model.
- Settings and state files live in `DECKY_PLUGIN_SETTINGS_DIR` (usually `~/homebrew/settings/2P`) and include `config.json`, `voice.json`, `chatgpt.json`, and `sessions.jsonl`. The directory uses mode `0700` and files use mode `0600`. **These files are unencrypted.** Processes under the same user and approved host commands can read them. Chats are separated by mode, project, provider, and custom URL, and saved history restores after restart. Running tasks do not resume automatically after plugin unload or device reboot.
- 2P never requests root. Regular file edits display a diff, and 2P refuses to overwrite if the file changed before approval. Bash runs at low priority with a 45-second timeout. Stopping tries to terminate the active command group and cannot undo written files, sent requests, or provider charges. There is no separate security sandbox.

## Troubleshooting

- If Decky shows only URL installation, follow the loopback method in [docs/DECK.md](docs/DECK.md#installation).
- If live game frame capture fails or you want to pause it, turn `Game screen` to `Off` under `More > Settings > Game screen` and press `Save`, or attach an image with `Screenshots`.
- If a local voice model download fails or your network blocks Hugging Face, see [docs/DECK.md](docs/DECK.md#offline-installation) and [docs/DECK.md](docs/DECK.md#local-voice).
- If ChatGPT sign-in does not open the browser, retry or open the temporary sidebar link on the same Deck. If sign-out revocation was unconfirmed, disconnect 2P in [ChatGPT settings](https://chatgpt.com/settings/usage).
- For current limitations and test notes, check [docs/DECK.md](docs/DECK.md#known-issues).

## Building from source

Build hosts need Linux x86-64, Node.js 22 or 24, `npm`, Python 3.11+, and system OpenSSL. The frontend uses Decky components, and the Python backend uses the standard library plus `decky` supplied by Decky Loader. ChatGPT sign-in verifies signatures with `/usr/bin/openssl`.

Compiling the bundled Whisper binary also requires GCC/G++, CMake, Ninja, Vulkan development headers and loader, `SPIRV-Headers`, `glslc`, `curl`, `tar`, `coreutils`, and `binutils`. The first `npm run build:whisper` downloads and verifies a pinned `whisper.cpp` source archive. When system headers lack `VK_EXT_layer_settings`, the script downloads and verifies Khronos `Vulkan-Headers` v1.4.309 inside `build/`. Release packages target x86-64 AVX2 SteamOS with glibc 2.38+ and `libvulkan.so.1`. Recording uses `parec` or `pw-record`, and frame capture uses `gamescopectl` and `xprop`.

```bash
npm ci
npm run package
cd release
sha256sum -c 2P-0.1.2.zip.sha256.txt
```

### Windows and WSL

With WSL 2 running x86-64 Debian 12, install build tools once inside Debian.

```bash
sudo apt-get update
sudo apt-get install --no-install-recommends python3 g++ cmake ninja-build libvulkan-dev spirv-headers glslc curl binutils openssl ca-certificates util-linux
```

Then run the packager from the repository root in PowerShell on Windows.

```powershell
wsl.exe -d Debian -- bash scripts/package-wsl.sh
```

The script verifies and unpacks Node.js 24.12.0 under `~/.cache/decky-2p` in WSL, copies build inputs from the workspace with normalized line endings, runs `npm ci` and `npm run package` on the Linux filesystem, and copies the ZIP and checksum file back to `release/` on Windows. Later runs reuse the build cache, and Windows `node_modules` stays untouched.

### Build checks and developer CLI

Packaging runs type checks, Rollup bundling, Python tests, simulated Decky interaction checks, the Whisper build, and post-extract plugin import and binary startup tests. Release archives contain runtime files and license notices under `2P/` only. Automated tests never call real accounts or paid services.

You can run the developer CLI on projects outside this repository. It shares the plugin implementation and keeps separate state by default.

```bash
PYTHONPATH=py_modules python3 -m twop --help
PYTHONPATH=py_modules python3 -m twop --provider Compatible --base http://127.0.0.1:11434/v1 --model MODEL
printf '%s\n' '{"op":"state"}' | PYTHONPATH=py_modules python3 -m twop --rpc
```

Set `TWOP_API_KEY` to pass a temporary key to non-RPC commands. Single-prompt mode denies writes and shell commands by default. RPC exchanges one JSON object per line over stdin and stdout. The CLI opens a temporary local callback listener only when you explicitly start ChatGPT sign-in. See [docs/SCOPE.md](docs/SCOPE.md#developer-interface) for examples and interface details.
