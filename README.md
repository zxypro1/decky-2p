<p align="center">
  <img src="assets/idle.png" width="88" alt="2P"/>
</p>

# 2P · Player Two

在游戏中按下 Steam Deck 的「…」，打开 Decky 侧栏。2P 能陪你聊一会儿，也能在 Deck 上的项目里改代码、跑测试。收起侧栏可以继续玩，后台遇到需要确认的操作会停下来等你。

**v0.1.0-alpha.2 · 私人侧载测试版**。已在 Linux 上跑通本地模拟服务和安装包导入测试。待验证真机、各家付费接口、手柄焦点与性能。尚未提交 DeckyHub。

| 对话 | 开发 |
| --- | --- |
| 聊任何话题，不开放本地工具 | 选择项目后可读取文件、搜索、编辑和运行命令 |
| 默认带上当前游戏名和 AppID | 同样默认带上当前游戏名和 AppID |
| 按 X 截图，预览后发送 | 按 X 截图，预览后发送 |

两种模式都不自动截屏。所有消息、设置、历史和审批都在 Quick Access 侧栏。启动输入时可能弹出 Steam 系统键盘。

## 先在自己的 Deck 上试

1. 已有 Decky Loader 的情况下，下载 **2P-0.1.0-alpha.2.zip** 到 Deck。保留压缩包，不要安装源码 ZIP。
2. 开启 Decky 设置里的开发者模式，进入开发者页，从本地 ZIP 安装并确认。版本不同若只提供 URL 安装，可参考 [真机测试](docs/DECK.md) 的回环地址方法。
3. 打开「… → Decky → 2P → 更多 → 设置 → 离线自检」。先拒绝，再点一次并允许。只在临时目录里写 test.txt，测试结束自动清理。全程不需要密钥。
4. 在设置中左右选择服务，填写可用的模型 ID 和 API Key，保存。自定义接口可填 OpenAI 兼容的 HTTPS 地址或回环 HTTP 地址，例如 http://127.0.0.1:11434/v1 并填写自己已安装的模型名。
5. 开发模式先选一个临时项目，例如家目录中的 Projects/2p-demo。使用没有密钥、个人文件和未备份工作的项目。**批准 Bash 相当于让当前用户执行整条命令，能访问项目外的文件和网络。**

更详细的测试、移除与反馈模板见 [docs/DECK.md](docs/DECK.md)。目前与 Pi 的能力对照、初版边界和发布准备见 [docs/SCOPE.md](docs/SCOPE.md)。

## 操作

消息区按侧栏实际高度伸缩，正文和输入框默认 16 px。向上翻看时，新输出不会抢走阅读位置，按「回到最新」恢复跟随。附图默认缩成一行，选择「放大预览」在侧栏内查看，按 B 收起。

| 按键或入口 | 功能 |
| --- | --- |
| 方向键 / A / B | 移动、确认、返回。审批时用方向键选拒绝或允许一次 |
| L1 / R1 | 对话 / 开发 |
| L2 / R2 | 向上 / 向下滚动消息和审批内容 |
| R3 / 展开 | 在侧栏内收起输入区和模式栏，让消息占满剩余空间。再按 R3 或 B 返回，草稿和待发截图保留 |
| 视图键 / 更多 | 打开历史、设置、新对话和最近的游戏截图，查看当前模型名 |
| ☰ | 发送草稿 |
| X / 截图 | 主动请求 Gamescope 的游戏画面。若失败可以先 Steam + R1，再按「更多 → 最近一张」手动选当前游戏截图 |
| Y / 语音 | 开始录音，再按 Y 转写，B 丢弃。录音最长 30 秒。收起侧栏会丢弃仍在录制的音频 |
| 插话 / 排队 | 在本轮工具结束后补充要求，或等当前任务结束再执行 |
| 更多 → 历史 | 从消息节点继续、开启新对话、压缩上下文、把当前分支导出到 Documents/2P |
| 更多 → 设置 | 选择服务、编辑模型 ID、管理密钥、设置项目、离线自检 |

