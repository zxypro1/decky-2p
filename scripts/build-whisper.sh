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
if [[ ! -f "$archive" ]]; then
    curl --fail --location --proto '=https' --retry 2 --output "$archive.part" \
        "https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/refs/tags/v$version"
    echo "$sha  $archive.part" | sha256sum -c -
    mv "$archive.part" "$archive"
fi
echo "$sha  $archive" | sha256sum -c -
if [[ ! -e "$src/.source-$sha" ]]; then
    tar xzf "$archive" -C build
    touch "$src/.source-$sha"
fi
# An upstream archive inside a 2P checkout must not inherit the parent commit ID.
export GIT_CEILING_DIRECTORIES="$PWD/build"
export CFLAGS="${CFLAGS:-} -ffile-prefix-map=$PWD=."
export CXXFLAGS="${CXXFLAGS:-} -ffile-prefix-map=$PWD=."
cmake -S "$src" -B "$out" -G Ninja \
    -DCMAKE_BUILD_TYPE=Release -DCMAKE_SKIP_RPATH=ON -DBUILD_SHARED_LIBS=OFF \
    -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF -DWHISPER_BUILD_EXAMPLES=ON \
    -DGGML_NATIVE=OFF -DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON \
    -DGGML_OPENMP=OFF -DGGML_VULKAN=ON -DGGML_CCACHE=OFF \
    -DCMAKE_EXE_LINKER_FLAGS="-static-libstdc++ -static-libgcc"
cmake --build "$out" --target whisper-cli --parallel "${CMAKE_BUILD_PARALLEL_LEVEL:-4}"
cmake --install "$out/examples/cli" --strip --prefix "$PWD/build/voice"
install -Dm644 "$src/LICENSE" build/voice/licenses/whisper.cpp.txt
