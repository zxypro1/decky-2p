"""Game-only frame capture and user-initiated recording and transcription."""
import asyncio
import base64
import json
import os
import shutil
import subprocess
import tempfile
import urllib.request
import struct
from pathlib import Path
from uuid import uuid4

from .providers import http_opener

CAP = 3 * 1024 * 1024


def session_env():
    env = os.environ.copy()
    if "LD_LIBRARY_PATH_ORIG" in env:
        env["LD_LIBRARY_PATH"] = env.pop("LD_LIBRARY_PATH_ORIG")
    elif os.environ.get("DECKY_PACKAGED_BUILD"):
        env.pop("LD_LIBRARY_PATH", None)
    uid = os.getuid()
    env.setdefault("XDG_RUNTIME_DIR", f"/run/user/{uid}")
    env.setdefault("GAMESCOPE_WAYLAND_DISPLAY", "gamescope-0")
    return env


def picture(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > CAP:
        raise ValueError("Only game screenshots up to 3 MiB are supported")
    with path.open("rb") as f:
        data = f.read(CAP + 1)
    return image_url(data)


def image_format(data):
    if data.startswith(b"\x89PNG\r\n\x1a\n") and data.endswith(b"IEND\xaeB\x60\x82"):
        return "png"
    if data.startswith(b"\xff\xd8") and data.endswith(b"\xff\xd9"):
        return "jpeg"
    raise ValueError("Screenshot not ready")


def image_url(data):
    mime = image_format(data)
    if len(data) > CAP:
        raise ValueError("Image is too large")
    return f"data:image/{mime};base64," + base64.b64encode(data).decode("ascii")


def check_game_focus(appid):
    # The Quick Access overlay takes input focus (GAMESCOPE_FOCUSED_APP).
    # Screenshot type 1 captures the base plane, identified by the GFX property.
    focus = "GAMESCOPE_FOCUSED_APP_GFX"
    env = session_env()
    env.setdefault("DISPLAY", ":0")
    try:
        result = subprocess.run(
            ["xprop", "-root", "-notype", focus], env=env,
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=1, check=True)
    except (OSError, subprocess.SubprocessError):
        raise ValueError("Could not detect the game screen. Press Steam + R1, then open Screenshots.") from None
    prop, _, value = result.stdout.strip().partition(b" = ")
    if prop != focus.encode("ascii") or not value.isdigit():
        raise ValueError("Could not detect the game screen. Press Steam + R1, then open Screenshots.")
    if value.decode("ascii") != appid:
        raise ValueError("Screen changed. Return to the game and ask again.")


async def capture(appid):
    if not shutil.which("gamescopectl"):
        raise ValueError("gamescopectl is missing. Press Steam + R1, then open Screenshots.")
    await asyncio.to_thread(check_game_focus, appid)
    frame = await _capture_frame()
    await asyncio.to_thread(check_game_focus, appid)
    return frame


async def _capture_frame():
    with tempfile.TemporaryDirectory(prefix="twop-") as d:
        path = Path(d) / "frame.png"
        proc = await asyncio.create_subprocess_exec(
            "gamescopectl", "screenshot", str(path), "1", env=session_env(),
            stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL)
        try:
            await asyncio.wait_for(proc.wait(), timeout=3)
            for _ in range(25):
                if proc.returncode:
                    break
                await asyncio.sleep(.08)
                if path.exists():
                    try:
                        return picture(path)
                    except ValueError:
                        pass
        finally:
            if proc.returncode is None:
                proc.kill()
                await proc.wait()
    raise ValueError("Screenshot failed. Press Steam + R1, then open Screenshots.")


def wave_bytes(pcm):
    # Decky's embedded Python may omit wave. Header for PCM16 mono at 16 kHz.
    return struct.pack("<4sI4s4sIHHIIHH4sI", b"RIFF", 36 + len(pcm), b"WAVE", b"fmt ",
                       16, 1, 1, 16000, 32000, 2, 16, b"data", len(pcm)) + pcm


def hint(game, project, language):
    # Short vocabulary hints only. Never include file contents, full paths or account data.
    zh = language == "zh"
    words = ["以下是简体中文。"] if zh else []
    for name, label in ((game, "当前游戏"), (project, "项目")):
        if name:
            text = "".join(c for c in name if c.isprintable())[:64]
            words.append(f"{label}：{text}。" if zh else text)
    return ("" if zh else " ").join(words).strip()


async def local_voice(binary, model, pcm, language="en", device="cpu", prompt=""):
    samples = memoryview(pcm).cast("h")
    if not samples or max(samples) - min(samples) < 96:
        raise ValueError("Recording is too quiet. Check your microphone.")
    # One encoder step spans 20 ms at 16 kHz PCM16. Leave 3 s of tail room for short clips.
    context = min(1500, max(384, ((len(pcm) + 639) // 640 + 150 + 127) // 128 * 128))
    args = ["nice", "-n", "10", binary, "-m", str(model), "-l", language, "-t", "2",
            "-nt", "-np", "-bs", "1", "-bo", "1", "-ac", str(context)]
    if device == "cpu":
        args.append("-ng")
    if prompt:
        args.extend(["--prompt", prompt])
    with tempfile.TemporaryDirectory(prefix="twop-voice-") as d:
        audio = Path(d) / "voice.wav"
        audio.write_bytes(wave_bytes(pcm))
        proc = await asyncio.create_subprocess_exec(
            *args, "-f", str(audio), env=session_env(),
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
        try:
            output, _ = await asyncio.wait_for(proc.communicate(), 90)
        except asyncio.TimeoutError:
            raise ValueError("Local transcription timed out. Try Base or a shorter recording.") from None
        finally:
            if proc.returncode is None:
                proc.kill()
                await proc.wait()
        if proc.returncode or not output.strip():
            raise ValueError("Local transcription failed. Try CPU or check your local model." if device == "vulkan"
                             else "No speech recognized. Try again or check your local model.")
        return output.decode(errors="replace").strip()[:4000]


def transcribe(key, pcm):
    boundary = uuid4().hex
    data = (f'--{boundary}\r\nContent-Disposition: form-data; name="model"\r\n\r\n'
            f'gpt-transcribe\r\n--{boundary}\r\n'
            'Content-Disposition: form-data; name="file"; filename="voice.wav"\r\n'
            'Content-Type: audio/wav\r\n\r\n').encode() + wave_bytes(pcm) + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request("https://api.openai.com/v1/audio/transcriptions", data,
                                 {"Content-Type": f"multipart/form-data; boundary={boundary}",
                                  "Authorization": "Bearer " + key})
    try:
        with http_opener().open(req, timeout=30) as response:
            return json.load(response)["text"].strip()[:4000]
    except Exception:
        raise ValueError("Transcription failed. Check your OpenAI API key and network.") from None


class Recorder:
    def __init__(self):
        self.task = None
        self.proc = self.transcribing = None
        self.closed = False

    async def close(self):
        self.closed = True
        if self.transcribing:
            self.transcribing.cancel()
            await asyncio.gather(self.transcribing, return_exceptions=True)
        await self.finish()

    async def start(self):
        if self.task:
            raise ValueError("Already recording.")
        if shutil.which("parec"):
            args = ["parec", "--raw", "--channels=1", "--rate=16000", "--format=s16le"]
        elif shutil.which("pw-record"):
            args = ["pw-record", "--raw", "--channels=1", "--rate=16000", "--format=s16", "-"]
        else:
            raise ValueError("Requires pw-record or parec from PipeWire")
        self.proc = await asyncio.create_subprocess_exec(
            *args, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL, env=session_env())
        self.task = asyncio.create_task(self._read(self.proc))
        if self.closed:
            await self.finish()
            raise ValueError("Recording is turned off")

    async def _read(self, proc):
        try:
            return (await asyncio.wait_for(proc.stdout.readexactly(16000 * 2 * 30), 32))
        except asyncio.IncompleteReadError as e:
            return e.partial
        except asyncio.TimeoutError:
            return b""
        finally:
            if proc.returncode is None:
                proc.kill()
            await proc.wait()

    async def finish(self, key=None, language="en", device="cpu", prompt=""):
        if not self.task:
            return ""
        task, proc = self.task, self.proc
        if proc.returncode is None:
            proc.kill()
        data = await task
        self.task = self.proc = None
        if key is None or self.closed:
            return ""
        if len(data) < 6400:
            raise ValueError("No audio recorded. Check your microphone.")
        data = data[:len(data) // 2 * 2]
        if isinstance(key, tuple):
            self.transcribing = asyncio.create_task(local_voice(*key, data, language, device, prompt))
            try:
                return await self.transcribing
            finally:
                self.transcribing = None
        return await asyncio.to_thread(transcribe, key, data)
