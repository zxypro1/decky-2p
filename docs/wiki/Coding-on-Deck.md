# Coding on Deck

[English](Coding-on-Deck.md) · [简体中文](Coding-on-Deck-zh-CN.md) · [Home](Home.md)

`Code R1` lets 2P read, search, edit, and run commands in one project folder on your Steam Deck. `L1 Chat` cannot call project tools. File access, approvals, and subprocesses stay local, while model inference uses your configured provider.

## Choose a project folder

1. Press `R1` to enter `Code R1`, then choose `Choose project folder`.
2. Press `A` to enter a subfolder, `B` to go up, and `L2` or `R2` to turn pages.
3. Inside your project, select `Use this folder`.

Use `Switch project` to change folders, or set and clear a folder in `More`, then `Settings`, and press `Save`. The picker starts in your home directory and excludes the home root, hidden folders, symlinks, and 2P's settings folder. Browsing sends nothing to the model.

## Permissions and approvals

| Action | Default behavior |
| --- | --- |
| Read project text | Allowed by default |
| Edit files | Shows diff, needs `Allow once` or `Deny` |
| Run shell commands | Needs `Allow once` or `Deny` each time |

Edits refuse to overwrite if a file changes during approval. Sensitive-path filtering only reduces accidental reads. **Host commands have no security sandbox.** Approving a command runs the full line as the current user, with access to files outside the project and the network. 2P never requests root. Switching between `Expand`, `Collapse`, and `Full screen` never approves an action.

## Prompts, controls, and example

In `Code R1`, type `@src/main.py` to quote text, `!git status` to run a command after approval, `/skill:review` for `.agents/skills/review/SKILL.md`, or `/review` to expand `.2p/prompts/review.md` (`$1`, `$2`, `$@`). A root `AGENTS.md` joins coding instructions. Use `Queue` to wait for the active task, `Steer` to add input after the current tool ends, and `Compact` (or `/compact`) to summarize context. `/new` opens a chat and `/tree` browses branches.

For a safe test in a trusted folder, send `!git status` with `☰ Send`. 2P pauses for approval. Use the directional buttons to pick `Allow once` and expect verbatim output.

## Denying, stopping, and limits

Commands run at low priority with a 45-second timeout. Choose `Deny` to skip an action. Select `Stop` to try ending the running command group. Stopping cannot undo written files, sent requests, or provider charges.

## Data leaving the Deck

Each send includes the game name, AppID, chat context, and any tool outputs returned to the model, which may contain source code or secrets. Choose trusted projects only. 2P sends no telemetry. Custom OpenAI-compatible local servers keep inference local. Unencrypted config, credentials, and history live in `DECKY_PLUGIN_SETTINGS_DIR` (usually `~/homebrew/settings/2P`, mode `0700` and `0600`), readable by the same user and approved commands.
