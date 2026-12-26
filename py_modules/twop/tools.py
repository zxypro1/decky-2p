"""Local project tools. Reads are scoped to a user-selected workspace."""
import asyncio
import fnmatch
import os
import signal
import tempfile
from pathlib import Path

SPECS = {
    "read": ("Read UTF-8 text. Lines start at 1.", "path offset? limit?"),
    "ls": ("List directory entries.", "path?"),
    "find": ("Find files by glob, e.g. *.py.", "pattern path?"),
    "grep": ("Find lines containing a literal string.", "pattern path?"),
    "write": ("Create a file or replace its contents after review.", "path content"),
    "edit": ("Replace one unique exact text match after review.", "path old_text new_text"),
    "bash": ("Propose a host command in the project directory. Needs explicit approval.", "command"),
}
LIMIT = 128 * 1024
SKIP = {".git", ".ssh", ".gnupg", ".aws", ".kube", ".npmrc", ".netrc", ".config",
        "node_modules", "__pycache__", ".venv", "id_rsa", "id_ed25519", "credentials.json"}


def schemas():
    for name, (desc, fields) in SPECS.items():
        props = {key.rstrip("?"): {"type": "integer" if key in ("offset?", "limit?") else "string"}
                 for key in fields.split()}
        yield {"name": name, "description": desc, "parameters": {
            "type": "object", "properties": props, "additionalProperties": False,
            "required": [key for key in fields.split() if not key.endswith("?")]}}


def forbidden(name):
    return (name.lower() in SKIP or name.lower().startswith((".env", ".secret"))
            or name.lower().endswith((".pem", ".key", ".p12", ".pfx")))


def project(home, location, protected=()):
    """Only mount a project below HOME, never HOME or 2P's own storage."""
    home = Path(home).resolve()
    location = location.removeprefix("~/")
    # The CLI also accepts an absolute path under HOME. Recheck every component
    # when saving and using a selection: a directory may have become a symlink.
    rel = Path(location)
    if rel.is_absolute():
        if not rel.is_relative_to(home):
            raise ValueError("Choose a folder inside your home directory")
        rel = rel.relative_to(home)
    root = scoped(home, str(rel)).resolve(strict=True)
    if (not root.is_dir() or not root.is_relative_to(home) or root == home
            or any(p.startswith(".") for p in root.relative_to(home).parts)
            or any(root.is_relative_to(p) or p.is_relative_to(root) for p in protected)):
        raise ValueError("Choose a dedicated project folder inside your home directory")
    return root


