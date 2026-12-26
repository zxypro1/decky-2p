# 2P (Player Two)

[English](Home.md) · [简体中文](Home-zh-CN.md)

## 目录

1. [开始使用](Getting-started-zh-CN.md)
2. [对话与操作](Chat-and-controls-zh-CN.md)
3. [游戏画面与本地截图](Game-screen-and-screenshots-zh-CN.md)
4. [语音输入](Voice-input-zh-CN.md)
5. [在 Deck 上开发](Coding-on-Deck-zh-CN.md)
6. [隐私与数据](Privacy-and-data-zh-CN.md)
7. [故障排查](Troubleshooting-zh-CN.md)

2P 是一款面向 Steam Deck 的独立 Decky 插件。本地工具运行在 Deck 上，模型推理由你选择的模型服务完成。助手会用你提问的语言回复。界面[默认跟随 Steam，也可以手动选择简体中文或英文](Getting-started-zh-CN.md#界面语言)。插件不内置网页搜索，也不会持续录屏。

## 60 秒上手

1. 在游戏中按下 `…` 键，打开 Decky 侧栏里的 2P。
2. 选择 `L1 Chat`（对话）或 `Code R1`（开发）。
3. 输入问题并按 `☰ Send` 发送。例如，你可以问右上角的图标是什么意思。模型读取画面时，对话会显示 `Game screen captured`。
4. 收起侧栏即可继续游玩。需要确认的操作会暂停，等你处理。

## 如何选择对话与开发

| 模式 | 权限 | 默认上下文 |
| --- | --- | --- |
| `L1 Chat` | 无法调用项目工具 | 当前游戏名和 AppID |
| `Code R1` | 选择项目后可读取、编辑和运行命令 | 当前游戏名和 AppID |

## 画面隐私提示

`Game screen`（游戏画面）默认设为 `Auto`（自动）。模型调用读取工具时，2P 会将一帧游戏画面发送给当前服务。如需关闭自动读取，请依次进入 `More`、`Settings` 和 `Game screen`，选择 `Off` 后点 `Save`。

## 转载或翻译手册

原创文字 © 2026 zxypro1 和 2P 贡献者，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。转载和翻译时可参考[署名示例](../../LICENSING.md#文档)。标志和截图的使用见[品牌使用说明](../../BRANDING.md#2p-品牌使用说明)。
