<div align="center">
  <img src="assets/idle.png" width="80" alt="2P">
  <h1>2P (Player Two)</h1>
  <p>An AI assistant for game help and coding in the Steam Deck sidebar.</p>
  <p><a href="https://github.com/zxypro1/decky-2p/releases/download/v0.1.4/2P-0.1.4.zip">Download v0.1.4</a> · <a href="docs/wiki/Home.md">English guide</a> · <a href="docs/wiki/Home-zh-CN.md">简体中文使用手册</a></p>
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/game-help.png">
    <img src="docs/images/2p-on-deck.gif" alt="Looping GIF shows a sidebar reply identifying 选项 as Options before the chat opens full screen.">
  </picture>
</div>

## Features

- **[Game help](docs/wiki/Game-screen-and-screenshots.md).** Ask "What does that icon mean?" Then move ahead and ask "What now?" 2P can check the current game screen on demand.
- **[Voice](docs/wiki/Voice-input.md).** <kbd>Y</kbd> opens voice setup the first time. Local Whisper transcribes your speech into an editable draft.
- **[Code](docs/wiki/Coding-on-Deck.md).** <kbd>R1</kbd> switches to Code. Pick a project folder so 2P can read files. Edits and shell commands require approval. Approved commands run without a sandbox.

| Sidebar | Game help | Full screen |
| :---: | :---: | :---: |
| [![The Steam Deck sidebar shows the draft 'Which one opens settings?' beside a Chinese game menu.](docs/images/sidebar.png)](docs/images/sidebar.png) | [![2P reads the menu and answers that the second item, 选项, opens settings.](docs/images/game-help.png)](docs/images/game-help.png) | [![The full-screen chat shows the same answer, with navigation on the left and voice input below.](docs/images/full-screen.png)](docs/images/full-screen.png) |

## Quickstart

1. Download and verify the ZIP with its [SHA-256 checksum](https://github.com/zxypro1/decky-2p/releases/download/v0.1.4/2P-0.1.4.zip.sha256.txt). Enable Developer Mode in Decky Loader and install the ZIP from the Developer tab without extracting it.
2. Open <kbd>…</kbd> → Decky → 2P → `More` → `Settings`. Sign in with ChatGPT, use an API key, or connect a compatible local server. Choose a model and `Save`.
3. Press the Menu button (<kbd>☰</kbd>) to send a question.

2P follows Steam’s language by default. To switch manually, open `More` → `Settings` → `Interface language` and choose `English` or `简体中文`.

> [!IMPORTANT]
> **Screen reading is on by default.** A model with tools and vision can request one game frame per question. 2P sends it to your provider without separate confirmation. Turn it off under `More` → `Settings` → `Game screen` → `Off` → `Save`. [Privacy and data](docs/wiki/Privacy-and-data.md).

2P runs without root. The ZIP includes [`whisper-cli`](scripts/build-whisper.sh), built from pinned source. Voice models are optional. See [third-party components](THIRD_PARTY.md) and [what stays on your Deck](docs/wiki/Privacy-and-data.md#uninstalling-2p).

[Installation and troubleshooting](docs/DECK.md) · [Building from source](docs/BUILD.md) · [Release notes](https://github.com/zxypro1/decky-2p/releases/latest)

## License

[Code · GPL-3.0-only](LICENSE) · [Documentation · CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Scope and attribution](LICENSING.md) · [Brand guidelines](BRANDING.md)
