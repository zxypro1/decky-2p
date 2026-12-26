# 对话与操作

[English](Chat-and-controls.md) · [简体中文](Chat-and-controls-zh-CN.md) · [首页](Home-zh-CN.md)

使用手柄快捷键或菜单按钮，即可切换模式、录入语音、添加本地截图和管理任务。

## 按键与入口

| 按键或按钮 | 作用 |
| --- | --- |
| `L1 Chat` / `Code R1` | 切换对话与开发模式 |
| `☰ Send` (菜单键) | 发送草稿与截图（录音、生成或审批期间不触发） |
| `Y Voice` | 首次打开 `Voice settings`，配置后按 `Y` 录音、再按 `Y` 转写、按 `B` 丢弃 |
| `More` (视图键) | 打开 `History`、`Settings`、`New chat`、`Screenshots` 并查看当前模型 |
| `L2` / `R2` | 滚动消息、审批内容或列表翻页 |
| `Expand` / `Collapse` / `R3` | 收起或恢复模式栏 |
| `Full screen` | 打开双栏界面（按 `B` 逐层返回） |
| `Allow once` / `Deny` | 允许一次或拒绝待审批操作 |
| `Steer` / `Queue` / `Stop` | 工具后插话、排队等待或尝试停止命令组 |

在 `Code R1` 中，用 `Choose project folder`、`Use this folder` 和 `Switch project` 管理当前项目。打开 `More` 中的 `Screenshots`，可切换 `This game`（仅看当前游戏）或 `All games`（全部游戏），用 `Attach`、`Edit`、`Remove` 和 `Clear` 选择最多 4 张本地截图。

## 视图与草稿

`Expand` 会收起模式栏。`Full screen` 在左侧显示模式、`History` 和 `Settings`，右侧显示当前对话。两种视图共用草稿和待发截图，切换视图不会自动批准操作。

## 语音快捷键

首次按 `Y Voice` 会打开 `Voice settings`。选择 `Base Q5` 并点 `Download and enable` 启用 `Local Whisper`。首次配置默认使用 `English`，已有偏好会保留，仍可选 `Chinese`、`Auto`、`Prefer Vulkan` 和 `CPU · 2 threads`。按 `Y` 录音（最长 30 秒），再按 `Y` 转写，按 `B` 丢弃。收起侧栏会丢弃未确认的录音，切换视图前请先完成或丢弃。本机录音留在 Deck 上，转写后删除临时 WAV。切换至 OpenAI API 语音时，按 `Y` 转写会发送音频并单独计费。

## 阅读长回复

标题、输入框和 `☰ Send` 会固定在屏幕内，回复内容在消息区滚动。上翻查看时不会跳走，点回到最新即可恢复跟随。Markdown 支持标题、列表、引用、表格和代码块。链接仅显示文字，不会自动加载外部图片。工具输出与差异保留原文。

## 历史记录与任务

在 `More` 和 `History`（`/tree`）中，可以从消息节点继续对话、打开 `New chat`（`/new`）、运行 `Compact`（`/compact`）让模型总结上下文，或导出到 `Documents/2P`。会话按模式、项目、服务商和自定义地址分别保存。

例如，在 `Code R1` 执行任务时用 `Steer` 发送一条说明，模型会在当前工具步骤结束后读取。使用 `Queue` 会等任务完成后再执行。点击 `Stop` 会尝试结束命令组，但无法撤销已写入的文件、已发出的请求和已产生的费用。
