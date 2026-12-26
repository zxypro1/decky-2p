# Installing and verifying 2P on Steam Deck

Start testing in a single-player game with a working save. Record your SteamOS, Steam Client, and Decky Loader versions along with whether you use an LCD or OLED Deck. Keep real API keys, private chats, and screenshots showing account details out of bug reports.

`More` → `Settings` → `Interface language` lets you follow Steam or choose English or Simplified Chinese. If you upgrade with the sidebar open, close and reopen it to load the new interface. The assistant replies in the player's language. Local voice transcription defaults to English on new installs, preserves existing language settings, and supports Chinese and Auto. Model access and billing are separate from local plugin tools. 2P has no built-in web search, no official affiliation with Valve or OpenAI, and no guarantee of free usage or uninterrupted game performance.

See [README](../README.md), [Building from source](BUILD.md), [Scope and developer interface](SCOPE.md#capabilities), and [Release notes for 0.1.4](RELEASE-0.1.4.md) for companion documentation.

## Prerequisites

- Steam Deck on x86-64 AVX2 SteamOS with glibc 2.38+, `libvulkan.so.1`, and Decky Loader installed.
- Separate access to a model provider, such as a ChatGPT subscription, an OpenAI API key, Claude, Grok, Gemini, or an OpenAI-compatible HTTPS or loopback HTTP endpoint (for example `http://127.0.0.1:11434/v1`). No model access or free usage is included.
- System tools used by Deck features. Audio recording uses `parec` or `pw-record`. Live frame capture uses `gamescopectl` and `xprop`. ChatGPT sign-in verifies signatures with `/usr/bin/openssl`. Screenshots larger than 3 MiB are optionally resized in memory with system `ffmpeg`.

## Installation

1. In Desktop Mode, save `2P-0.1.4.zip` and `2P-0.1.4.zip.sha256.txt` to `~/Downloads`.
2. Open Konsole and verify the archive checksum. Continue only after `sha256sum` reports `OK`.

```bash
cd ~/Downloads
sha256sum -c 2P-0.1.4.zip.sha256.txt
```

3. Switch back to Gaming Mode, enable Developer Mode in Decky settings, and install the local ZIP from the Developer tab. Confirm that the plugin name appears as `2P`.
4. If your Decky installer accepts only a URL, copy the archive into an isolated empty directory and serve it over loopback while opening the Steam UI that hosts Decky. Switching between Desktop Mode and Gaming Mode can terminate a running terminal process. Press Ctrl+C in that terminal when you finish.

```bash
folder="$(mktemp -d)"
cp ~/Downloads/2P-0.1.4.zip "$folder/"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$folder"
```

Enter `http://127.0.0.1:8765/2P-0.1.4.zip` in the Developer tab under `Install from URL`.

## Local voice

Local voice models are optional downloads handled separately from cloud inference. Local transcription runs on the Deck without sending audio to a model provider.

1. On a fresh install with no API key saved, press Y. During the first Base Q5 download, select `Cancel` and confirm that no partial model becomes active. Retry the download, wait for checksum verification, and press B to return. Use L2 and R2 to page through `Voice settings`.
2. Disconnect from the network, press Y, and say a short test sentence such as "Please help me figure out how to clear the next level in this game." Press B to discard. Record again and press Y to transcribe. Check the draft text, any existing text, and manual attachments, and confirm that no message was sent. Also test closing `…` while recording, hitting the 30-second limit, sleep and wake, and saying a project name in `Code` mode.
3. Open `More`, go to `Voice settings`, switch the language to `Auto` or select Small Q5, and reload the plugin to verify that settings persist. Delete the active model and press Y to confirm that 2P returns to `Voice settings`. A saved OpenAI API key never routes local recordings to the cloud automatically.
4. In the same game scene, compare Base Q5 and Small Q5 on both CPU and Vulkan using the same phrase. Record the delay between pressing Y and text appearing, any transcription errors, and any frame-time changes. Preferring Vulkan does not guarantee GPU execution. Switch back to CPU if you see stutters or transcription failures.
5. To remove the plugin, follow the [uninstall guide](wiki/Privacy-and-data.md#uninstalling-2p). It explains how to remove saved accounts, history, and optional models separately.

If 2P reports that no audio was captured, check SteamOS microphone input and mute settings, and confirm that `parec` or `pw-record` runs on the Deck. If `whisper-cli` is missing, verify that you installed the full ZIP. In Desktop Mode, run `~/homebrew/plugins/2P/bin/whisper-cli --help` to inspect startup errors. Leave SteamOS read-only protection enabled.

## Offline installation

When the Deck cannot reach Hugging Face, download the original file below on another device. Keep the exact filename, copy it to `~/.local/share/2p/models/` on the Deck, reopen the sidebar, and choose `Enable`. First use checks the SHA-256 hash. Make sure you save the binary model file rather than a web page HTML response. Legacy user-supplied GGML models go at `~/.local/share/2p/whisper.bin`, and you are responsible for checking their source and integrity.

| Model | File | SHA-256 |
| --- | --- | --- |
| Base Q5 | [ggml-base-q5_1.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin) | `422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898` |
| Small Q5 | [ggml-small-q5_1.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin) | `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb` |

## Verification

- Version 0.1.4 passed 79 Python tests and 20 frontend tests. Two packaging runs produced identical ZIPs. The runtime files match v0.1.3 byte for byte. The hardware checks below apply to the versions listed.
- Version 0.1.3 passed 79 Python tests and 20 frontend tests. A Steam Deck upgraded from 0.1.2 with its ChatGPT connection, current chat, and Whisper preferences intact. After reopening Quick Access, the sidebar followed Steam's `schinese` setting. Switching to English in the sidebar, choosing Simplified Chinese in full screen, and returning to System worked without restarting Steam. The sign-in callback was tested offline.
- In Gaming Mode, the player opened 2P and returned using only the controller. With 2P idle, Decky uninstalled the plugin. The panel and plugin directory disappeared. Reinstalling the verified v0.1.3 ZIP through Decky restored all 30 files byte for byte. ChatGPT stayed linked and local Whisper was ready. Settings, history, and model file metadata were unchanged.
- In a separate temporary home on the same Deck, the verified files started with no accounts, history, or installed voice models. The interface followed the system language, voice recognition defaulted to English, and the backend reached idle and shut down cleanly. The test used a stand-in for the Decky entry point and removed its temporary files. The live Decky reinstall retained the existing profile.
- On December 27, 2026, a Steam Deck OLED upgraded from v0.1.1 to v0.1.2 via Decky Loader from the verified ZIP. ChatGPT still reported as linked, and the existing local Whisper Chinese setting and readiness survived. All 76 Python tests and 17 frontend tests passed.
- The sidebar measured 300 x 390 CSS pixels with a 231 px message height, or 270 px when expanded. Normal, expanded, and full screen layouts each kept the input box, Y Voice, and ☰ Send visible with no outer scrolling. Simulated D-pad events on the physical Deck reached Full screen, More, History, and the workspace, and focus returned to Full screen.
- A simulated Menu press sent the local `/tree` command in each layout, cleared that draft, and left history unchanged. No live model calls ran during this check. Older test records below refer to previous versions only.

### Checking interface languages

After installing `2P-0.1.4.zip`, reopen Quick Access and check both languages before moving to the full checklist.

- In `More` → `Settings` → `Interface language`, verify that `System` follows Steam. Choose `简体中文` in the sidebar, switch to `English` in full screen, and reopen the panel to verify the saved choice. Check the sign-in page and controller hints for truncated labels.
- Verify that a new install defaults local voice to English, while an upgrade keeps any previously saved Chinese or `Auto` language choice.
- Send one message in English and one in another language to confirm that the assistant still answers in the player's language.
- Re-check D-pad navigation in the sidebar, `Expand` view, and `Full screen` view using physical buttons in a game, and verify sleep and wake behavior.

### ChatGPT sign-in checks

If the browser shows that your region is unsupported, return to 2P and select `Cancel sign-in`. While waiting for a browser callback, the sidebar can show only the waiting state. Keep browser URLs, authorization page screenshots, and account details out of bug reports.

When troubleshooting connectivity, separate the sign-in page, the callback, and account access. During earlier integration testing on this Deck, an anonymous script request to the authorization endpoint returned `530` (`cf_route_error`), while an HTML request following redirects opened the login page. Unauthenticated requests to the model endpoint returned `401`. Only seeing selectable models inside 2P after sign-in confirms that model fetching succeeded.

Also distinguish system Python from the Python bundled with Decky. On the test Deck, system Python loaded 118 CA certificates, whereas Decky's process started with an empty default trust store. 2P now loads `/etc/ssl/certs/ca-certificates.crt` only when the default trust store has zero CAs, keeping certificate chain and hostname verification enabled. Inside the plugin process, the public key endpoint returned `200`, a request missing an authorization code returned `400`, and an anonymous model request returned `401`. Keep certificate verification enabled.

Once the browser reports `2P received the sign-in callback`, close the page and check the authorization result in 2P. The temporary loopback port closes after the callback, so refreshing the old URL cannot retry. If token exchange fails, start sign-in again from 2P. If authorization succeeds without loading models, select `Refresh models`.

1. When upgrading from the 0.1.0 preview build, verify that an existing API key still shows as `Saved` and that prior service history opens without re-entering the key.
2. Open `More`, go to `Settings`, select `ChatGPT`, and choose `Continue with ChatGPT`. On the first try, select `Cancel sign-in` and verify that the old browser link stops working. Start again, sign in on the same Deck, and approve subscription access. If the browser does not jump back automatically, reopen it or open the temporary link locally on the Deck. Avoid opening that link on a phone. If switching to Desktop Mode restarts the plugin, restart sign-in in Desktop Big Picture Mode.
3. Return to the sidebar and check the initial notice, account label, and model list. Choose a model and select `Save`. Confirm that the `Chat` screen has no usage button in sidebar or `Full screen` views, and that `More` displays the current subscription, active model, and `Manage usage ↗`. Real prompts consume account quota, so test with a short non-private message first.
4. Confirm that the account and model persist after reopening the panel, reloading the plugin, and waking from sleep. Send another message after more than one hour to test token renewal. Confirm that histories stay separated across accounts.
5. Choose `Sign out` and confirm. Check that 2P requires signing in again. If signing out offline, verify the local-removal notice, then disconnect in ChatGPT settings once back online. Keep sign-in URLs, callback addresses, credential files, and personal data out of reports.

### First-run checklist

| Scenario | Steps and expected behavior |
| --- | --- |
| Startup | Open 2P from `…`. Confirm the mascot and two modes appear. Default view is the sidebar, and `Full screen` covers the game only when selected. Steam can open its on-screen keyboard during text entry. |
| Chat | After signing in or saving a model and API key, launch a game and ask "What game am I playing, and what is the AppID?" Check the sidebar title and answer. Plain text questions show no screenshot preview. |
| Code | Press R1 to switch to `Code` and select `Choose project folder`. Use the D-pad and A to open folders, B to go up, and L2 or R2 to page. Choose `Use this folder` to confirm or `Cancel` to keep the prior project. Changes in `Settings` require `Save`. |
| Message list | Request a long reply and scroll up with L2. Streaming output must leave your scroll position alone. Select `Jump to latest ↓` to resume following. |
| Sidebar height | Open a long thread, move focus between the top and bottom bars, and scroll with L2 and R2. Return from `More`, `History`, and `Full screen`. The header, composer, and `Send` button stay visible without scrolling the outer Decky container. |
| Expand | Add a draft and attachment, press R3 to open `Expand`, edit text, change attachments, and press Y to record, then Y again to transcribe. Press B to return. The draft and attachments remain and the game stays visible. Test `Send` under both default and higher UI scaling. |
| Send | In normal, expanded, and `Full screen` views, type `/tree`, close the keyboard, and press `☰` above the right stick. `History` opens locally with no model call. Sending is disabled when there is no draft text or attachment. It is also disabled while recording, generating, or approving. |
| Markdown | Check headings, inline bold, nested lists, tables, and code blocks. Long lines wrap inside the sidebar, and streaming replies match final styling. HTML and remote images neither execute nor auto-load. |
| Full screen | Open `Full screen` from normal or expanded sidebar. Move between the left rail and workspace with the D-pad, edit a draft, zoom a screenshot, press B once to close the preview, and press B again to return to the prior sidebar. Verify draft, attachments, keyboard, corner coverage, and bottom send bar. Switching windows during an approval must leave the decision waiting. |
| Thumbnails | Select a draft thumbnail to zoom, press B to close, and select `Remove` to verify it is excluded when sending. |
| Auto-read | With no private content on screen, ask "What does the icon in the top-right corner mean?" Check the notice that 2P read the current game screen and inspect the answer. Move in-game and ask "What about now?", switch games and ask how to proceed, and confirm a fresh capture matches the new game. While discussing code, ask "What about now?" and confirm the reply stays focused on code. Repeat with varied wording and note missed or unnecessary calls. When gallery images are attached or auto-read is off, the capture tool is unavailable. Switch to the Steam library with the game still running and ask about the game screen to confirm capture is refused while chat continues. Pressing X never captures a frame in any view. |
| Screenshots | Take a screenshot with Steam+R1, then open `More` and select `Screenshots`. Test with no game running and with different games active. Page with L2 and R2, pick across pages, and check order badges. Add selections to a draft, zoom a preview, switch to `Full screen`, adjust the selection, and press B to cancel and keep the original draft. Clearing attachments leaves Steam originals intact. Take extra care when previewing on a shared Deck with multiple Steam users. |
| Voice | Press Y, speak, and press B to cancel. Press Y again, check the displayed transcription service, and press Y to stop. Text lands in the draft without auto-sending. |
| Write approval | Ask 2P to write a single line `hello` to `hello.txt`. Deny once and confirm the file stays absent. Repeat and approve once, then verify the file contents. Approvals time out after five minutes. |
| Background tasks | Enter `!pwd` in `Code` mode and send. Close `…`, reopen, and approve to inspect the directory. Test `!sleep 10` for stopping and background completion. Run only commands you understand. |
| History | Select an older reply in `History` and ask a follow-up to confirm the original branch remains reachable. Reload the plugin and confirm completed history persists. Compaction calls the selected model and can incur charges. |
| Performance | In the same game scene, compare plugin off, idle, streaming reply, and local build. Record frame times, memory, and fan behavior. Low process priority provides no frame-rate guarantee. |
| Removal | Export any history you want to keep. Uninstall under Decky settings, `Plugins`, `2P`. Confirm no background process remains, and decide whether to keep settings, exports, and test projects. Leave personal working directories untouched. |

### Historical hardware tests

The records below were collected on December 26 to 27, 2026, on a Steam Deck OLED (Galileo) running SteamOS 3.9.10 (20261217.1), Steam stable channel, Gamescope 3.16.30.2, and Decky Loader v4.0.0. Connection used a Windows-paired SteamOS Devkit SSH session with Decky local ZIP installs and reloads. SteamOS read-only protection remained enabled.

#### 0.1.1 D-pad navigation fix and Steam game-exit freeze investigation

These observations used Steam Client build `1797911173` on December 26 to 27, 2026. All timestamps are Deck local time.

- `23:35:29` marked the last recorded 2P request. At `23:35:32`, Quick Access hid and the Steam virtual menu appeared afterward. At `23:35:37`, the Steam main menu opened. At `23:35:38`, shared UI JavaScript logging stopped. At `23:35:41`, Steam recorded game process removal. No normal main-menu hide event appeared until the renderer process was recovered at `23:43:23`.
- Steam's web renderer main thread pegged one CPU core, memory rose to about 3.8 GB, and both Quick Access and UI debugging stopped responding. SSH and the Decky service remained healthy. CSS Loader first logged a script call timeout at `23:35:47`, and a timeout alone cannot prove which component caused the freeze. Terminating only the stuck renderer process allowed Steam to recreate its UI. The tester physically pressed B and `…` to confirm recovery.
- Older 2P builds passed an invalid direction to `Focusable`. That Steam build logs `Unhandled flow-children` and falls back. Version 0.1.1 sets button rows and the `Full screen` split pane to `row`, sets sidebars, the `Full screen` navigation rail, and the workspace to `column`, and keeps `grid` for `Screenshots`. Across two identical rounds of sidebar, `Expand`, `More`, `Full screen`, and `Back` actions, both versions recorded 8 requests to 2P. Version 0.1.0 logged 63 errors and 0.1.1 logged 0 errors.

To test game exits, a timed Vulkan sample was launched through Steam, Quick Access was closed, and `Exit game` was selected and confirmed from the main menu. The table lists one verified exit per state. The control run kept the Decky service and 2P backend running while ensuring the client did not mount the 2P frontend. A separate attempt with a cached panel was excluded from the control. The preview build running during the original freeze had byte-for-byte identical frontend files to 0.1.0.

| State during manual exit | Flow-children errors | Outcome |
| --- | ---: | --- |
| No 2P frontend loaded | 0 | Normal exit |
| Opened and closed 2P 0.1.0 | 14 | Normal exit |
| Opened and closed 2P 0.1.1 | 0 | Normal exit |

In the 0.1.1 run, the main menu was already hidden when confirm was pressed, became visible again about 73 ms later, the sample left the running list about 251 ms later, and the menu hid again about 535 ms later. The 2P panel was unmounted by that point. Logging captured visibility and focus event counts with no video recording. The controlled runs reproduced neither the freeze nor the virtual menu, so rare interactions cannot be ruled out.

Current evidence aligns with a Steam window-focus issue during game exit. Traces on the same client build in [Valve issue 13679](https://github.com/ValveSoftware/steam-for-linux/issues/13679) show repeated focus and blur events after the main menu reappears. [Valve issue 13993](https://github.com/ValveSoftware/steam-for-linux/issues/13993) documents freezes even with Decky disabled. The local freeze left no stack trace naming a faulting function, and fixing the navigation error does not establish that the Steam freeze is resolved. Prefer the game's own quit menu, or return to the Steam home screen before exiting.

Version 0.1.1 passed 74 Python tests and 17 frontend tests. Simulated D-pad input on the Deck moved focus from `Expand` to `Full screen` and `More`, and inside `Full screen` moved down from `New chat` to `History` and right into the workspace. Leaving `Full screen` returned focus to the entry control. All 30 installed files matched the release archive. The SHA-256 hash was `e11603fc1d96a7148183bd4b793955804f64282043edf06f177c3919f5138079`.

#### 0.1.0 release archive review

- Two builds each passed 74 Python tests and 17 frontend tests and produced an identical 10,133,753-byte ZIP in the same WSL environment. The SHA-256 hash was `b7fe2ae302a604e4003c02aa1a28e2d4cc03b8461acc482bf070c0672cd22c0d`.
- In an isolated temporary directory on the Deck with sample data, a mock model, and an empty project, the release archive passed empty-state startup, screenshot selection, messages and branching, compaction, export, `Code` read/write and command approve/deny, and uninstall plus reload. Bundled `whisper-cli` with local Base Q5 transcribed synthetic English audio on CPU. The temporary directory was removed afterward.
- After upgrading Decky from the preview build, 0.1.0 appeared with the existing subscription still connected and local voice working. All 30 installed files matched the ZIP byte-for-byte. Only Python interpreter caches were added, and the temporary upload was removed.
- Outer and content heights measured 440 px in both normal and expanded sidebars, with a 0 px gap below the send row. `Full screen` covered the 854×534 logical window. All three layouts ran local `/tree` with simulated `☰` and registered `Send` hits 1 px inside the bottom edge. No view left stray draft text, and history node and message counts stayed unchanged. Three consecutive cycles of `Expand`, `Full screen`, `Back`, and close kept only one active panel, with seven status requests taking 2 to 4 ms.
- The installed agent passed six isolated screen-read decision checks using plugin asset images without reading or sending player screens. That review reused earlier live auth and chat results without spending additional subscription quota.

After recovery, four consecutive 10-second idle samples with Quick Access closed measured renderer main-thread CPU at 0.8% to 5.1% of one core and resident memory at 404 to 416 MiB. Those totals include Steam and other plugins.

#### Development checks

| Area | Recorded result |
| --- | --- |
| Build and load | Built on Debian 12 / WSL 2 with Node 24.12.0, Python 3.11, and CMake 3.25. All 74 Python tests and 17 frontend tests passed. All 30 installed files matched the ZIP. |
| Entry and sidebar | After setting the Decky list icon to `1em`, it measured 16×16 with its center 32 px from the left edge and 20 px from the top edge, matching 23 other plugins. Steam's shared script window measured 1×1 and the sidebar window measured 854×454. The 2P `Chat` page uses Decky's 20 px bottom padding and removes its own 4 px bottom margin. Outer content and container heights were 440 px with 0 page shift when focus reached the bottom bar. |
| Expand and Full screen | Normal and expanded message areas measured 231 and 270 CSS pixels. Both send rows spanned pixels 420 to 454 with 0 bottom gap and hit-tested `Send` 1 px from the bottom edge. L2 scrolling moved only the message area. `Full screen` filled the 854×534 logical window with clickable corners and bottom bar. Simulated D-pad navigation moved from the left rail to the composer, and both `History` and `Voice settings` returned properly. Exiting `Full screen` returned focus to the entry control while keeping expand state and edited drafts. |
| Send and usage | In normal, expanded, and `Full screen` views, simulated `☰` with the composer focused triggered local `/tree` and opened `History`. Empty drafts disabled `Send` and ignored duplicate button events. All three views exposed `Manage usage ↗` under `More` and closed it on return to `Chat`. Node and message counts stayed identical before and after. |
| Markdown | Body text on the Deck measured 16 px in sidebar and `Full screen` views. Bold text stayed inline at weight 700, and list markers and inline code rendered cleanly with no horizontal overflow. Headings, tables, blockquotes, nested lists, unclosed code blocks, and streaming replies were covered by frontend tests. |
| Code | Directory browsing, paging, cancel, and selection worked in sidebar and `Full screen` views. Reopening returned to the active project, and `Settings` cleared and saved the selection. File writes and commands required per-action approval with deny, approve once, and abort, preserving pending approvals when Quick Access closed. |
| Game capture baseline | An early manual build launched a timed Vulkan test app via Steam and captured distinct 1280×800 frames. It refused capture when switching to the Steam library while the game stayed running in the background. No frame was sent to a model. Newer builds let the agent call the same Gamescope capture path on demand. |
| Auto-read game screen | After remounting 2P on hardware, normal and expanded sidebar footers kept only voice and `Send`. `Settings` defaulted to auto-read enabled, and `Screenshots` stayed under `More`. Frontend tests covered `Full screen` entry and unbinding X. |
| Game switching and follow-ups | Older builds could skip screen reads after switching games. The updated design removed local phrase-based pre-capture. Six decisions were tested with the installed agent, an isolated temporary directory, a mock model, and plugin PNG assets. The same question tested simulated call and no-call outcomes, reading an image only after a tool request arrived. Game-switch cues, stale history frames, and foreground AppID mismatch refusals all passed. No player screen was captured or sent. This validated tool-call flow without measuring real-model miss rates. |
| Screenshots | Opened the Steam local gallery with no game running. Sidebar showed 4 images per page and `Full screen` showed 6 per page. Simulated D-pad navigation moved within columns, cross-page picks added items to drafts, and a 5th image was blocked at the 4-image cap. Zoom preview kept the composer and `Send` visible, L2 and R2 changed images, and B closed the preview. Canceling in `Full screen` preserved the prior selection. Clearing attachments left node and message counts unchanged. No gallery images were sent, and multi-image requests used local samples. |
| Local voice | Using Base Q5 on roughly 4.44 seconds of synthetic English audio, two CPU threads took about 0.76 s, while Vulkan took about 0.89 s on the first run and about 0.29 s on the second run. `Vulkan0` usage was confirmed. Both paths had transcription errors. A temporary audio device with `parec` verified discard, draft insertion, and no auto-send. Numbers reflect only this sample. |
| ChatGPT | The first run hit a region restriction, and after network adjustments Decky's default trust store was found empty. After the fix, the on-device browser showed the callback confirmation (in Chinese on that earlier build), completed subscription auth, and fetched 9 available models. Chat received replies and usage logs. Model counts depend on the account. |
| Subscription coding | Two inference rounds ran in an isolated empty project on a real subscription. After diff review, only `hello.txt` was approved, writing 5 bytes containing `hello`. The model received the tool result and replied `DEV_OK`. Original session and project settings were restored, and the test file and empty directory were removed. |

The tester confirmed that physical R1 and L1 switching worked, spoke Chinese into the built-in microphone, and pressed Y to transcribe locally into a draft with no auto-send. D-pad checks for the newer `Full screen` layout used simulated events. Physical in-game button checks for focus, input pass-through, frame times, and sleep and wake remain open. Test live accounts only within [OpenAI supported countries and regions](https://help.openai.com/en/articles/7947663-chatgpt-supported-countries) and enter credentials only in the Deck browser.

### Game screenshot check

When Quick Access opens on this Deck, `GAMESCOPE_FOCUSED_APP` follows input focus to Steam while the game remains visible underneath. Before and after capture, 2P compares `GAMESCOPE_FOCUSED_APP_GFX` against the game AppID. That property tracks the [underlying window selected by Gamescope](https://github.com/ValveSoftware/gamescope/blob/master/src/steamcompmgr.cpp#L5619-L5649) and matches [capture type 1](https://github.com/ValveSoftware/gamescope/blob/master/protocol/gamescope-control.xml). If the property is missing or the display switches, 2P refuses to attach the image. Auto-read sends one frame directly to the selected model, and rapid window switching can change what is on screen. To inspect images before sending, open `More`, go to `Settings`, select `Game screen`, turn auto-read `Off`, select `Save`, and use `Screenshots`.

## Known issues

- Steam Client build `1797911173` experienced a renderer freeze during game exit on December 26, 2026. Root cause remains unconfirmed, and the 0.1.1 navigation fix does not prove that the freeze is resolved. Prefer the game's own quit menu or return to the Steam home screen before exiting.
- Earlier 0.1.0 and preview builds logged `Unhandled flow-children` errors in Steam because of invalid `Focusable` directions. Version 0.1.1 fixed those directions for that build.
- Some Decky builds run Python with an empty default CA trust store. 2P falls back to `/etc/ssl/certs/ca-certificates.crt` only when the default store has zero CAs.
- Choosing Vulkan for local voice does not guarantee GPU execution, and transcription quality varies by model and audio. Switch back to CPU if stutters or errors occur.
- This build did not repeat checks for physical in-game focus, input pass-through, frame timing, sleep/wake, fresh account sign-in, actual voice input, or live screen questions.
- Rapid window switching during auto-read can capture an unintended frame. Turn auto-read `Off` under `More`, `Settings`, `Game screen` when you want manual review via `Screenshots`.
- On a shared Deck with multiple Steam users, check `Screenshots` previews carefully before attaching images.

## Reporting issues

Include the details below when opening a report.

- Deck model (LCD or OLED) plus SteamOS, Steam Client, and Decky Loader versions
- Screen, button presses, and reproduction steps
- Expected behavior and actual behavior
- Service name and model ID, with no API keys or credentials
- Whether the issue repeats reliably or appears in a fresh session or empty project
- Frame rate or frame time, memory usage, and any game input pass-through
