#!/usr/bin/env bash
# Run in the Windows checkout with: wsl.exe -d Debian -- bash scripts/package-wsl.sh
set -euo pipefail
cd "$(dirname "$0")/.."
test "$(uname -sm)" = "Linux x86_64"
repo=$PWD
cache="${XDG_CACHE_HOME:-$HOME/.cache}/decky-2p"
mkdir -p "$cache"
exec 9>"$cache/package.lock"
flock 9
node=node-v24.12.0-linux-x64
sha=6159227e0af7d7c3c6bb2fa900452b04a6cb8841a702a79acc613209d70b04d0
if [[ ! -x "$cache/$node/bin/node" ]]; then
    (
        cd "$cache"
        if [[ ! -f "$node.tar.gz" ]]; then
            curl --fail --location --proto '=https' --retry 2 --output "$node.tar.gz.part" \
                "https://nodejs.org/dist/v24.12.0/$node.tar.gz"
            echo "$sha  $node.tar.gz.part" | sha256sum -c -
            mv "$node.tar.gz.part" "$node.tar.gz"
        fi
        echo "$sha  $node.tar.gz" | sha256sum -c -
        tar xzf "$node.tar.gz"
    )
fi
export PATH="$cache/$node/bin:$PATH"

# Keep Linux dependencies and executable bits off NTFS. Refresh all source inputs
# (including uncommitted changes) without bringing along Windows node_modules.
mkdir -p "$cache/src"
python3 - "$cache/src" <<'PY'
from pathlib import Path
import sys

out = Path(sys.argv[1])
inputs = ["main.py", "package*.json", "plugin.json", "rollup.config.js", "tsconfig.json",
          "LICENSE", "LICENSING.md", "BRANDING.md", "licenses/CC-BY-4.0.txt",
          "THIRD_PARTY.md", "assets/*.png", "src/*.ts", "src/*.tsx", "py_modules/twop/*.py",
          "py_modules/twop/skills/*/SKILL.md", "tests/*.py", "tests/*.mjs", "scripts/*.py", "scripts/*.sh"]
for pattern in inputs:
    for previous in out.glob(pattern):
        if not previous.relative_to(out).exists():
            previous.unlink()
    for path in Path.cwd().glob(pattern):
        dest = out / path.relative_to(Path.cwd())
        dest.parent.mkdir(parents=True, exist_ok=True)
        data = path.read_bytes()
        dest.write_bytes(data if path.suffix == ".png" else data.replace(b"\r\n", b"\n"))
PY
cd "$cache/src"
npm ci --ignore-scripts --no-fund --no-audit
npm run package
zip="2P-$(node -p "require('./package.json').version").zip"
cd release
sha256sum -c "$zip.sha256.txt"
mkdir -p "$repo/release"
cp "$zip" "$zip.sha256.txt" "$repo/release/"