命令也能从输入框使用。/new 开新会话，/tree 查看分支，/compact 调用模型总结上下文。开发模式下，@src/main.py 引用文本，!git status 逐条审批后执行，/skill:review 调用项目 .agents/skills/review/SKILL.md，/review 可展开 .2p/prompts/review.md 内的 $1、$2、$@。项目根目录的 AGENTS.md 会加入开发指令。

## 本机、模型和隐私

- Agent 循环、文件访问、子进程、审批和历史在 Deck 上。模型推理由所选服务承担。插件不下载模型，不要求安装 Pi、Node、Codex 或 Claude Code。把自定义服务指向本机模型服务器可在本地推理，需模型支持流式聊天、工具和所用的图片格式。
- 内置 OpenAI、Claude、Grok、Gemini 和 OpenAI 兼容接口。首版使用 API Key。没有接入 ChatGPT、Claude 或 Grok 网页订阅登录，也不把 Gemini API 当成 Antigravity 登录。模型名可自行更改。
- 语音优先检测 PATH 内的 whisper-cli 和 ~/.local/share/2p/whisper.bin。两者同时存在时走本地，失败不会自动上传。否则需 OpenAI API Key，按「转写」才把音频发给 OpenAI 的 gpt-transcribe。文字先进入草稿。临时 WAV 在本地转写结束后清理。
- 发送时会包含游戏名、AppID 和当前会话上下文。开发模式默认允许模型读取指定项目的普通文本，工具输出可能包含源码和隐私数据并发给所选服务。敏感路径过滤只能降低误读风险。仅选可信项目，命令、语音、截图和服务都需自行审查。无遥测。
- 截图由用户按键请求并预览，只有点击发送后才用于这一次任务。图片可能随该任务的多轮模型调用重复发送。不会把图片写入聊天历史或带到下一条消息。用 Steam 自己的截图键生成的图片仍留在 Steam 相册里。
- 设置文件 config.json 与本地历史 sessions.jsonl 在 DECKY_PLUGIN_SETTINGS_DIR 中，通常为 ~/homebrew/settings/2P。目录权限 0700，文件权限 0600，**未加密**。同一用户和经批准的主机命令可能读取这些数据。聊天按模式、项目、服务及自定义地址分开，重启可恢复已落盘的历史。任务不会在插件卸载或设备重启后自动恢复运行。
- 不申请 root。常规写入展示差异，审批时若文件变动会拒绝覆盖。Bash 以低优先级运行，45 秒超时。点击停止会尝试结束在运行的命令组，无法撤销已写入的文件、已发送的请求和已产生的费用。没有独立安全沙箱。

## 构建

使用 Linux、Node.js 22 或 24、npm 和 Python 3.11+。前端只使用 Decky 官方组件，Python 后端只依赖标准库和 Loader 提供的 decky。

~~~bash
npm ci
npm run package
cd release
sha256sum -c 2P-0.1.0-alpha.2.zip.sha256.txt
~~~

打包包括类型检查、Rollup、Python 测试、编译产物的模拟 Decky 交互和隔离导入测试。安装包只包含 2P/ 目录下的运行文件及版权说明。测试只访问本机模拟服务。

可在仓库外的项目上使用开发用终端入口。它与插件共享实现，运行状态默认独立。

~~~bash
PYTHONPATH=py_modules python3 -m twop --help
PYTHONPATH=py_modules python3 -m twop --provider Compatible --base http://127.0.0.1:11434/v1 --model MODEL
printf '%s\n' '{"op":"state"}' | PYTHONPATH=py_modules python3 -m twop --rpc
~~~

可通过 TWOP_API_KEY 为非 RPC 命令提供临时密钥。单次提示词模式默认拒绝写入和命令。RPC 走标准输入输出，每行一个 JSON 对象，没有监听网络端口。示例和接口说明见 [docs/SCOPE.md](docs/SCOPE.md)。
