# 2P (Player Two)

[English](Home.md) · [简体中文](Home-zh-CN.md)

## User guide

1. [Getting started](Getting-started.md)
2. [Chat and controls](Chat-and-controls.md)
3. [Game screen and screenshots](Game-screen-and-screenshots.md)
4. [Voice input](Voice-input.md)
5. [Coding on Deck](Coding-on-Deck.md)
6. [Privacy and data](Privacy-and-data.md)
7. [Troubleshooting](Troubleshooting.md)

2P is an independent Decky plugin for Steam Deck. Local tools run on the Deck, and your chosen model provider runs inference. The assistant replies in your language. You can [follow Steam or select English or Simplified Chinese](Getting-started.md#interface-language). There is no built-in web search or always-on game capture.

## 60-second walkthrough

1. Press the `…` button in game and open 2P in the Decky sidebar.
2. Pick `L1 Chat` or `Code R1`.
3. Ask a question and press `☰ Send`. For example, ask what a top-right icon means. If the model reads a frame, the chat shows `Game screen captured`.
4. Close the sidebar to keep playing. Tasks that need approval pause until you decide.

## Choosing Chat or Code

| Mode | Access | Default context |
| --- | --- | --- |
| `L1 Chat` | No project tools | Current game name and AppID |
| `Code R1` | Reads, edits, and runs commands in a chosen project | Current game name and AppID |

## Screen privacy

`Game screen` defaults to `Auto`. When the model calls the screen tool, 2P sends one frame to your provider. To stop automatic captures, open `More`, `Settings`, and `Game screen`, pick `Off`, and press `Save`.

## Reusing this guide

Original text © 2026 zxypro1 and 2P contributors, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [how to credit the guide](../../LICENSING.md#documentation) and [how to use the logo and screenshots](../../BRANDING.md).
