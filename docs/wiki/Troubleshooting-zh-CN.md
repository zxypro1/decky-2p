# 故障排查

[English](Troubleshooting.md) · [简体中文](Troubleshooting-zh-CN.md) · [首页](Home-zh-CN.md)

这里汇总了 2P 0.1.2 在 Steam Deck 上的常见问题。如需下载安装包与校验文件，请访问 [2P v0.1.2](https://github.com/zxypro1/decky-2p/releases/tag/v0.1.2)。

## 为什么登录卡住或看不到模型？

浏览器提示 `2P received the sign-in callback` 仅表示回调到达了 2P。`127.0.0.1` 上的临时监听最长维持 5 分钟，回调完成、取消、超时或卸载插件后就会关闭，刷新旧链接会失败。请在同一个 Deck 上完成授权，不要转发临时链接或回调地址。

1. 打开 `More`，依次进入 `Settings`、`Model provider` 和 `Continue with ChatGPT`。
2. 在 Deck 上完成授权并关闭网页标签。
3. 若列表为空，点 `Refresh models`，选好模型后点 `Save`。

请勿关闭证书校验。当 Decky 缺少默认证书库时，2P 会加载 `/etc/ssl/certs/ca-certificates.crt`。从旧预览版升级时，原有 API Key 和历史都会保留。

## 为什么请求在额度用完时停止了？

打开 `More`，点 `Manage usage ↗` 前往 [ChatGPT settings](https://chatgpt.com/settings/usage)。请求会消耗订阅额度或已允许的点数，超限即停，不会自动改用 API Key。

## 为什么界面太挤、白屏或缺少设备工具？

Steam 键盘遮挡输入时，点 `Expand` 或 `Full screen` 放大工作区，按 `Collapse` 或 B 返回。切换视图前先完成或丢弃 `Y Voice` 录音。

若白屏或缺少 `whisper-cli`，请确认安装的是发布 ZIP 并已通过 SHA-256 校验，可在桌面模式运行 `~/homebrew/plugins/2P/bin/whisper-cli --help` 查看启动报错。实时画面读取依赖 `gamescopectl` 和 `xprop`，录音依赖 `parec` 或 `pw-record`。请保持 SteamOS 只读保护开启。

## 为什么截图或实时读屏失败？

实时读取需将 `Game screen` 设为 `Auto` 并保存，同时确认模型支持工具调用和图片输入。读取失败不会改读桌面或相册。在 `Screenshots` 中可切换 `This game` 和 `All games`。每次最多选 4 张 JPG、JPEG 或 PNG 图片，单个源文件不超过 32 MiB，大于 3 MiB 时会尝试通过 `ffmpeg` 在内存中缩小。

## 为什么语音输入没声音或卡顿？

检查 SteamOS 麦克风输入、静音状态，以及能否运行 `parec` 或 `pw-record`。首次使用本机语音默认设为 `English`，`Chinese` 和 `Auto` 仍可切换。若 `Download and enable` 失败，2P 不会切到云端，可把已校验的 `ggml-base-q5_1.bin` 或 `ggml-small-q5_1.bin` 放入 `~/.local/share/2p/models/`。若 `Prefer Vulkan` 卡顿或失败，在 `More` 的 `Voice settings` 中切回 `CPU · 2 threads`。

## 为什么 `Choose project folder` 里找不到我的目录？

选择器从家目录开始，会隐藏隐藏目录、符号链接和 2P 设置目录，也不允许直接选中家目录本身。进入目标项目后点 `Use this folder` 即可，后续可用 `Switch project` 切换。

## 如何安全地反馈问题？

1. 写明 2P 版本、所用模式（`L1 Chat` 或 `Code R1`）和复现步骤。
2. 说明预期结果和实际现象，例如 `Refresh models` 拉取失败。
3. 删除登录链接、回调地址、API Key、`chatgpt.json` 和个人截图。

## 如何在保留项目的前提下卸载 2P？

1. 卸载前请备份需要保留的项目和导出文件，并单独检查是否残留设置、语音模型权重和导出文件，切勿分享私人设置。
2. 需要的话，先在 `More` 的 `Voice settings` 中删除托管模型。
3. 在 Decky 中卸载 2P。
