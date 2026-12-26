# 2P v0.1.4 · Licensing and release checks

2P v0.1.4 updates licensing, documentation, and packaging for Steam Deck. The frontend, Python code, bundled Whisper executable, and artwork are byte-for-byte identical to v0.1.3. If you already use v0.1.3, this update is optional.

**[Download 2P-0.1.4.zip](https://github.com/zxypro1/decky-2p/releases/download/v0.1.4/2P-0.1.4.zip)** · [SHA-256 checksum](https://github.com/zxypro1/decky-2p/releases/download/v0.1.4/2P-0.1.4.zip.sha256.txt)

## What changed

- Original plugin code, scripts, tests, and the built-in game screen skill use [GPL-3.0-only](https://github.com/zxypro1/decky-2p/blob/v0.1.4/LICENSE). Original README and documentation text, including translations, use Creative Commons Attribution 4.0 ([CC BY 4.0](https://github.com/zxypro1/decky-2p/blob/v0.1.4/LICENSING.md)).
- [Brand guidelines](https://github.com/zxypro1/decky-2p/blob/v0.1.4/BRANDING.md) explain how plugin directories, reviewers, and forks can use the 2P name and artwork. The ZIP includes these notices and the [third-party terms](https://github.com/zxypro1/decky-2p/blob/v0.1.4/THIRD_PARTY.md).
- The build uses updated dependencies. The packager checks the repository, version, and required license notices. If a release tag is supplied, it must match the package version.
- The English and Chinese guides explain [what stays on your Deck](https://github.com/zxypro1/decky-2p/blob/v0.1.4/docs/wiki/Privacy-and-data.md#uninstalling-2p) after uninstalling 2P and how to remove it.

## Install or upgrade

Finish any active tasks in 2P. Save the ZIP and checksum file to `~/Downloads` on your Steam Deck. Open Konsole and run the following commands.

```bash
cd ~/Downloads
sha256sum -c 2P-0.1.4.zip.sha256.txt
```

Once you see `2P-0.1.4.zip: OK`, enable Developer Mode in Decky Loader and install the ZIP from the Developer tab. You can upgrade in place without extracting the ZIP or uninstalling 2P.

**SHA-256** `99889e71d6e70beb59c7c405503dc66d9bf50b5b557a4c63b5447d3653a4e441`

## Verification

All 79 Python tests and 20 frontend tests passed. Packaging twice produced identical ZIPs. The release passed the DeckyHub registry's offline ZIP check. The most recent [Steam Deck tests](https://github.com/zxypro1/decky-2p/blob/v0.1.4/docs/DECK.md#verification) were on v0.1.3.

[Corresponding source for v0.1.4](https://github.com/zxypro1/decky-2p/archive/refs/tags/v0.1.4.tar.gz) · [Build instructions](https://github.com/zxypro1/decky-2p/blob/v0.1.4/docs/BUILD.md) · [Full changelog](https://github.com/zxypro1/decky-2p/compare/v0.1.3...v0.1.4)

## 简体中文

2P v0.1.4 更新了授权说明、文档和打包流程。前端、Python 后端、内置 Whisper 可执行文件和美术素材均与 v0.1.3 逐字节一致。正在使用 v0.1.3 的用户可按需升级。

- 原创插件代码、脚本、测试和内置游戏画面技能采用 GPL-3.0-only，原创 README 与文档（含译文）采用 CC BY 4.0。
- [品牌指南](https://github.com/zxypro1/decky-2p/blob/v0.1.4/BRANDING.md) 说明了插件目录、评测作者和分支项目如何使用 2P 名称和图标。授权声明及第三方许可说明均随安装包提供。
- 更新了构建依赖，打包时会核对仓库、版本号和授权文件。如果指定了发布标签，还会检查它是否与版本号一致。中英文手册补充了[卸载后保留的数据和清理方法](https://github.com/zxypro1/decky-2p/blob/v0.1.4/docs/wiki/Privacy-and-data-zh-CN.md#卸载-2p)。

升级前先结束 2P 中正在运行的任务。将 [安装包](https://github.com/zxypro1/decky-2p/releases/download/v0.1.4/2P-0.1.4.zip) 和 [校验文件](https://github.com/zxypro1/decky-2p/releases/download/v0.1.4/2P-0.1.4.zip.sha256.txt) 保存到 Steam Deck 的 `~/Downloads`，在 Konsole 中运行上方命令。看到 `OK` 后，在 Decky Loader 中开启开发者模式，从开发者页面直接安装 ZIP，无需解压或先卸载。

本次通过了 79 个 Python 测试、20 个前端测试和 DeckyHub 离线安装包检查。两次打包结果完全一致。最近一次真机验证使用的是 v0.1.3。

[English guide](https://github.com/zxypro1/decky-2p/blob/v0.1.4/docs/wiki/Getting-started.md) · [简体中文使用手册](https://github.com/zxypro1/decky-2p/blob/v0.1.4/docs/wiki/Getting-started-zh-CN.md)
