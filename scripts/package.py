"""Deterministic installable ZIP, tested from an isolated extraction."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
package = json.loads((root / "package.json").read_text())
plugin = json.loads((root / "plugin.json").read_text())
assert plugin["name"] == "2P" and plugin["flags"] == [] and plugin["api_version"] == 1
assert package["repository"].startswith("https://github.com/") and package["version"]
lock = json.loads((root / "package-lock.json").read_text())
assert lock["version"] == lock["packages"][""]["version"] == package["version"]
assert plugin["author"] == package["author"]
out = root / "release"
out.mkdir(exist_ok=True)
target = out / f"2P-{package['version']}.zip"
# Allow only runtime code, assets, metadata and dependency notices.
manifest = {key: package[key] for key in ("name", "version", "description", "author", "repository", "type")}
files = ["main.py", "plugin.json", "dist/index.js", "THIRD_PARTY.md"]
modules = ("__init__", "agent", "chatgpt", "gallery", "game_screen", "journal", "media", "oidc",
           "providers", "resources", "responses", "service", "tools", "voice")
files += [f"py_modules/twop/{name}.py" for name in modules]
files += ["py_modules/twop/skills/game-screen/SKILL.md"]
files += ["dist/assets/" + name + ".png"
          for name in ("idle", "thinking", "working", "waiting", "done", "error")]
voice = root / "build" / "voice"
binary = voice / "bin" / "whisper-cli"
assert binary.is_file(), "Run npm run build:whisper before packaging"
extras = {"licenses/decky-api.txt": root / "node_modules/@decky/api/LICENSE",
          "licenses/marked.txt": root / "node_modules/marked/LICENSE",
          "licenses/whisper.cpp.txt": voice / "licenses/whisper.cpp.txt",
          "bin/whisper-cli": binary}
payload = {f: root / f for f in files}
payload.update(extras)
payload["package.json"] = None


def build(path):
    with zipfile.ZipFile(path, "w") as archive:
        for f, source in sorted(payload.items()):
            if source is None:
                data = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()
            else:
                assert source.is_file() and not source.is_symlink(), f"Invalid package input: {f}"
                data = source.read_bytes()
            item = zipfile.ZipInfo("2P/" + f, (2026, 1, 1, 0, 0, 0))
            item.external_attr = (0o100755 if f == "bin/whisper-cli" else 0o100644) << 16
            archive.writestr(item, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

smoke = """
import asyncio, sys, types, pathlib
home = pathlib.Path.cwd()
sys.modules["wave"] = None
sys.modules["difflib"] = None
sys.path[:0] = [str(home), str(home / "py_modules")]
sys.modules['decky'] = types.SimpleNamespace(DECKY_USER_HOME=str(home),
                                            DECKY_PLUGIN_SETTINGS_DIR=str(home / "settings"))
from main import Plugin
async def test():
    p = Plugin()
    await p._main()
    state = (await p.request({"op":"state"}))["state"]
    from twop import game_screen
    assert state["autoScreen"] and game_screen.NAME in game_screen.SKILL
    assert state["phase"] == "idle" and state["voice"]["available"] and not state["voice"]["ready"]
    assert pathlib.Path(p.service.voice.binary) == home / "bin/whisper-cli"
    proc = await asyncio.create_subprocess_exec(p.service.voice.binary, "--help",
                  stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
    output, _ = await asyncio.wait_for(proc.communicate(), 10)
    assert proc.returncode == 0 and b"--no-gpu" in output and b"--prompt" in output
    from twop.tools import change
    before, after, preview = change(home / "check", "write", {"content": "new text"})
    assert "new text" in preview
    await p._unload()
asyncio.run(test())
"""
with tempfile.TemporaryDirectory(dir=out) as d:
    staged = Path(d) / target.name
    build(staged)
    with zipfile.ZipFile(staged) as archive:
        assert archive.testzip() is None
        assert archive.namelist() == ["2P/" + f for f in sorted(payload)]
        assert json.loads(archive.read("2P/package.json")) == manifest
        assert archive.getinfo("2P/bin/whisper-cli").external_attr >> 16 == 0o100755
        archive.extractall(d)
    subprocess.run([sys.executable, "-I", "-S", "-B", "-c", smoke], cwd=Path(d) / "2P", check=True)
    digest = hashlib.sha256(staged.read_bytes()).hexdigest()
    checksum = staged.with_suffix(".zip.sha256.txt")
    checksum.write_text(f"{digest}  {target.name}\n")
    os.replace(staged, target)
    os.replace(checksum, out / checksum.name)
print(target.name, target.stat().st_size, "bytes", digest)
