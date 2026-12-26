# 2P v0.1.3 · English and Simplified Chinese

2P now supports English and Simplified Chinese across the interface.

**[Download 2P-0.1.3.zip](https://github.com/zxypro1/decky-2p/releases/download/v0.1.3/2P-0.1.3.zip)** · [SHA-256 checksum](https://github.com/zxypro1/decky-2p/releases/download/v0.1.3/2P-0.1.3.zip.sha256.txt)

## Language

Open `More` → `Settings` → `Interface language`. By default, `System` shows Simplified Chinese when Steam is set to a Chinese language and English otherwise. Choose `English` or `简体中文` to override it. Your choice takes effect immediately and stays saved, even before you sign in to ChatGPT.

Both languages cover the sidebar, full screen, controller hints, background notifications, local sign-in callback, and built-in error messages. Assistant replies still follow the question. Whisper recognition language remains separate.

## Install or upgrade

Finish any active tasks in 2P. Save both files to `~/Downloads` on your Steam Deck, then run the following in Konsole.

```bash
cd ~/Downloads
sha256sum -c 2P-0.1.3.zip.sha256.txt
```

Once you see `2P-0.1.3.zip: OK`, enable Developer Mode in Decky Loader and install the ZIP from the Developer tab without extracting it. If the old panel is still visible, close and reopen Quick Access.

**SHA-256** `e2490ef6d9491e62b0e194cda5dd2c25b587846d97a68232045c7e615c02c4d8`

## Verification

79 Python tests and 20 frontend tests passed. On Steam Deck, upgrading from v0.1.2 preserved the ChatGPT connection, active chat, and local Whisper preferences. We verified language switching in the sidebar and full screen. The sign-in callback was tested offline.

## 简体中文

2P 现已支持简体中文和英文界面。默认选项 `跟随系统` 会根据 Steam 客户端语言显示简体中文或英文。若当前界面是英文，可在 `More` → `Settings` → `Interface language` 选择 `简体中文`。切换后，入口是 `更多` → `设置` → `界面语言`。选择会立即生效并保存，登录 ChatGPT 前也能切换。

助手仍会用你提问的语言回复，Whisper 语音识别语言可单独设置。

安装或升级前，请先结束 2P 中正在运行的任务。按上方命令校验安装包，看到 `OK` 后，在 Decky Loader 开启开发者模式，从开发者页面直接安装 `2P-0.1.3.zip`，无需解压。若仍显示旧面板，请按 `…` 收起再打开快捷菜单。

[English guide](https://github.com/zxypro1/decky-2p/blob/v0.1.3/docs/wiki/Getting-started.md) · [简体中文使用手册](https://github.com/zxypro1/decky-2p/blob/v0.1.3/docs/wiki/Getting-started-zh-CN.md) · [Full changelog](https://github.com/zxypro1/decky-2p/compare/v0.1.2...v0.1.3)
