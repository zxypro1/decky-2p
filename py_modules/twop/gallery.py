"""Local Steam screenshots. Only opaque IDs and the requested page leave Python."""
import os
import shutil
import stat
import subprocess
from pathlib import Path
from uuid import uuid4

from . import media

MAX_SELECTION = 4
MAX_SOURCE = 32 * 1024 * 1024
STALE = "Screenshot changed or was deleted. Reopen Screenshots."


def _entries(directory):
    try:
        if directory.resolve() != directory:
            return
        with os.scandir(directory) as entries:
            yield from entries
    except (OSError, RuntimeError):
        return


def _folders(directory):
    for entry in _entries(directory):
        if (entry.name.isascii() and entry.name.isdecimal() and len(entry.name) <= 20
                and entry.is_dir(follow_symlinks=False)):
            yield Path(entry.path)


def _stamp(info):
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError(STALE)
    return info.st_mtime_ns, info.st_size, info.st_dev, info.st_ino, info.st_ctime_ns


def _scan(home):
    for account in _folders(home / ".local/share/Steam/userdata"):
        for app in _folders(account / "760/remote"):
            for entry in _entries(app / "screenshots"):
                path = Path(entry.path)
                if path.suffix.lower() not in (".jpg", ".jpeg", ".png"):
                    continue
                try:
                    yield path, _stamp(entry.stat(follow_symlinks=False))
                except (OSError, ValueError):
                    continue


def _read(path, stamp, limit):
    if stamp[1] > limit:
        raise ValueError("Screenshot is too large. Choose another one.")
    try:
        if path.resolve(strict=True) != path:
            raise ValueError(STALE)
        with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as f:
            if _stamp(os.fstat(f.fileno())) != stamp:
                raise ValueError(STALE)
            data = f.read(stamp[1] + 1)
            if len(data) != stamp[1] or _stamp(os.fstat(f.fileno())) != stamp:
                raise ValueError(STALE)
            return data
    except (OSError, RuntimeError):
        raise ValueError(STALE) from None


def _resize(data, width):
    # Decode one image from memory, with no path, playlist or network inputs.
    codec = "png" if media.image_format(data) == "png" else "mjpeg"
    if not shutil.which("ffmpeg"):
        raise ValueError("ffmpeg is missing. Cannot resize screenshot.")
    try:
        result = subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-protocol_whitelist", "pipe", "-threads", "1",
             "-f", "image2pipe", "-c:v", codec, "-i", "pipe:0", "-frames:v", "1",
             "-vf", f"scale={width}:{width}:force_original_aspect_ratio=decrease",
             "-threads", "1", "-q:v", "3", "-c:v", "mjpeg", "-f", "image2pipe", "pipe:1"],
            input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            check=True, timeout=4, env=media.session_env())
        return result.stdout
    except (OSError, subprocess.SubprocessError):
        raise ValueError("Could not resize screenshot. Choose another one.") from None


def _thumbnail(path, stamp):
    thumb = path.parent / "thumbnails" / path.name
    try:
        return media.image_url(_read(thumb, _stamp(thumb.lstat()), 192 * 1024))
    except (OSError, ValueError):
        pass
    try:
        data = _read(path, stamp, MAX_SOURCE)
        return media.image_url(data if len(data) <= 128 * 1024 else _resize(data, 320))
    except ValueError:
        return None


class Gallery:
    def __init__(self, home):
        self.home = home
        self.files = {}

    def refresh(self):
        # Preserve selection across visits only for precisely the same files.
        old = {item: ident for ident, item in self.files.items()}
        newest = sorted(_scan(self.home), key=lambda item: (item[1][0], item[0]), reverse=True)
        self.files = {old.get(item) or uuid4().hex: item for item in newest}

    def page(self, page=0, size=4, game=None, refresh=False):
        if type(page) is not int or page < 0 or type(size) is not int or size not in (4, 6):
            raise ValueError("Invalid screenshot page")
        if refresh or not self.files:
            self.refresh()
        rows = [(key, path, stamp) for key, (path, stamp) in self.files.items()
                if not game or path.parent.parent.name == game]
        pages = max(1, (len(rows) + size - 1) // size)
        page = min(page, pages - 1)
        items = [dict(id=key, game=path.parent.parent.name, time=stamp[0] // 1_000_000,
                      thumb=_thumbnail(path, stamp))
                 for key, path, stamp in rows[page * size:(page + 1) * size]]
        return dict(items=items, total=len(rows), pages=pages, page=page)

    def select(self, ids):
        if (not isinstance(ids, list) or not 1 <= len(ids) <= MAX_SELECTION
                or not all(isinstance(key, str) for key in ids) or len(set(ids)) != len(ids)):
            raise ValueError(f"Select 1 to {MAX_SELECTION} unique screenshots")
        if any(key not in self.files for key in ids):
            raise ValueError(STALE)
        selected = []
        for key in ids:
            path, stamp = self.files[key]
            data = _read(path, stamp, MAX_SOURCE)
            src = media.image_url(_resize(data, 1920) if len(data) > media.CAP else data)
            selected.append(dict(id=key, game=path.parent.parent.name, src=src))
        return selected
