# Third-party components

The [2P licenses](LICENSING.md) apply to original project material. The components below retain their own licenses. The [brand guidelines](BRANDING.md) cover the project artwork.

The compiled interface includes the Decky Loader bridge from [@decky/api 1.2.0](https://www.npmjs.com/package/@decky/api/v/1.2.0) under LGPL-2.1. The install archive includes the license at `licenses/decky-api.txt`. The [pinned npm archive](https://registry.npmjs.org/@decky/api/-/api-1.2.0.tgz) contains the TypeScript sources in `src/` and compiled files in `dist/`. To inspect or replace the bridge, run `npm ci` in the corresponding 2P source tree, replace the library in `node_modules/@decky/api` with your build, and run `npm run package`.

The interface uses the lexer from [Marked 18.4.4](https://www.npmjs.com/package/marked/v/18.4.4) to parse Markdown. The install archive includes its MIT license and notices at `licenses/marked.txt`.

Steam and Decky provide React, the JSX runtime, and `@decky/ui` on the device. Build-only packages and Python test tools are excluded from the install archive. The six 2P expression images are original generated assets from this project. No Pi code, weights, provider binaries, or model credentials are bundled.

ChatGPT sign-in calls the system OpenSSL executable to verify OpenAI's RS256 identity signatures. OpenSSL is not distributed in the plugin ZIP.

## Local transcription

The Linux x86-64 archive includes `bin/whisper-cli`, built from [whisper.cpp v1.9.6](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.9.6) (including ggml) under the MIT license in `licenses/whisper.cpp.txt`. The build script pins and checks the source archive. The upstream audio reader includes miniaudio by David Reid and stb_vorbis by Sean Barrett under their public domain options. The executable statically links the GCC runtime and uses the system glibc and Vulkan loader. No Vulkan driver is bundled.

An optional download retrieves the multilingual Base or Small Q5_1 weights from [ggerganov/whisper.cpp](https://huggingface.co/ggerganov/whisper.cpp) on Hugging Face. See the [OpenAI Whisper license](https://github.com/openai/whisper/blob/main/LICENSE). The plugin ZIP contains no model weights or voice samples.
