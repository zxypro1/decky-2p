# Chat and controls

[English](Chat-and-controls.md) · [简体中文](Chat-and-controls-zh-CN.md) · [Home](Home.md)

Use controller shortcuts or buttons to switch modes, record voice, attach local screenshots, and control tasks.

## Button reference

| Control | Action |
| --- | --- |
| `L1 Chat` / `Code R1` | Switch chat and coding modes |
| `☰ Send` (Menu) | Send draft and screenshots (paused while recording, streaming, or approving) |
| `Y Voice` | Open `Voice settings`, or record (`Y`), transcribe (`Y`), and discard (`B`) |
| `More` (View) | Open `History`, `Settings`, `New chat`, `Screenshots`, and model name |
| `L2` / `R2` | Scroll messages, approvals, or pages |
| `Expand` / `Collapse` / `R3` | Hide or show mode bar |
| `Full screen` | Two-column layout (`B` steps back) |
| `Allow once` / `Deny` | Approve or reject actions |
| `Steer` / `Queue` / `Stop` | Guide next step, wait, or stop command group |

In `Code R1`, use `Choose project folder`, `Use this folder`, and `Switch project`. In `More` and `Screenshots`, filter `This game` or `All games` and pick up to 4 images with `Attach`, `Edit`, `Remove`, or `Clear`.

## Views and drafts

`Expand` hides the mode bar. `Full screen` shows modes, `History`, and `Settings` beside the chat. Both share drafts and pending screenshots without approving actions.

## Voice hotkeys

First `Y Voice` press opens `Voice settings`. Select `Base Q5` and `Download and enable` for `Local Whisper`. First-time setups default to `English`, preserving existing preferences. `Chinese`, `Auto`, `Prefer Vulkan`, and `CPU · 2 threads` stay available. Press `Y` to record (30 seconds max), `Y` to transcribe, or `B` to discard. Closing the sidebar drops unconfirmed audio. Finish or discard before switching views. Local audio stays on Deck and temporary WAV files delete afterward. OpenAI API voice sends audio when transcribing and bills separately.

## Reading long replies

Header, input, and `☰ Send` stay visible while replies scroll. Scrolling up holds position until you return to latest. Markdown renders headings, lists, quotes, tables, and code blocks. External images never auto-load and links stay plain text. Tool output and diffs stay raw.

## History and tasks

In `More` and `History` (`/tree`), branch messages, open `New chat` (`/new`), run `Compact` (`/compact`) to summarize context, or export to `Documents/2P`. Histories stay separate per mode, project, provider, and URL.

For example, send a note with `Steer` during a `Code R1` task. It applies after the active tool ends. `Queue` waits for task completion. `Stop` tries to end the command group without undoing files, requests, or charges.
