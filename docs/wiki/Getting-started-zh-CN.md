# 开始使用

[English](Getting-started.md) · [简体中文](Getting-started-zh-CN.md) · [首页](Home-zh-CN.md)

在已安装 Decky Loader 的 Steam Deck 上安装 2P v0.1.3，校验安装包，配置模型服务并确认首次回复。

## 准备与校验

开始前请确认 Deck 上已安装 Decky Loader。

1. 前往 [2P v0.1.3 发布页](https://github.com/zxypro1/decky-2p/releases/tag/v0.1.3) 下载 `2P-0.1.3.zip` 和 `2P-0.1.3.zip.sha256.txt`，放在同一目录。跳过源码 ZIP。
2. 在终端运行校验命令。

```bash
sha256sum -c 2P-0.1.3.zip.sha256.txt
```

看到 `2P-0.1.3.zip: OK` 表示文件校验通过。

## 安装或升级

1. 在 Decky 设置中开启开发者模式，进入开发者页面。
2. 选择从本地 ZIP 安装，选中 `2P-0.1.3.zip` 并确认。
3. 升级时用同样方式安装新压缩包。已有语音偏好会保留，首次使用本机语音默认语言为 `English`。

## 0.1.3 的界面语言

前往 `更多` → `设置` → `界面语言`，选择 `跟随系统`、`English` 或 `简体中文`。默认跟随 Steam 客户端语言。Steam 使用中文时显示简体中文，其他语言显示英文。选择后立即生效并自动保存，登录前也能切换。Whisper 的识别语言单独设置，助手仍会用你提问的语言回复。

如果当前界面是英文，依次选择 `More` → `Settings` → `Interface language` → `简体中文`。

## 配置模型服务

打开 `More`（更多）、`Settings`（设置）和 `Model provider`（模型服务）。本地工具运行在 Deck 上，模型推理由你所选的服务完成。

### 方式一 使用 ChatGPT 订阅登录

1. 选择 `ChatGPT`，点击 `Continue with ChatGPT`。
2. 在同一台 Deck 打开的浏览器里完成登录、选择工作区并授权给 2P。
3. 页面显示 `2P received the sign-in callback` 后，关闭浏览器并返回 2P。这句话只代表回调已到达 2P，请在插件里查看最终授权结果。
4. 选择可用模型，必要时点 `Refresh models` 刷新列表，最后点 `Save` 保存。

请求会使用订阅额度或已允许使用的点数，达到上限后会停止，不会自动改用 API Key。你可以在 `More` 中的 `Manage usage ↗` 查看用量。仅在登录期间，本机 `127.0.0.1` 会临时监听回调，最长 5 分钟。

### 方式二 使用 API Key 或兼容的本地服务

选择 OpenAI 或其他服务商，填写模型 ID 和 API Key 后点 `Save`。使用兼容接口时，可填写 HTTPS 地址或回环 HTTP 地址（例如 `http://127.0.0.1:11434/v1`），并填写已安装的模型名。

## 验证首次回复

在 `L1 Chat` 中输入 `Reply with OK`，按 `☰ Send` 发送。对话里出现 `OK` 即表示连接成功。插件支持中文输入，助手会按你的提问语言回复。

## 不要分享的内容

请勿转发临时登录链接、授权回调地址或 API Key。发送消息时，当前游戏名、AppID、会话上下文和已选截图会离开 Deck。`Game screen` 设为 `Auto` 时，模型按需请求一帧画面。`Code R1` 请只选择可信目录，批准命令后会以当前用户权限执行，可访问项目外文件和网络。本机设置和凭据未加密保存（目录权限 `0700`，文件权限 `0600`），插件不收集遥测数据。
