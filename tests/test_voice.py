"""Managed, local-only dictation and explicit cloud routing. All fixtures stay offline."""
import asyncio
import hashlib
import io
from pathlib import Path
import sys
import tempfile
from threading import Event
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch
from urllib.request import Request

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
from twop import media, voice
from twop.service import Service

DATA = b"test model" * 900
CATALOG = {id: (len(DATA), hashlib.sha256(DATA).hexdigest()) for id in ("base", "small")}
PCM = b"\x80\x03\x80\xfc" * 32000


class Response(io.BytesIO):
    status = 200


class VoiceTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.enterContext(patch.object(voice, "MODELS", CATALOG))
        self.enterContext(patch.object(voice, "runtime", return_value="/bin/echo"))
        self.s = Service(self.home, self.home / "settings")
        self.addAsyncCleanup(self.s.close)
        self.v = self.s.voice
        self.mock = self.enterContext(patch.object(voice.urllib.request, "build_opener")).return_value.open
        self.mock.side_effect = lambda *_a, **_kw: Response(DATA)
        self.enterContext(patch.object(voice.shutil, "disk_usage", return_value=SimpleNamespace(free=10**9)))

    async def send(self, op, **kw):
        reply = await self.s.request(dict(op=op, **kw))
        self.assertNotIn("error", reply, reply.get("error"))
        return reply["state"]["voice"]

    async def install(self, model="base"):
        result = await self.send("voice_download", model=model)
        self.assertEqual(result["downloading"], model)
        await self.v.task
        return await self.send("state")

    async def test_saved_chinese_survives_english_default(self):
        await self.send("voice_set", language="zh")
        restarted = Service(self.home, self.home / "settings")
        self.addAsyncCleanup(restarted.close)
        self.assertEqual(restarted.voice.options["language"], "zh")
        self.assertIn("当前游戏", media.hint("Portal", None, "zh"))
        self.assertEqual(media.hint("Portal", None, "en"), "Portal")

    async def test_download_verify_switch_persist_and_remove(self):
        state = await self.send("state")
        self.assertFalse(state["ready"])
        self.assertEqual([state[k] for k in ("source","device","language")], ["base","cpu","en"])
        self.mock.assert_not_called()
        state = await self.install()
        self.assertTrue(state["ready"])
        self.assertEqual(self.v.path("base").read_bytes(), DATA)
        self.assertEqual(self.v.path("base").stat().st_mode & 0o777, 0o600)
        req = self.mock.call_args.args[0]
        self.assertEqual(req.full_url, voice.ROOT + "ggml-base-q5_1.bin")
        self.assertFalse(req.has_header("Authorization"))
        self.assertEqual((await self.install("small"))["source"], "small")
        await self.send("voice_set", model="base", device="vulkan", language="auto")
        restarted = Service(self.home, self.home / "settings")
        self.addAsyncCleanup(restarted.close)
        self.assertEqual(restarted.voice.options, dict(source="base", language="auto", device="vulkan"))
        await restarted.voice.route(None)
        self.assertEqual(self.mock.call_count, 2)
        state = await self.send("voice_delete", model="base")
        self.assertFalse(state["ready"])
        self.assertEqual(state["installed"], ["small"])
        self.assertFalse(self.v.path("base").exists())
        self.assertTrue((await self.send("voice_set", model="small"))["ready"])

    async def test_truncated_oversized_wrong_hash_and_mutated_file(self):
        for bad in (DATA[:-1], DATA+b"!", b"?"*len(DATA)):
            self.mock.side_effect = lambda *_a, **_kw: Response(bad)
            state = await self.install()
            self.assertTrue(state["error"])
            self.assertFalse(state["ready"])
            self.assertFalse(self.v.path("base").exists())
            self.assertEqual(list(self.home.rglob("*.part")), [])
        self.mock.side_effect = lambda *_a, **_kw: Response(DATA)
        await self.install()
        self.v.path("base").write_bytes(b"?"*len(DATA))
        with patch.object(self.s.rec,"start") as start:
            self.assertIn("checksum failed", (await self.s.request(dict(op="record")))["error"])
            start.assert_not_called()
        self.assertFalse((await self.send("state"))["ready"])
        self.assertTrue((await self.install())["ready"])
        self.assertEqual(self.v.path("base").read_bytes(), DATA)

    async def test_first_use_hashes_disk_even_with_unchanged_timestamps(self):
        path = self.v.path("base")
        stamp = voice.stamp
        with patch.object(voice, "stamp", side_effect=lambda p: (
                (1, 2, 3, len(DATA)) if p == path and p.exists() else stamp(p))):
            await self.install()
            path.write_bytes(b"?" * len(DATA))
            with self.assertRaisesRegex(ValueError, "checksum failed"):
                await self.v.route(None)

    async def test_cancel_and_unload_do_not_activate_partial_model(self):
        for close in (False, True):
            started, release = Event(), Event()

            class Delayed(Response):
                def read(self, n):
                    started.set()
                    release.wait(3)
                    return super().read(n)

            self.mock.side_effect = lambda *_a, **_kw: Delayed(DATA)
            await self.send("voice_download", model="base")
            self.assertTrue(await asyncio.to_thread(started.wait, 2))
            self.assertIn("error", await self.s.request(dict(op="voice_download", model="small")))
            self.assertEqual((await self.send("state"))["downloading"], "base")
            if close:
                task = asyncio.create_task(self.s.close())
                await asyncio.sleep(0)
            else:
                await self.send("voice_cancel")
            release.set()
            if close:
                await task
            await self.v.task
            self.assertFalse(self.v.path("base").exists())
            self.assertFalse(list(self.home.rglob("*.part")))

    async def test_storage_network_and_unknown_model(self):
        voice.shutil.disk_usage.return_value.free = 1
        self.assertIn("free storage", (await self.install())["error"])
        self.mock.assert_not_called()
        voice.shutil.disk_usage.return_value.free = 10**9
        self.mock.side_effect = OSError("PRIVATE")
        state = await self.install()
        self.assertIn("Download failed",state["error"])
        self.assertNotIn("PRIVATE",str(state))
        for params in [dict(op="voice_download", model="../../example"), dict(op="voice_delete",model="manual"),
                       dict(op="voice_set",model="cloud"), dict(op="voice_set",device="unsafe"),
                       dict(op="voice_set",language="--prompt")]:
            self.assertIn("error",await self.s.request(params))
        self.assertEqual(self.mock.call_count,1)

    async def test_no_implicit_upload_and_no_prompt_leak(self):
        project = self.home / "Projects" / "2p-demo"
        project.mkdir(parents=True)
        self.s.agent.configure(dict(key="private", workspace="Projects/2p-demo", mode="dev"))
        self.assertIn("error", await self.s.request(dict(op="record")))
        await self.install()
        game = dict(name="空洞骑士",id=1)
        with patch.object(self.s.rec, "start", AsyncMock()), patch.object(media,"transcribe") as remote, \
                patch.object(media, "local_voice", AsyncMock(side_effect=ValueError("无法转写"))) as local:
            await self.send("record",game=game)
            self.s.rec.task = asyncio.create_task(asyncio.sleep(0,result=PCM))
            self.s.rec.proc = SimpleNamespace(returncode=0)
            self.assertIn("error", await self.s.request(dict(op="voice_set",model="cloud")))
            result = await self.s.request(dict(op="transcribe",game=dict(name="Other",id=2)))
            self.assertIn("无法转写", result["error"])
            remote.assert_not_called()
            hint = local.call_args.args[-1]
            self.assertIn("空洞骑士", hint)
            self.assertIn("2p-demo", hint)
            self.assertNotIn("Projects", hint)
            self.assertNotIn("private", hint)
            self.assertFalse(self.s.agent.snapshot()["messages"])

    async def test_legacy_and_explicit_cloud(self):
        manual = self.v.path("manual")
        manual.parent.mkdir(parents=True)
        manual.write_bytes(DATA)
        self.assertEqual(voice.Voice(self.home,self.home/"settings").options["source"],"manual")
        self.s.agent.configure(dict(key="not-returned"))
        state = await self.send("voice_set", model="cloud")
        self.assertNotIn("not-returned",str(state))
        self.assertTrue(state["ready"])
        with patch.object(self.s.rec,"start", AsyncMock()), patch.object(media,"transcribe",return_value="草稿") as remote:
            await self.send("record")
            self.s.rec.task = asyncio.create_task(asyncio.sleep(0,result=PCM))
            self.s.rec.proc = SimpleNamespace(returncode=0)
            self.assertEqual((await self.s.request(dict(op="transcribe")))["draft"],"草稿")
            remote.assert_called_once_with("not-returned", PCM)
        self.assertEqual(manual.read_bytes(), DATA)

    def test_cloud_transcription_request_sends_only_the_confirmed_wav(self):
        with patch.object(media, "http_opener") as opener:
            post = opener.return_value.open
            post.return_value = Response(b'{"text":"  hello  ","languages":[{"code":"en"}]}')
            self.assertEqual(media.transcribe("fixture", PCM), "hello")
        req = post.call_args.args[0]
        self.assertEqual(req.full_url, "https://api.openai.com/v1/audio/transcriptions")
        self.assertEqual(req.get_method(), "POST")
        self.assertEqual(req.get_header("Authorization"), "Bearer fixture")
        self.assertIn(b'name="model"\r\n\r\ngpt-transcribe\r\n', req.data)
        self.assertIn(b'name="file"; filename="voice.wav"', req.data)
        self.assertEqual(req.data.count(media.wave_bytes(PCM)), 1)
        self.assertNotIn(b"fixture", req.data)

    async def test_cli_flags_short_clip_cleanup_silence(self):
        for device in ("cpu","vulkan"):
            proc = SimpleNamespace(returncode=0,communicate=AsyncMock(return_value=("草稿".encode(),None)))
            with patch.object(asyncio,"create_subprocess_exec",return_value=proc) as start:
                result = await media.local_voice("cli","model",PCM,"zh",device,"上下文")
                self.assertEqual(result,"草稿")
                args = start.call_args.args
                self.assertEqual(args[:4],("nice","-n","10","cli"))
                self.assertEqual("-ng" in args, device == "cpu")
                self.assertEqual(args[args.index("-l")+1],"zh")
                self.assertEqual(args[args.index("-t")+1],"2")
                self.assertEqual(args[args.index("-ac")+1],"384")
                self.assertEqual(args[args.index("--prompt")+1],"上下文")
                self.assertFalse(Path(args[-1]).exists())
        with self.assertRaisesRegex(ValueError,"too quiet"):
            await media.local_voice("cli","model",b"\0"*64000)

    async def test_unload_stops_transcription_and_removes_wav(self):
        await self.install()
        with patch.object(self.s.rec, "start", AsyncMock()):
            await self.send("record")
        self.s.rec.task = asyncio.create_task(asyncio.sleep(0, result=PCM))
        self.s.rec.proc = SimpleNamespace(returncode=0)
        started = asyncio.Event()

        async def wait_for_clip():
            started.set()
            await asyncio.sleep(100)

        proc = SimpleNamespace(returncode=None, communicate=wait_for_clip,
                               kill=lambda: setattr(proc, "returncode", -9), wait=AsyncMock())
        with patch.object(asyncio, "create_subprocess_exec", return_value=proc) as start:
            request = asyncio.create_task(self.s.request(dict(op="transcribe")))
            await asyncio.wait_for(started.wait(), 2)
            path = Path(start.call_args.args[-1])
            self.assertTrue(path.exists())
            await asyncio.wait_for(self.s.close(), 2)
            with self.assertRaises(asyncio.CancelledError):
                await request
            self.assertEqual(proc.returncode, -9)
            proc.wait.assert_awaited_once()
            self.assertFalse(path.exists())

    def test_hf_redirects_restricted(self):
        req = Request(voice.ROOT+"model")
        redirect = voice.ModelRedirect()
        for url in ("https://hf.co.evil.example/path","http://cdn.hf.co/file","https://x:y@cdn.hf.co/test"):
            with self.assertRaises(ValueError):
                redirect.redirect_request(req,None,302,"",{},url)
        target = "https://cas-bridge.xethub.hf.co/xet-bridge-us/file"
        self.assertEqual(redirect.redirect_request(req,None,302,"",{},target).full_url,target)
