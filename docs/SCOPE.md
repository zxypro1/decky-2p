# 版本边界与路线

2P 的目标是让 Deck 玩家在 Quick Access 里完成日常对话和项目开发。首版按 [Pi 公开功能文档](https://docs.pi.dev/latest/how-pi-works) 列对照，独立实现，不复用 Pi 的源码、包、运行时或私有协议。没有做过同功能体积、内存或功耗对照，当前不能宣称已完整覆盖 Pi 或量化精简比例。

## 功能对照

| 能力 | 0.1.0-alpha.4 | 后续验收 |
| --- | --- | --- |
| 循环与流式显示 | 自有 Python 异步循环，SSE、按顺序执行多工具、取消、429/服务错误重试、插话与排队 | 超长上下文溢出恢复、按模型动态预算、挂起与重连 |
| 内置工具 | read、write、edit、bash、ls、find、grep。文本读取、字面搜索、glob、精确替换，写入和命令需逐条审批 | 大文件分页、正则、更多图像格式、与 Pi 工具参数兼容性测试 |
| 会话 | JSONL 父节点、继续、从历史分支、手动与按字符阈值压缩、Markdown 导出 | 搜索与命名、图形树、跨项目导入、HTML 分享、恢复中断中的工具结果 |
| 模型 | ChatGPT 订阅的 Responses 接口与模型列表，OpenAI、Grok、Gemini 的 Chat Completions 接口，Claude Messages 接口，可填其他兼容地址，推理强度随模型支持 | 更多原生协议和模型发现、成本和缓存估算、模型级推理配置 |
| 账号 | [ChatGPT 登录](https://developers.openai.com/siwc/token-sharing-open-source)、多账号、自动续期、退出，另有 API Key 和无密钥本机兼容端点 | 真机浏览器与真实授权待测。Claude、Grok 和 Antigravity 只采用提供商明确开放给第三方的接入方式。Gemini API 与 Antigravity 订阅分别处理 |
| 资源 | 项目根 AGENTS.md、按名称调用 SKILL.md、参数模板、@文件、!命令 | 分层指令、技能元数据发现、包管理、扩展事件、可注册工具及主题 |
| 交互 | 原生 Decky 侧栏、手柄、语音、手动游戏截图、当前游戏元数据，另有开发用交互式命令行、单次文本 / JSON、标准输入输出 RPC 和可导入的 Agent 类 | 完整 SDK、CLI 和 RPC 的协议兼容与事件流、扩展 UI。不会引入桌面全屏终端依赖 |
| 本机语音 | 内置 whisper.cpp，按需下载多语言 Base / Small Q5，校验、切换和删除，游戏名和项目名提示，低优先级 CPU 两线程或 Vulkan 优先，确认后填草稿 | 真机输入、短句准确率、延迟和帧时间，休眠与唤醒 |
| 安全与性能 | 指定项目、敏感路径限制、审批 ID、防止审批期间常规文件被改写、进程组超时、nice 和两线程构建提示 | 更强的进程隔离、减少大项目 IO、功耗和帧时间真机测量 |

游戏名称和 AppID 来自 SteamUIStore。模型可基于已有知识或主动提供的截图答题。本版没有在线攻略检索、自动读游戏内存、常驻录屏或后台监听麦克风。

## 开发用接口

入口 main.py 处理 Decky 的 request 调用，前端在面板可见且有任务时轮询，状态变更同时通过 phase 通知。py_modules/twop/service.py 是本地命令路由，agent.py 管理任务，providers.py 与 responses.py 负责传输，oidc.py 和 chatgpt.py 管理 OpenAI 授权，tools.py 负责项目读写和子进程。只能由用户主动调用 media.py 的录音、转写和截图操作。后端不会给模型开放这些按钮。

RPC 每行一个 JSON 请求，每行返回一个带 state 或 error 的结果。send 异步返回。之后用 state 查看 partial、pending、busy。审批请求中的 id 必须来自当前 pending。CLI 客户端需自行传入游戏上下文。以下各行是独立请求示意，模型名须与自己的服务器一致。

~~~json
{"op":"settings","provider":"Compatible","base":"http://127.0.0.1:11434/v1","model":"MODEL","mode":"chat"}
{"op":"send","game":{"id":"620","name":"Portal 2"},"text":"游戏名是什么？"}
{"op":"state"}
{"op":"abort"}
~~~

ChatGPT 登录由 chatgpt_login 发起，省略 account 会创建新注册。系统浏览器只需打开 state.chatgpt.link 指向的临时本机地址。不要把链接写入日志。轮询 state.chatgpt.action 直到为空，读取 accounts 中的账号和可用模型，通过 settings 提交 provider=ChatGPT、account 和 model。chatgpt_cancel 取消等待，chatgpt_models 刷新模型，chatgpt_logout 退出指定账号。不同插件或 CLI 实例请使用各自的设置目录。

语音入口由 voice.py 管理。读取 state.voice 检查 ready、installed、downloading 和 received。voice_download 使用 model=base 或 small，完成后自动启用。voice_cancel 取消下载，voice_delete 删除托管模型。voice_set 可更改 model、language（zh、en、auto）与 device（cpu、vulkan）。设置 model=cloud 需要独立的 OpenAI API Key。record 在启动时固定转写路径，传入 game 供本机识别提示使用。discard 丢弃，transcribe 返回 draft，二者都不会向对话发送消息。

这些接口由 2P 自行定义。没有实现 Pi RPC 的线协议兼容。开发工具不作为插件依赖安装。

## DeckyHub 发布前

- 在自己的 Steam Deck 上走完 [真机清单](DECK.md)。补齐新装、升级、回滚、卸载、睡眠唤醒、模型失败和手柄焦点记录。
- 确定公开仓库地址和项目许可，确认素材、依赖说明、隐私与命令风险提示。再核对仓库名和 ZIP 内的 package.json.repository。
- 复核 [DeckyHub 作者指南](https://deckyhub.com/authors.html) 与插件名唯一性。版本标签应匹配 package.json。发布包由同一份源码构建，一个 release 仅放一个安装 ZIP，检查 GitHub 的 SHA-256 摘要。测试包不直接登记为稳定版。
- 确认公开发布后向 registry 提交插件名 2P、仓库和分类。可用 assets/idle.png 作为 128×128 图标，注明为本项目生成的原创素材。没有自动发布工作流。
