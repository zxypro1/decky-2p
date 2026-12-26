"""Local transcription preferences and two pinned, optional multilingual models."""
import asyncio
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile
import threading
import urllib.request
from urllib.parse import urlsplit

from .journal import save
from .providers import http_opener

MODELS = {
    "base": (59_707_625, "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898"),
    "small": (190_085_487, "ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb"),
}
ROOT = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/"
BINARY = Path(__file__).resolve().parents[2] / "bin/whisper-cli"


class ModelRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        url = urlsplit(newurl)
        host = url.hostname or ""
        if (url.scheme != "https" or url.username is not None or url.port not in (None, 443)
                or not (host == "huggingface.co" or host.endswith((".hf.co", ".huggingface.co")))):
            raise ValueError("Invalid model download URL")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def runtime():
    if BINARY.is_file() and not BINARY.is_symlink():
        # zipfile extractors do not always restore the archived executable bit.
        if not os.access(BINARY, os.X_OK):
            try:
                BINARY.chmod(0o755)
            except OSError:
                return None
        return str(BINARY)
    return shutil.which("whisper-cli")  # Source checkout / older manual installs.


def stamp(path):
    try:
        stat = path.lstat()
        if path.is_symlink() or not path.is_file():
            return None
        return stat.st_ino, stat.st_mtime_ns, stat.st_ctime_ns, stat.st_size
    except OSError:
        return None


def digest(path):
    with path.open("rb") as data:
        return hashlib.file_digest(data, "sha256").hexdigest()


class Voice:
    def __init__(self, home, settings):
        self.directory = home / ".local/share/2p"
        self.file = settings / "voice.json"
        self.binary = runtime()
        self.verified, self.corrupt = {}, {}
        self.options = dict(source="manual" if self.installed("manual") else "base",
                            language="en", device="cpu")
        if self.file.exists():
            self.options.update(json.loads(self.file.read_text()))
        self.task = None
        self.cancel = threading.Event()
        self.received = 0
        self.downloading = self.error = self.notice = ""

    def path(self, model):
        if model == "manual":
            return self.directory / "whisper.bin"
        if model not in MODELS:
            raise ValueError("Unknown voice model")
        return self.directory / "models" / f"ggml-{model}-q5_1.bin"

    def installed(self, model):
        current = stamp(self.path(model))
        return bool(current and current != self.corrupt.get(model)
                    and (current[-1] > 0 if model == "manual" else current[-1] == MODELS[model][0]))

    def snapshot(self, key):
        source = self.options["source"]
        installed = [m for m in (*MODELS, "manual") if self.installed(m)]
        ready = bool(key) if source == "cloud" else bool(self.binary and source in installed)
        return dict(**self.options, available=bool(self.binary), installed=installed, ready=ready,
                    sizes={m: v[0] for m, v in MODELS.items()}, downloading=self.downloading,
                    received=self.received, stopping=bool(self.downloading and self.cancel.is_set()),
                    error=self.error, notice=self.notice)

    async def local(self, source):
        path = self.path(source)
        if not self.binary:
            raise ValueError("Executable whisper-cli is missing. Reinstall the full 2P package.")
        if not self.installed(source):
            raise ValueError("Download a local model in Voice settings first")
        before = stamp(path)
        if source in MODELS and (not before or self.verified.get(source) != before):
            if await asyncio.to_thread(digest, path) != MODELS[source][1] or before != stamp(path):
                self.verified.pop(source, None)
                self.corrupt[source] = before
                self.error = "File checksum failed. Download again."
                raise ValueError(self.error)
            self.verified[source] = before
        return self.binary, path

    async def route(self, key):
        if self.options["source"] == "cloud":
            if not key:
                raise ValueError("Cloud transcription requires a separate OpenAI API key. You can also use a local model.")
            return key
        return await self.local(self.options["source"])

    def update(self, **changes):
        options = {**self.options, **changes}
        save(self.file, options)
        self.options = options

    async def command(self, req, key):
        op, model = req["op"], req.get("model")
        if op == "voice_cancel":
            self.cancel.set()
            return
        if self.downloading:
            raise ValueError("Finish or cancel the current download first")
        self.error = self.notice = ""
        if op == "voice_set":
            language = req.get("language", self.options["language"])
            device = req.get("device", self.options["device"])
            if language not in ("auto", "zh", "en") or device not in ("cpu", "vulkan"):
                raise ValueError("Invalid Voice settings")
            if model == "cloud":
                if not key:
                    raise ValueError("Configure a separate OpenAI API key first")
            elif model is not None:
                await self.local(model)
            self.update(source=model or self.options["source"], language=language, device=device)
            return
        if model not in MODELS:
            raise ValueError("Only built-in models can be managed")
        path = self.path(model)
        if op == "voice_delete":
            if path.is_symlink():
                raise ValueError("Cannot delete symlinks")
            path.unlink(missing_ok=True)
            self.verified.pop(model, None)
            self.corrupt.pop(model, None)
            self.notice = "Model deleted. Recordings do not switch to the cloud automatically."
        elif op == "voice_download":
            if not self.binary:
                raise ValueError("Install the 2P package that includes whisper-cli first")
            if self.installed(model):
                raise ValueError("Model already exists. Enable it or delete it first.")
            self.cancel.clear()
            self.downloading, self.received = model, 0
            self.task = asyncio.create_task(self.download(model, path))
        else:
            raise ValueError("Unknown voice action")

    def transfer(self, model, path, output):
        size, checksum = MODELS[model]
        if shutil.disk_usage(path.parent).free < size + 8 * 1024 * 1024:
            raise ValueError("Not enough free storage")
        sha = hashlib.sha256()
        req = urllib.request.Request(ROOT + path.name, headers={"User-Agent": "2P-Decky/1"})
        with http_opener(ModelRedirect()).open(req, timeout=20) as data:
            if data.status != 200:
                raise ValueError("Incomplete download response. Try again.")
            while not self.cancel.is_set():
                block = data.read(256 * 1024)
                if not block:
                    break
                if self.received + len(block) > size:
                    raise ValueError("Unexpected model size. Download stopped.")
                output.write(block)
                sha.update(block)
                self.received += len(block)
        if not self.cancel.is_set() and (self.received != size or sha.hexdigest() != checksum):
            raise ValueError("Model download incomplete or checksum failed. Try again.")

    async def download(self, model, path):
        temp = None
        try:
            path.parent.mkdir(mode=0o700, exist_ok=True, parents=True)
            with tempfile.NamedTemporaryFile(dir=path.parent, suffix=".part", delete=False) as output:
                temp = Path(output.name)
                await asyncio.to_thread(self.transfer, model, path, output)
            if not self.cancel.is_set():
                os.replace(temp, path)
                # transfer() checked the HTTP stream. Verify the installed file on
                # first use even if a same-size rewrite shares the download's timestamp.
                self.verified.pop(model, None)
                self.corrupt.pop(model, None)
                self.update(source=model)
                self.notice = "Downloaded and verified. Local transcription is enabled."
        except ValueError as exc:
            self.error = str(exc)[:120]
        except Exception:
            self.error = "Download failed. Check your network and free space, or add the model file manually."
        finally:
            if self.cancel.is_set():
                self.notice, self.error = "Download canceled", ""
            self.downloading = ""
            if temp:
                try:
                    temp.unlink(missing_ok=True)
                except OSError:
                    self.error = "Could not clean up temporary files. Check model directory permissions."

    async def close(self):
        self.cancel.set()
        if self.task:
            await self.task
