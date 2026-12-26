# 隐私与数据

[English](Privacy-and-data.md) · [简体中文](Privacy-and-data-zh-CN.md) · [首页](Home-zh-CN.md)

2P 0.1.4 是独立的 Decky 插件，把本机工具执行和模型服务推理分开处理。插件没有遥测、内置网页搜索或后台持续录屏。

## 本机工具与模型推理

Agent 循环、文件读取、命令执行、审批、历史记录、目录浏览、相册浏览和 `Local Whisper` 都在 Steam Deck 上运行，模型推理由你选择的服务承担。如果把自定义 OpenAI 兼容服务指向 `http://127.0.0.1:11434/v1` 等本机地址，推理也会留在设备上。

| 数据 | 本机状态 | 何时离开 Deck |
| --- | --- | --- |
| 提问、上下文、游戏名、AppID | 保存于本地历史 | 按下 `☰ Send` 时 |
| 项目文本文件与工具输出 | 仅在本机读取 | `Code R1` 任务执行期间 |
| 实时游戏画面 | 仅暂存内存 | `Game screen` 为 `Auto` 时每条提问最多一次 |
| 已选 `Screenshots` | 原图留在 Steam | 按下 `☰ Send` 及多轮工具调用期间 |
| `Local Whisper` 音频 | 临时 WAV 用后删除 | 永不离开设备 |

`L1 Chat` 禁止调用项目工具。`Code R1` 会读取所选目录内的普通文本，工具输出可能包含源码或隐私内容，敏感路径过滤只能降低误读风险。每次发送都会重新读取当前游戏名和 AppID。首次使用本机语音默认设为 `English`，原有偏好会保留，`Chinese` 和 `Auto` 仍可随时切换。助手会用你的语言回复并支持中文输入。

## 关闭自动读取画面

开启 `Auto` 后，提问「这个图标是什么意思？」可能触发一次取帧，对话中会显示 `Game screen captured`。取帧前后都会核对当前游戏窗口，失败不会改读桌面或相册。内存中只保留一个用于比对画面是否变化的哈希值。已选 `Screenshots` 的问题不会再读实时画面。

1. 打开 `More`，进入 `Settings` 和 `Game screen`。
2. 选择 `Off`，再点 `Save`。
3. 再次提问。此时 2P 只会发送文字和游戏信息。

## 本地存储、退出与语音边界

设置和历史以未加密方式保存在 `DECKY_PLUGIN_SETTINGS_DIR`（通常为 `~/homebrew/settings/2P`，目录权限 `0700`，文件权限 `0600`），包含 `config.json`、`voice.json`、`chatgpt.json` 和 `sessions.jsonl`。托管语音模型位于 `~/.local/share/2p/models/`，自备的 `~/.local/share/2p/whisper.bin` 不会被修改。导出的对话分支保存在 `Documents/2P`。

退出登录会尝试撤销续期令牌并移除本机凭据，同时保留历史和账号注册对应关系。若断网退出，请在 [ChatGPT settings](https://chatgpt.com/settings/usage) 中断开连接。`Local Whisper` 失败时不会切换到云端。旧版云端转写用户需在 `Voice settings` 重新明确选择 OpenAI API。该模式与 ChatGPT 登录相互独立，会在第二次按 `Y Voice` 时将音频发往 `gpt-transcribe`，按 API Key 计费。

## 卸载 2P

Decky 升级插件时也会调用卸载流程。为保留设置和历史记录，2P 把这些数据存放在插件目录之外。

1. 停止正在进行的任务、录音和模型下载。如需解除 ChatGPT 授权，请联网后逐个选择「退出账号」。如需释放模型占用的空间，可在「语音设置」中删除下载的模型。
2. 在 Decky 设置中卸载 2P。此操作会移除插件及内置的语音识别程序。
3. **可选，仅在卸载完成后操作。** 如需清除已保存的密钥、登录信息、偏好和历史记录，请核对路径后只删除 2P 的设置目录，通常是 `~/homebrew/settings/2P`。剩余的托管模型在 `~/.local/share/2p/models/`。

自备的 `~/.local/share/2p/whisper.bin`、`~/Documents/2P` 中导出的对话和项目文件可继续保留。

## 共用设备与命令风险

同一 Linux 用户或经批准的命令可以读取未加密的设置和历史。`Screenshots` 扫描本机 Steam 目录，共用 Deck 时可能看到其他本地用户保存的图片。

2P 不申请 root，也没有独立沙箱。点 `Allow once` 会以当前用户执行整条 Bash 命令，可访问项目外文件和网络，以低优先级运行并设有 45 秒超时。`Stop task` 无法撤销已写入的文件、已发送的请求或已产生的费用。按下 `☰ Send` 前请用 `Edit`、`Remove` 或 `Clear` 检查草稿附件，留意对话中的 `Game screen captured` 提示，并核对转写文字与命令差异。历史记录只保留来源游戏名，不保存已发图片。
