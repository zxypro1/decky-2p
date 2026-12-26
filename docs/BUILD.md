# Building from source

[2P](../README.md) · [Installation](DECK.md#installation) · [Windows and WSL](#windows-and-wsl)

Build hosts need Linux x86-64, Node.js 22 or 24, `npm`, Python 3.11+, and system OpenSSL. The frontend uses Decky components, and the Python backend uses the standard library plus `decky` supplied by Decky Loader. ChatGPT sign-in verifies signatures with `/usr/bin/openssl`.

Compiling the bundled Whisper binary also requires GCC/G++, CMake, Ninja, Vulkan development headers and loader, `SPIRV-Headers`, `glslc`, `curl`, `tar`, `coreutils`, and `binutils`. The first `npm run build:whisper` downloads and verifies a pinned `whisper.cpp` source archive. When system headers lack `VK_EXT_layer_settings`, the script downloads and verifies Khronos `Vulkan-Headers` v1.4.309 inside `build/`. Release packages target x86-64 AVX2 SteamOS with glibc 2.38+ and `libvulkan.so.1`. Recording uses `parec` or `pw-record`, and frame capture uses `gamescopectl` and `xprop`.

```bash
npm ci
npm run package
cd release
sha256sum -c 2P-0.1.3.zip.sha256.txt
```

## Windows and WSL

With WSL 2 running x86-64 Debian 12, install build tools once inside Debian.

```bash
sudo apt-get update
sudo apt-get install --no-install-recommends python3 g++ cmake ninja-build libvulkan-dev spirv-headers glslc curl binutils openssl ca-certificates util-linux
```

Then run the packager from the repository root in PowerShell on Windows.

```powershell
wsl.exe -d Debian -- bash scripts/package-wsl.sh
```

The script verifies and unpacks Node.js 24.12.0 under `~/.cache/decky-2p` in WSL, copies build inputs from the workspace with normalized line endings, runs `npm ci` and `npm run package` on the Linux filesystem, and copies the ZIP and checksum file back to `release/` on Windows. Later runs reuse the build cache, and Windows `node_modules` stays untouched.

## Build checks and developer CLI

Packaging runs type checks, Rollup bundling, Python tests, simulated Decky interaction checks, the Whisper build, and post-extract plugin import and binary startup tests. Release archives contain runtime files and license notices under `2P/` only. Automated tests never call real accounts or paid services.

You can run the developer CLI on projects outside this repository. It shares the plugin implementation and keeps separate state by default.

```bash
PYTHONPATH=py_modules python3 -m twop --help
PYTHONPATH=py_modules python3 -m twop --provider Compatible --base http://127.0.0.1:11434/v1 --model MODEL
printf '%s\n' '{"op":"state"}' | PYTHONPATH=py_modules python3 -m twop --rpc
```

Set `TWOP_API_KEY` to pass a temporary key to non-RPC commands. Single-prompt mode denies writes and shell commands by default. RPC exchanges one JSON object per line over stdin and stdout. The CLI opens a temporary local callback listener only when you explicitly start ChatGPT sign-in. See [Developer interface](SCOPE.md#developer-interface) for examples and interface details.
