# 语音输入

[English](Voice-input.md) · [简体中文](Voice-input-zh-CN.md) · [首页](Home-zh-CN.md)

2P 内置本机 `whisper.cpp`，无需 API Key 即可使用语音输入。转写按需启动，完成后立即退出，平时不会把模型常驻在内存中。

## 准备本机语音

1. 按 `Y`，或打开 `More` 后进入 `Voice settings`。
2. 选择 `Local Whisper`。在 Base Q5（约 60 MB）或 Small Q5（约 190 MB）旁选择 `Download and enable`。
3. 等待文件大小和 SHA-256 校验完成。下载期间随时可以取消。
4. 按 `B` 返回输入框。

首次使用本机语音时，默认语言为 `English`。已有语音偏好会被保留，`Chinese` 和 `Auto` 依然可以在 `Voice settings` 中选择，你也可以在此切换或删除已下载的模型。列表较长时用 `L2` 和 `R2` 翻页。

## 录音与转写

1. 按 `Y`（或选择 `Y Voice`），例如说一句「帮我看看下一个目标怎么完成」。
2. 再按 `Y` 开始转写，录音中按 `B` 丢弃。最长录音 30 秒，录满后仍需确认。收起侧栏会丢弃未确认的录音。
3. 转写结果会追加到草稿末尾，原有文字和已选截图都会保留。确认无误后按 `☰ Send` 发送。

当前游戏名以及 `Code R1` 模式下的项目目录名会作为本机识别提示。

## 离线安装模型

如果 Deck 无法访问 Hugging Face，可以在其他设备下载下表的原文件，保持文件名不变并放到 `~/.local/share/2p/models/`，重新打开侧栏后在 `Voice settings` 中启用。首次使用会核对 SHA-256，注意不要把下载网页的 HTML 当成模型。旧有的 `~/.local/share/2p/whisper.bin` 不会被 2P 删除，请自行确认其来源与完整性。

| 模型 | 文件 | SHA-256 |
| --- | --- | --- |
| Base Q5 | [ggml-base-q5_1.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin) | `422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898` |
| Small Q5 | [ggml-small-q5_1.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin) | `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb` |

## 性能与云端模式区别

默认使用低优先级的 `CPU · 2 threads`，短句会自动缩小识别窗口。`Prefer Vulkan` 会优先尝试 GPU，但不保证一定启用 GPU。若出现游戏卡顿或转写失败，请切回 `CPU · 2 threads`。

本机模式下音频只留在 Deck 上，临时 WAV 文件会在转写结束时删除。下载或识别失败不会自动切换到云端，已保存的 OpenAI API Key 也不会让录音自动上传。如果之前用过云端转写，需要在 `Voice settings` 中重新明确选择 OpenAI API。启用后，第二次按 `Y` 会把音频发送到 OpenAI 的 `gpt-transcribe`，按你的 API Key 单独计费，与 ChatGPT 登录彼此独立。

## 常见问题

提示没有录到声音时，请检查 SteamOS 麦克风输入和静音设置，并确认系统能运行 `parec` 或 `pw-record`。若缺少 `whisper-cli`，请从 [2P v0.1.4 发布页](https://github.com/zxypro1/decky-2p/releases/tag/v0.1.4) 重新安装完整 ZIP，并在桌面模式运行 `~/homebrew/plugins/2P/bin/whisper-cli --help` 查看启动报错。不要为插件关闭 SteamOS 只读保护。