def folders(home, location, protected, page=0):
    """List one level for the local picker. No file contents or model calls."""
    if not isinstance(location, str) or not isinstance(page, int) or page < 0:
        raise ValueError("Invalid directory parameter")
    root = scoped(home, location or ".")
    rel = root.relative_to(home)
    if (any(p.startswith(".") or not p.isprintable() for p in rel.parts)
            or any(root.is_relative_to(p) for p in protected)):
        raise ValueError("Cannot browse this directory")
    names = []
    with os.scandir(root) as entries:
        for entry in entries:
            name = entry.name
            if (name.startswith(".") or forbidden(name) or not name.isprintable()
                    or name != name.strip() or root / name in protected):
                continue
            try:
                if entry.is_dir(follow_symlinks=False) and os.access(entry.path, os.R_OK | os.X_OK):
                    names.append(name)
            except OSError:
                continue
    names.sort(key=lambda name: (name.casefold(), name))
    size = 5  # Fits the Deck's Quick Access panel with both navigation rows.
    pages = max(1, (len(names) + size - 1) // size)
    page = min(page, pages - 1)
    return dict(path=str(rel) if rel.parts else "", page=page, pages=pages,
                selectable=root != home and not any(p.is_relative_to(root) for p in protected),
                names=names[page * size:(page + 1) * size])


def scoped(root, rel):
    if not rel or Path(rel).is_absolute() or ".." in Path(rel).parts:
        raise ValueError("Only relative paths inside the project are allowed")
    path = root
    for part in Path(rel).parts:
        path = path / part
        if forbidden(part) or path.is_symlink():
            raise ValueError("Symlinks and sensitive paths are blocked")
    if root.resolve(strict=True) != root or not path.resolve().is_relative_to(root):
        raise ValueError("Project path changed")
    return path


def read_text(path):
    if not path.is_file() or path.stat().st_nlink != 1 or path.stat().st_size > LIMIT:
        raise ValueError("Only regular files up to 128 KiB with no hard links are allowed")
    data = path.read_bytes()
    if len(data) > LIMIT or b"\0" in data:
        raise ValueError("File is too large or binary")
    return data.decode("utf-8")


def inspect(root, name, args):
    path = scoped(root, args.get("path", "."))
    if name == "read":
        start = max(0, int(args.get("offset", 1)) - 1)
        end = start + min(500, max(1, int(args.get("limit", 250))))
        return "\n".join(read_text(path).splitlines()[start:end])[:12000]
    if name == "ls":
        return "\n".join(sorted(p.name + ("/" if p.is_dir() else "") for p in path.iterdir()
                                if not forbidden(p.name) and not p.is_symlink())[:250])[:10000]
    pattern = args["pattern"]
    if not isinstance(pattern, str) or not 0 < len(pattern) <= 300:
        raise ValueError("Invalid search query")
    hits, budget, remaining = [], 4096, 4 * 1024 * 1024
    for folder, dirs, files in os.walk(path):
        dirs[:] = sorted(d for d in dirs if not forbidden(d) and not (Path(folder) / d).is_symlink())
        budget -= 1
        if budget <= 0:
            break
        for file in sorted(files):
            item = Path(folder) / file
            budget -= 1
            if len(hits) >= 100 or budget <= 0 or remaining <= 0:
                return "\n".join(hits + ["… results limited"])[:12000]
            if forbidden(file) or item.is_symlink():
                continue
            rel = str(item.relative_to(root))
            if name == "find":
                if fnmatch.fnmatch(file, pattern) or fnmatch.fnmatch(rel, pattern):
                    hits.append(rel)
            else:
                try:
                    text = read_text(item)
                    remaining -= len(text)
                    for i, line in enumerate(text.splitlines(), 1):
                        if pattern in line:
                            hits.append(f"{rel}:{i}: {line[:280]}")
                            if len(hits) >= 100:
                                break
                except (OSError, ValueError):
                    continue
    return "\n".join(hits)[:12000]


async def run_shell(root, command, timeout=45):
    if os.geteuid() == 0:
        raise ValueError("2P refuses to run commands as root")
    env = {k: os.environ[k] for k in ("HOME", "LANG", "USER", "PATH", "TMPDIR") if k in os.environ}
    env.update(CI="1", MAKEFLAGS="-j2", CMAKE_BUILD_PARALLEL_LEVEL="2")
    proc = await asyncio.create_subprocess_exec(
        "nice", "-n", "10", "/bin/bash", "--noprofile", "--norc", "-c", command, cwd=root,
        env=env, stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT, start_new_session=True)
    output = bytearray()

    async def drain():
        while chunk := await proc.stdout.read(8192):
            output.extend(chunk[:max(0, 12001 - len(output))])
        return await proc.wait()

    try:
        code = await asyncio.wait_for(drain(), timeout)
    except (asyncio.TimeoutError, asyncio.CancelledError) as exc:
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        await proc.communicate()
        if isinstance(exc, asyncio.CancelledError):
            raise
        return "Timed out. Stopped command."
    suffix = "\n… truncated" if len(output) > 12000 else ""
    return f"exit {code}\n" + output[:12000].decode(errors="replace") + suffix


def change(path, name, args):
    before = read_text(path) if path.exists() else None
    if name == "edit":
        old = args["old_text"]
        if before is None or not old or before.count(old) != 1:
            raise ValueError("Target text must appear exactly once")
        after = before.replace(old, args["new_text"], 1)
    else:
        after = args["content"]
    if len(after.encode()) > LIMIT or "\0" in after:
        raise ValueError("Writes are limited to 128 KiB of text")
    try:
        from difflib import unified_diff
    except ImportError:
        preview = "Before\n" + (before or "") + "\nAfter\n" + after
    else:
        preview = "\n".join(unified_diff((before or "").split("\n"), after.split("\n"),
                                         fromfile="before", tofile="after", lineterm=""))
    if len(preview) > 16000:
        raise ValueError("Diff is too long. Split the edit.")
    return before, after, preview


def apply(root, rel, before, after):
    path = scoped(root, rel)
    if (read_text(path) if path.exists() else None) != before:
        raise ValueError("File changed during approval. Read it again.")
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as fp:
        temp = Path(fp.name)
        try:
            fp.write(after.encode())
            fp.flush()
            if before is not None:
                temp.chmod(path.stat().st_mode & 0o777)
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)


def safe_preview(text):
    # Invisible control / bidi characters must not disguise shell commands or path names.
    if any((ord(c) < 32 and c not in "\n\t") or 127 <= ord(c) <= 159
           or 0x200b <= ord(c) <= 0x200f or 0x2028 <= ord(c) <= 0x202e
           or 0x2060 <= ord(c) <= 0x206f or c == "\ufeff" for c in text):
        raise ValueError("Invisible control characters blocked. Use explicit escapes.")
    return text


async def execute(root, name, args, approve):
    if root is None or name not in SPECS:
        raise ValueError("Unauthorized tool")
    if name in ("ls", "read", "find", "grep"):
        return await asyncio.to_thread(inspect, root, name, args)
    if os.geteuid() == 0:
        raise ValueError("2P does not write files as root")
    if name == "bash":
        command = args["command"]
        if not isinstance(command, str) or not 0 < len(command) <= 3000:
            raise ValueError("Command is empty or too long")
        if not await approve(name, "Host command · Can access files outside the project and the network", safe_preview(command)):
            return "Command rejected by user. Do not retry."
        return await run_shell(scoped(root, "."), command)
    rel = safe_preview(args["path"])
    if "\n" in rel or "\t" in rel:
        raise ValueError("Path cannot contain tabs or line breaks")
    before, after, preview = await asyncio.to_thread(change, scoped(root, rel), name, args)
    if before == after:
        return "Unchanged"
    if not await approve(name, rel, safe_preview(preview.replace("\r", "\\r")) or "Create empty file"):
        return "Change rejected by user. Do not retry."
    apply(root, rel, before, after)
    return "Updated " + rel
