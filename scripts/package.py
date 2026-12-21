"""Deterministic installable ZIP, tested from an isolated extraction."""
import hashlib
import json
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
out = root / "release"
out.mkdir(exist_ok=True)
target = out / f"2P-{package['version']}.zip"
files = ["main.py", "plugin.json", "package.json", "dist/index.js", "THIRD_PARTY.md"]
files += [str(p.relative_to(root)) for p in (root / "py_modules/twop").glob("*.py")
          if p.name != "__main__.py"]
files += ["dist/assets/" + name + ".png"
          for name in ("idle", "thinking", "working", "waiting", "done", "error")]
voice = root / "build" / "voice"
binary = voice / "bin" / "whisper-cli"
assert binary.is_file(), "Run npm run build:whisper before packaging"
extras = {"licenses/decky-api.txt": root / "node_modules/@decky/api/LICENSE",
          "licenses/whisper.cpp.txt": voice / "licenses/whisper.cpp.txt",
          "bin/whisper-cli": binary}
with zipfile.ZipFile(target, "w") as archive:
    for f in sorted(files + list(extras)):
        source = extras.get(f, root / f)
        item = zipfile.ZipInfo("2P/" + f, (2026, 1, 1, 0, 0, 0))
        item.external_attr = (0o100755 if f == "bin/whisper-cli" else 0o100644) << 16
        archive.writestr(item, source.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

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
with tempfile.TemporaryDirectory() as d, zipfile.ZipFile(target) as archive:
    assert archive.testzip() is None
    assert archive.getinfo("2P/bin/whisper-cli").external_attr >> 16 == 0o100755
    assert not any(name.endswith((".bin", ".part", ".wav", ".jsonl")) for name in archive.namelist())
    archive.extractall(d)
    subprocess.run([sys.executable, "-I", "-S", "-c", smoke], cwd=Path(d) / "2P", check=True)
digest = hashlib.sha256(target.read_bytes()).hexdigest()
target.with_suffix(".zip.sha256.txt").write_text(f"{digest}  {target.name}\n")
print(target.name, target.stat().st_size, "bytes", digest)
