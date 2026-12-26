# Voice input

[English](Voice-input.md) · [简体中文](Voice-input-zh-CN.md) · [Home](Home.md)

2P bundles local `whisper.cpp` for voice input without an API key. Transcription runs on demand and exits afterward, with no model kept loaded.

## Set up local voice

1. Press `Y`, or open `More` and then `Voice settings`.
2. Choose `Local Whisper`. Next to Base Q5 (about 60 MB) or Small Q5 (about 190 MB), select `Download and enable`.
3. Wait for size and SHA-256 verification to finish. You can cancel while downloading.
4. Press `B` to return to the input box.

First-time local voice defaults to `English`. Existing voice preferences are preserved, and `Chinese` and `Auto` stay available in `Voice settings`, where you can switch or delete downloaded models. Use `L2` and `R2` to scroll.

## Record a message

1. Press `Y` (or `Y Voice`) and say "Explain the next objective."
2. Press `Y` to transcribe, or `B` to discard. Recordings cap at 30 seconds and wait for confirmation. Closing the sidebar discards unconfirmed audio.
3. Expect the transcript to append to your draft, keeping existing text and screenshots. Review it, then press `☰ Send`.

The current game name and, in `Code R1`, the project folder name act as local recognition hints.

## Offline model installation

If Hugging Face is unreachable, download the raw file on another device, keep its exact filename, and copy it into `~/.local/share/2p/models/`. Reopen the sidebar and enable it in `Voice settings`. 2P verifies SHA-256 on first use. Never save an HTML page as the model. A legacy `~/.local/share/2p/whisper.bin` stays untouched by 2P, and you should verify its source yourself.

| Model | File | SHA-256 |
| --- | --- | --- |
| Base Q5 | [ggml-base-q5_1.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin) | `422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898` |
| Small Q5 | [ggml-small-q5_1.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin) | `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb` |

## Performance and cloud difference

`CPU · 2 threads` is the low-priority default, and short clips shrink the window. `Prefer Vulkan` requests GPU use without guaranteeing it. Switch back to `CPU · 2 threads` on stutter or failure.

Local audio stays on the Deck, and temporary WAV files delete after transcription. Failures never fall back to the cloud, and saved OpenAI API keys never route audio online automatically. Earlier cloud-voice users must re-select OpenAI API in `Voice settings`. Then the second `Y` press sends audio to OpenAI `gpt-transcribe`, billed via your API key separately from ChatGPT sign-in.

## Troubleshooting

For missing audio, check SteamOS microphone and mute settings, and confirm `parec` or `pw-record` runs. For a missing `whisper-cli`, install the full ZIP from [the 2P v0.1.3 release](https://github.com/zxypro1/decky-2p/releases/tag/v0.1.3) and run `~/homebrew/plugins/2P/bin/whisper-cli --help` in desktop mode. Keep SteamOS read-only protection enabled.
