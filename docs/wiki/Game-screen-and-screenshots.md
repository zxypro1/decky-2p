# Game screen and screenshots

[English](Game-screen-and-screenshots.md) · [简体中文](Game-screen-and-screenshots-zh-CN.md) · [Home](Home.md)

2P shares game visuals in two ways. Live reads capture one frame during game questions. `Screenshots` lets you attach saved Steam captures. Both work in `L1 Chat` and `Code R1`. There is no always-on capture or built-in web search.

## Live reads vs local album

| Item | Live read | `Screenshots` |
| --- | --- | --- |
| Trigger | Model request | Manual selection |
| Limit | One frame per send | Up to four files |
| In history | No | Source game only |

## Walkthrough

1. Launch a game and open 2P in `L1 Chat`.
2. Ask what an icon means and press `☰ Send`. A capture displays `Game screen captured`.
3. Move somewhere new and ask what to do next. The `game-screen` skill prompts `read_game_screen` again for scene-based advice.
4. Change games and ask again. 2P refreshes the game name and AppID on every send and directs the model to follow the new game.

In `Code R1`, game questions can trigger live reads, while project commands and file references do not.

## Opt out

1. Open `More`, then `Settings`, then `Game screen`.
2. Select `Off` and press `Save`.

## Local screenshots

1. Open `More`, then `Screenshots` (also in `Full screen`). It works with no game running.
2. During gameplay, choose `This game` or `All games`. Press `A` to pick up to four files sorted newest first, numbered by send order. Use `L2` and `R2` to turn pages.
3. Press `Attach`. Use `Steam + R1` to save new captures first.
4. Select a draft thumbnail to zoom (`L2` and `R2` switch, `B` closes). Adjust with `Edit`, `Remove`, or `Clear`.

2P scans Steam's local folder for JPG, JPEG, and PNG files up to 32 MiB and skips cloud images. Shared Decks may list other local Steam users' captures. System `ffmpeg` resizes files over 3 MiB in memory, leaving originals untouched. Multi-image support depends on your model.

## Limits, privacy, and recovery

`Game screen` defaults to `Auto` and needs tool calling plus image input. Models can skip reads or misread text limits, and games can show personal data.

Browsing and previews stay local. Live frames and sent attachments leave the Deck with the game name and AppID for your configured provider. Live reads verify Gamescope and AppID before and after capture, serve one inference, and are never saved. Only an in-memory value detects identical frames. Attachments may re-send during multi-step tasks and never carry into later messages.

If a read fails, 2P never falls back to the desktop or album. Verify tool and image support, retry, or attach a `Steam + R1` JPG, JPEG, or PNG under 32 MiB via `Screenshots`.
