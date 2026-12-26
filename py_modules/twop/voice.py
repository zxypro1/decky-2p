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
            raise ValueError("模型下载地址无效")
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
                            language="zh", device="cpu")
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
            raise ValueError("未知语音模型")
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
            raise ValueError("缺少可执行的 whisper-cli，请重新安装完整的 2P 安装包")
        if not self.installed(source):
            raise ValueError("请先在语音设置里下载本地模型")
        before = stamp(path)
        if source in MODELS and (not before or self.verified.get(source) != before):
            if await asyncio.to_thread(digest, path) != MODELS[source][1] or before != stamp(path):
                self.verified.pop(source, None)
                self.corrupt[source] = before
                self.error = "文件校验失败，请重新下载"
                raise ValueError(self.error)
            self.verified[source] = before
        return self.binary, path

    async def route(self, key):
        if self.options["source"] == "cloud":
            if not key:
                raise ValueError("云端转写需单独的 OpenAI API Key，也可选用本地模型")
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
            raise ValueError("请先完成或取消当前下载")
        self.error = self.notice = ""
        if op == "voice_set":
            language = req.get("language", self.options["language"])
            device = req.get("device", self.options["device"])
            if language not in ("auto", "zh", "en") or device not in ("cpu", "vulkan"):
                raise ValueError("语音设置无效")
            if model == "cloud":
                if not key:
                    raise ValueError("请先单独配置 OpenAI API Key")
            elif model is not None:
                await self.local(model)
            self.update(source=model or self.options["source"], language=language, device=device)
            return
        if model not in MODELS:
            raise ValueError("只能管理内置列表中的模型")
        path = self.path(model)
        if op == "voice_delete":
            if path.is_symlink():
                raise ValueError("不能删除链接")
            path.unlink(missing_ok=True)
            self.verified.pop(model, None)
            self.corrupt.pop(model, None)
            self.notice = "已删除模型，录音不会自动转到云端"
        elif op == "voice_download":
            if not self.binary:
                raise ValueError("请先安装包含 whisper-cli 的 2P 安装包")
            if self.installed(model):
                raise ValueError("模型已存在，请直接启用或先删除")
            self.cancel.clear()
            self.downloading, self.received = model, 0
            self.task = asyncio.create_task(self.download(model, path))
        else:
            raise ValueError("未知语音操作")

    def transfer(self, model, path, output):
        size, checksum = MODELS[model]
        if shutil.disk_usage(path.parent).free < size + 8 * 1024 * 1024:
            raise ValueError("可用存储空间不足")
        sha = hashlib.sha256()
        req = urllib.request.Request(ROOT + path.name, headers={"User-Agent": "2P-Decky/1"})
        with http_opener(ModelRedirect()).open(req, timeout=20) as data:
            if data.status != 200:
                raise ValueError("下载响应不完整，请重试")
            while not self.cancel.is_set():
                block = data.read(256 * 1024)
                if not block:
                    break
                if self.received + len(block) > size:
                    raise ValueError("模型大小异常，下载已停止")
                output.write(block)
                sha.update(block)
                self.received += len(block)
        if not self.cancel.is_set() and (self.received != size or sha.hexdigest() != checksum):
            raise ValueError("模型下载不完整或校验失败，请重试")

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
                self.notice = "下载和校验完成，已启用本地转写"
        except ValueError as exc:
            self.error = str(exc)[:120]
        except Exception:
            self.error = "下载失败，请检查网络及可用空间，或手动放入模型文件"
        finally:
            if self.cancel.is_set():
                self.notice, self.error = "已取消下载", ""
            self.downloading = ""
            if temp:
                try:
                    temp.unlink(missing_ok=True)
                except OSError:
                    self.error = "清理临时文件失败，请检查模型目录权限"

    async def close(self):
        self.cancel.set()
        if self.task:
            await self.task
