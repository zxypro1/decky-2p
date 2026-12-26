#!/usr/bin/env bash
# Linux x86-64 build host only. No compiler, Python wheels or system changes on the Deck.
set -euo pipefail
cd "$(dirname "$0")/.."
test "$(uname -sm)" = "Linux x86_64" || { echo 'Need a Linux x86-64 build host.' >&2; exit 1; }
version=1.9.6
sha=7ab15dc88022d2425ad94dcffd8abbf1b6d7018089b4e48d6b40780738e0b445
archive="build/whisper-$version.tar.gz"
src="build/whisper.cpp-$version"
out="build/whisper-$version"
mkdir -p build
fetch_source() {
    local file=$1 dir=$2 hash=$3 repo=$4 tag=$5
    if [[ ! -f "$file" ]]; then
        curl --fail --location --proto '=https' --retry 2 --output "$file.part" \
            "https://codeload.github.com/$repo/tar.gz/refs/tags/$tag"
        echo "$hash  $file.part" | sha256sum -c -
        mv "$file.part" "$file"
    fi
    echo "$hash  $file" | sha256sum -c -
    if [[ ! -e "$dir/.source-$hash" ]]; then
        tar xzf "$file" -C build
        touch "$dir/.source-$hash"
    fi
}
fetch_source "$archive" "$src" "$sha" ggml-org/whisper.cpp "v$version"

# ggml uses vk::LayerSettingEXT even on machines with no validation layers.
# Debian 12's loader works, but its Vulkan 1.3.239 headers lack this extension.
vulkan_args=()
if ! printf '#include <vulkan/vulkan_core.h>\n#ifndef VK_EXT_layer_settings\n#error old\n#endif\n' \
        | "${CXX:-c++}" -x c++ -E - >/dev/null 2>&1; then
    headers=Vulkan-Headers-1.4.309
    fetch_source "build/$headers.tar.gz" "build/$headers" \
        437925ada160d86ed763d29dcb9318c1bb0d024d7deaf77bc7c170b8eb6b6f10 \
        KhronosGroup/Vulkan-Headers v1.4.309
    vulkan_args+=("-DVulkan_INCLUDE_DIR=$PWD/build/$headers/include")
fi
# An upstream archive inside a 2P checkout must not inherit the parent commit ID.
export GIT_CEILING_DIRECTORIES="$PWD/build"
export CFLAGS="${CFLAGS:-} -ffile-prefix-map=$PWD=."
export CXXFLAGS="${CXXFLAGS:-} -ffile-prefix-map=$PWD=."
cmake -S "$src" -B "$out" -G Ninja "${vulkan_args[@]}" \
    -DCMAKE_BUILD_TYPE=Release -DCMAKE_SKIP_RPATH=ON -DBUILD_SHARED_LIBS=OFF \
    -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF -DWHISPER_BUILD_EXAMPLES=ON \
    -DGGML_NATIVE=OFF -DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON \
    -DGGML_OPENMP=OFF -DGGML_VULKAN=ON -DGGML_CCACHE=OFF \
    -DCMAKE_EXE_LINKER_FLAGS="-static-libstdc++ -static-libgcc"
cmake --build "$out" --target whisper-cli --parallel "${CMAKE_BUILD_PARALLEL_LEVEL:-4}"
cmake --install "$out/examples/cli" --strip --prefix "$PWD/build/voice"
install -Dm644 "$src/LICENSE" build/voice/licenses/whisper.cpp.txt
