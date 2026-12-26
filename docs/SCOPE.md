# Scope and roadmap

2P (Player Two) aims to let Steam Deck players handle everyday chat and project development inside Quick Access (…). The initial release maps its feature boundaries against the [Pi public documentation](https://docs.pi.dev/latest/how-pi-works) as an independent implementation that does not reuse Pi source code, packages, runtime, or private protocols. Because no parity measurements have been run for bundle size, memory, or power draw against equivalent features, 2P makes no claim of full Pi coverage or any quantified reduction ratio.

Version 0.1.4 follows the Steam client language by default and offers English and Simplified Chinese in Settings. The assistant replies in the player's language. New installs default local voice to English while preserving existing language settings and supporting Chinese and Auto. Model access and billing are separate from the plugin, and local voice models are optional downloads.

## Capabilities

| Area | Current release (0.1.4) | Follow-up checks |
| --- | --- | --- |
| Loop and streaming | Custom Python async loop, SSE, sequential multi-tool execution, cancellation, retries for 429 and server errors, mid-run steering, and queueing | Overflow recovery for very long contexts, dynamic per-model budgets, suspend and reconnect |
| Built-in tools | `read_game_screen` reads the foreground game on demand. Code mode adds `read`, `write`, `edit`, `bash`, `ls`, `find`, and `grep`, with per-action approval for writes and commands | Large file pagination, regex support, more image formats, parameter compatibility tests with Pi tools |
| Sessions | JSONL parent nodes, resume, branching from history, manual compaction and character-threshold compaction, Markdown rendering for history and streaming replies, Markdown export | Search and naming, visual tree, cross-project import, HTML sharing, recovering interrupted tool results |
| Models | ChatGPT subscription Responses endpoint and model list, OpenAI, Grok, and Gemini Chat Completions endpoints, Claude Messages endpoint, custom compatible base URLs, reasoning effort based on model support | More native protocols and model discovery, cost and cache estimates, per-model reasoning settings |
| Accounts | [ChatGPT sign-in](https://developers.openai.com/siwc/token-sharing-open-source), multiple accounts, automatic token refresh, sign out, API keys, and keyless local compatible endpoints. Subscription sign-in for Claude, Grok, and Antigravity is not yet supported. | Browser sign-in, subscription authorization, chat, and code-mode writes passed on [earlier builds](DECK.md#historical-hardware-tests) and still need re-verification on v0.1.4. Long-running refresh and multi-account switching remain untested |
| Resources | Project-root `AGENTS.md`, `SKILL.md` invoked by name, parameterized templates, `@file`, and `!command` | Layered instructions, skill metadata discovery, package management, extension events, registered custom tools, themes |
| Interaction | Native Decky panel, Expand view that preserves drafts, Steam Full screen two-column layout, controller navigation, voice input, automatic game screen reading, Steam Screenshots gallery, and active game metadata. Separate optional developer tools cover an interactive CLI, single-shot text and JSON output, stdio RPC, and an importable `Agent` class | Full SDK, CLI and RPC protocol compatibility and event streams, extension UI. A desktop full-screen terminal dependency is out of scope |
| Local voice | Built-in whisper.cpp, optional on-demand downloads of multilingual Base or Small Q5 models, checksum verification, switching, deletion, game and project name hints, low-priority 2-thread CPU or Vulkan-preferred execution, and draft insertion after confirmation. Defaults to English on new installs while preserving existing settings and supporting Chinese and Auto | Hardware input tests, short-phrase accuracy, latency and frame times, sleep and wake |
| Safety and performance | Scoped project workspace, sensitive path restrictions, approval IDs, checks against modifying regular files during pending approval, process-group timeouts, `nice`, and 2-thread build hints | Stronger process isolation, lower I/O on large projects, hardware power and frame-time measurements |

Running game names and AppIDs come from `SteamUIStore`. Images selected from Screenshots can belong to other games, and each attached image keeps its source label in selection order. This release includes no built-in web search or online guide lookup, no automatic game memory reading, no continuous screen recording, and no background microphone listening.

### Game screen and screenshots

The `autoScreen` setting (Game screen in Settings) defaults to true. Chat and Code share the bundled [game-screen skill](../py_modules/twop/skills/game-screen/SKILL.md). Every time a player sends a message, 2P reads the active game from Steam and compares it with the AppID from the previous prompt in the session. When a game starts, changes, or exits, 2P updates the instructions sent to the model. Historical screen-read tool results are marked as stale only when building the inference request, leaving the original text unchanged in the session log.

When Game screen is enabled, a game is running, and no manual image is attached, the first inference turn offers the zero-argument tool `read_game_screen` without capturing a frame up front. The model uses system instructions, the built-in skill, current game metadata, and conversation context to decide whether visible screen state affects the answer. Identical follow-up questions can produce different decisions in different contexts. Text refusals and privacy limits are also interpreted by the model. To ensure the tool is unavailable, set Game screen to Off.

The plugin checks the foreground AppID and captures a frame only after the model emits a valid tool call. Each prompt allows at most one capture attempt. Project templates, file expansions, and later tool results cannot trigger a capture. The image attaches only to the latest user message on the next inference turn, and session history records text only. For the same game, the plugin compares consecutive frame bytes in memory to remind the model to reassess the visible target. Animations can also change image data. If capture fails, the model can still answer from text. Recording, transcription, and gallery browsing run only when started by the player.

The local module `gallery.py` scans Steam's `userdata/*/760/remote/*/screenshots` on demand. The frontend calls `screenshots` to fetch a page of thumbnails and temporary IDs, with 4 per page in Quick Access and 6 per page in Full screen. Sending `attach_screenshots` validates 1 to 4 IDs against their current file state in order and creates attachments for the active draft. Browsing and selecting images runs locally without calling any model. Attachments expire after sending, and live capture still requires the foreground game to match the game active at capture time.

## Developer interface

The entrypoint `main.py` handles Decky `request` calls. The frontend polls while the panel is visible and a task is running, and state changes also arrive through `phase` notifications. Quick Access (…) and the Steam Full screen window reuse the same panel component. Opening Full screen pauses Quick Access polling and releases input focus.

### Local modules

| Module | Responsibility |
| --- | --- |
| `py_modules/twop/service.py` | Local command routing |
| `py_modules/twop/agent.py` | Task lifecycle and loop state |
| `py_modules/twop/providers.py`, `py_modules/twop/responses.py` | HTTP transport for model inference endpoints |
| `py_modules/twop/oidc.py`, `py_modules/twop/chatgpt.py` | OpenAI authorization and account handling |
| `py_modules/twop/tools.py` | Local project file operations and subprocesses |
| `py_modules/twop/game_screen.py` | Availability rules for `read_game_screen` |
| `py_modules/twop/media.py` | Local game screen and audio capture |
| `py_modules/twop/gallery.py` | On-demand Steam screenshots browsing and validation |
| `py_modules/twop/voice.py` | Local whisper.cpp and optional cloud voice entry points |

Local modules handle files, capture, browsing, and audio on the device. Only provider transport and explicit cloud voice requests send data to a remote endpoint.

### RPC examples

Each RPC request is one JSON line, and each reply is one JSON line containing `state` or `error`. Calling `send` returns asynchronously. Poll `state` to read `partial`, `pending`, and `busy`. Any approval request `id` must match the current `pending` entry. CLI clients must supply game context themselves.

Each snippet below is an independent request. Replace `MODEL` with a model name supported by your server.

Configure a local compatible provider.

```json
{"op":"settings","provider":"Compatible","base":"http://127.0.0.1:11434/v1","model":"MODEL","mode":"chat"}
```

Send a prompt with game context.

```json
{"op":"send","game":{"id":"620","name":"Portal 2"},"text":"What is the name of this game?"}
```

Read current state.

```json
{"op":"state"}
```

Abort the active task.

```json
{"op":"abort"}
```

### Auth, folders, and voice

Start ChatGPT sign-in with `chatgpt_login`. Omitting `account` creates a new registration. Open the temporary local address in `state.chatgpt.link` in the system browser, and avoid writing that link to logs. Poll `state.chatgpt.action` until it is empty, read available accounts and models from `accounts`, and submit `provider=ChatGPT`, `account`, and `model` via `settings`. Call `chatgpt_cancel` to stop waiting, `chatgpt_models` to refresh the model list, and `chatgpt_logout` to sign out a specific account. Separate plugin or CLI instances should use separate settings directories.

The `ui_language` operation saves `language` (`auto`, `en`, or `zh`) and returns the choice in `state.uiLanguage`. It leaves the provider, voice settings, and chat session unchanged. In automatic mode, the UI sends its resolved `locale` (`en` or `zh`) with `chatgpt_login` and screenshot attachments so the local sign-in page and default screenshot question use the same language.

The folder picker calls `folders` to browse directories under the home folder. Pass a relative path in `path` (an empty string represents the home folder) and a zero-based `page`. The returned `folders` object contains only the current path, subdirectory names, page number, total pages, and selection eligibility. Browsing leaves the workspace unchanged and triggers no model request. After confirmation, submit `workspace` through `settings` so the backend re-validates the path.

Voice operations are managed by `voice.py`. Read `state.voice` for `ready`, `installed`, `downloading`, and `received`. Calling `voice_download` with `model=base` or `small` downloads a local model and enables it after completion. Call `voice_cancel` to abort a download and `voice_delete` to remove a managed model. Call `voice_set` to update `model`, `language` (`zh`, `en`, or `auto`), and `device` (`cpu` or `vulkan`). New installs default `language` to `en` while keeping existing language choices intact. Setting `model=cloud` requires a separate OpenAI API key. Calling `record` locks in the transcription path at start time and accepts `game` for local recognition hints. Calling `discard` drops the recording, and `transcribe` returns `draft`. Neither action sends a chat message.

2P defines these interfaces for its own use and does not implement wire-protocol compatibility with Pi RPC. Developer tools are not installed as plugin dependencies, and the optional dev CLI is not shipped in the runtime archive.

## Release status

The [v0.1.4 release](https://github.com/zxypro1/decky-2p/releases/tag/v0.1.4) includes `2P-0.1.4.zip` and `2P-0.1.4.zip.sha256.txt`. The ZIP includes [license and attribution notices](../LICENSING.md). 2P has not been submitted to DeckyHub.

### DeckyHub readiness

- The [author guide](https://deckyhub.com/authors.html) and [registry checks](https://github.com/mazillka/deckyhub-registry/blob/develop/PLUGIN_AUTHORS.md) cover release identity, installation, and updates. The v0.1.4 ZIP passed the [offline release check](https://github.com/mazillka/deckyhub-registry/blob/3085bc8d352b046097ed9d7f5111af6be9f4141a/scripts/check_release.py). See [build verification](BUILD.md#release-checks) and [hardware results](DECK.md#verification).
- The listing would use `2P`, `zxypro1/decky-2p`, and `Utilities`. The [brand guidelines](../BRANDING.md) allow the registry to copy, host, and resize the original AI-generated icon from `assets/idle.png`.
- A public repository and downloadable release are needed for the live registry check. If distribution is approved, recheck name availability and the [registry instructions](https://github.com/mazillka/deckyhub-registry#adding-a-plugin) against the latest `develop` branch. The registry also discovers public repositories automatically. This project has no automated submission workflow.
