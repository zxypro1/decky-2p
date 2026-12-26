# Building from source

[2P](../README.md) · [Installation](DECK.md#installation) · [Windows and WSL](#windows-and-wsl)

Build hosts need Linux x86-64, Node.js 22 or 24, `npm`, Python 3.11+, and system OpenSSL. The frontend uses Decky components, and the Python backend uses the standard library plus `decky` supplied by Decky Loader. ChatGPT sign-in verifies signatures with `/usr/bin/openssl`.

Compiling the bundled Whisper binary also requires GCC/G++, CMake, Ninja, Vulkan development headers and loader, `SPIRV-Headers`, `glslc`, `curl`, `tar`, `coreutils`, and `binutils`. The first `npm run build:whisper` downloads and verifies a pinned `whisper.cpp` source archive. When system headers lack `VK_EXT_layer_settings`, the script downloads and verifies Khronos `Vulkan-Headers` v1.4.309 inside `build/`. Release packages target x86-64 AVX2 SteamOS with glibc 2.38+ and `libvulkan.so.1`. Recording uses `parec` or `pw-record`, and frame capture uses `gamescopectl` and `xprop`.

```bash
npm ci
npm run package
cd release
sha256sum -c 2P-0.1.4.zip.sha256.txt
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

The npm override selects a CommonJS plugin that no longer depends on Glob 10 and Minimatch 9. It affects the build environment only. To reproduce an existing release byte for byte, build its exact tag. Version 0.1.4 adds license files to the ZIP. A build from the v0.1.3 tag has the previous layout.

You can run the developer CLI on projects outside this repository. It shares the plugin implementation and keeps separate state by default.

```bash
PYTHONPATH=py_modules python3 -m twop --help
PYTHONPATH=py_modules python3 -m twop --provider Compatible --base http://127.0.0.1:11434/v1 --model MODEL
printf '%s\n' '{"op":"state"}' | PYTHONPATH=py_modules python3 -m twop --rpc
```

Set `TWOP_API_KEY` to pass a temporary key to non-RPC commands. Single-prompt mode denies writes and shell commands by default. RPC exchanges one JSON object per line over stdin and stdout. The CLI opens a temporary local callback listener only when you explicitly start ChatGPT sign-in. See [Developer interface](SCOPE.md#developer-interface) for examples and interface details.

## Release checks

For a release, build a clean checkout of the intended tag. Pass the tag and repository to the packager. On GitHub Actions it also reads `GITHUB_REPOSITORY` and, for tag builds, `GITHUB_REF_NAME`. A fork should set its own URL in `package.json` and supply the corresponding owner and repository.

```bash
tag=$(git describe --tags --exact-match HEAD)
version=$(node -p "require('./package.json').version")
npm ci --ignore-scripts
npm run package -- --tag "$tag" --repo zxypro1/decky-2p
(cd release && sha256sum -c "2P-$version.zip.sha256.txt")
```

With a separate checkout of the [DeckyHub registry](https://github.com/mazillka/deckyhub-registry/blob/develop/PLUGIN_AUTHORS.md) at `../deckyhub-registry`, run its offline ZIP check from the 2P root.

```bash
python3 ../deckyhub-registry/scripts/check_release.py "release/2P-$version.zip" --tag "$tag" --repo zxypro1/decky-2p
```

Attach one plugin ZIP and its checksum file. Compare the ZIP's SHA-256 with the digest on GitHub. Use a pre-release for test builds. Confirm that the name, repository, and version in the installed plugin match the release.

### Licenses and corresponding source

The installer carries [the software license](../LICENSE), [scope and attribution](../LICENSING.md), [brand permissions](../BRANDING.md), the [CC BY 4.0 text](../licenses/CC-BY-4.0.txt), and [third-party notices](../THIRD_PARTY.md). Both package manifests must specify `GPL-3.0-only` for 2P. The build checks the notices after writing the ZIP.

When distributing a build, offer its complete corresponding source alongside the installer at no extra charge. Link the exact source tag and build instructions in the release notes. Include any modifications, the build and installation scripts, and sources needed to rebuild the bundled libraries. Make sure recipients can access them. For private distributions, provide the matching source files directly if recipients lack repository access. Keep each published ZIP tied to its original source and use a new version for a changed ZIP.

### Verifying the native voice executable

The ZIP includes `2P/bin/whisper-cli` for offline transcription. [The build script](../scripts/build-whisper.sh) checks the upstream source hashes and builds the CLI with the server disabled. The [dependency notices](../THIRD_PARTY.md) describe the components and licenses. Model downloads are optional and checked separately.

The v0.1.4 CLI is 31,280,120 bytes. This exceeds the registry's [2 MiB static inspection limit](https://github.com/mazillka/deckyhub-registry/blob/3085bc8d352b046097ed9d7f5111af6be9f4141a/scripts/virus_scan.py#L94-L96) and [4 MiB limit for comparing individual files](https://github.com/mazillka/deckyhub-registry/blob/3085bc8d352b046097ed9d7f5111af6be9f4141a/scripts/audit_source.py#L12-L16). The first check reports incomplete coverage and the second stops before comparing source. A clean Debian 12 build reproduced the v0.1.3 native executable byte for byte. Compare a rebuild with the release on a matching toolchain using the following commands.

```bash
sha256sum build/voice/bin/whisper-cli
unzip -p release/2P-0.1.4.zip 2P/bin/whisper-cli | sha256sum
```

Both v0.1.4 executable hashes were `36a247c614e160be5c16b688cadeedc960b3e2e34b90bac305a5c843dc8626e9`. See [the release notes](RELEASE-0.1.4.md) for the complete ZIP digest.
