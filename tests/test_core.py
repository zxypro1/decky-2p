import asyncio
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
from twop import media, tools, resources, providers
from twop.agent import Agent, game_context, user
from twop.service import Service

GAME = {"id": "620", "name": "Portal 2"}


def response(text="ok", calls=None):
    return dict(role="assistant", content=text, calls=calls or [])


def call(name, **args):
    return {"id": "id1", "name": name, "args": args}


class Project(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name).resolve()
        self.root = self.home / "demo"
        self.root.mkdir()
        self.dir = self.home / "settings"
        self.s = Service(self.home, self.dir)
        self.a = self.s.agent
        self.a.configure({"key": "test-key"})
        self.addAsyncCleanup(self.s.close)

    async def wait_for_approval(self):
        for _ in range(100):
            if self.a.pending:
                return self.a.pending["id"]
            await asyncio.sleep(.01)
        self.fail(self.a.error)

    async def test_game_in_both_modes(self):
        self.a.complete = AsyncMock(return_value=response())
        for mode in ("chat", "dev"):
            self.a.configure(dict(mode=mode, workspace="demo"))
            with patch("twop.media.capture", AsyncMock()) as capture:
                await self.s.request(dict(op="send", text="hi", game=GAME))
                await self.a.task
                capture.assert_not_called()
            cfg, system, history, specs, image, _ = self.a.complete.call_args.args
            self.assertIn("620", system)
            self.assertIn("Portal 2", system)
            self.assertEqual(history[-1]["game"], GAME)
            self.assertEqual(len(specs), 7 if mode == "dev" else 0)
            self.assertIsNone(image)
        self.assertEqual(game_context({"id": "../0"}), {})
        self.assertEqual(game_context(None), {})

    async def test_shot_one_turn_only(self):
        self.a.complete = AsyncMock(return_value=response())
        with patch("twop.media.capture", AsyncMock(return_value="data:image/png;base64,SECRET")):
            item = await self.s.request(dict(op="capture", game=GAME))
        token = item["attachment"]["id"]
        send = {"op": "send", "text": "what", "attachment": token}
        self.assertIn("error", await self.s.request({**send, "game": {"id": "1"}}))
        self.assertEqual(self.a.complete.await_count, 0)
        await self.s.request({**send, "game": GAME})
        await self.a.task
        self.assertIn("SECRET", self.a.complete.call_args.args[4])
        self.assertNotIn("SECRET", self.a.journal.path.read_text())
        self.assertNotIn("SECRET", str(self.a.snapshot()))
        self.assertIn("error", await self.s.request({**send, "game": GAME}))
        self.a.start("next", GAME)
        await self.a.task
        self.assertIsNone(self.a.complete.call_args.args[4])

    async def test_chat_cannot_use_tools(self):
        self.a.complete = AsyncMock(return_value=response("", [call("write", path="x", content="hi")]))
        self.a.start("hello")
        await self.a.task
        self.assertEqual(self.a.phase, "error")
        self.assertFalse((self.root / "x").exists())

    async def test_parallel_turn_refused_and_resume(self):
        self.a.configure(dict(mode="dev", workspace="demo"))
        self.a.complete = AsyncMock(side_effect=[
            response("", [call("write", path="test.py", content="a=1")]), response("done")])
        self.a.start("code")
        ident = await self.wait_for_approval()
        self.assertIn("+a=1", self.a.pending["detail"])
        self.assertFalse((self.root / "test.py").exists())
        with self.assertRaises(ValueError):
            self.a.start("again")
        with self.assertRaises(ValueError):
            self.a.configure({"mode": "chat"})
        with self.assertRaises(ValueError):
            self.a.decide("stale", True)
        self.a.decide(ident, True)
        await self.a.task
        self.assertEqual((self.root / "test.py").read_text(), "a=1")
        again = Agent(self.home, self.dir)
        self.assertEqual(again.journal.history()[-1]["content"], "done")
        self.assertNotIn("test-key", str(again.snapshot()))
        self.assertEqual(again.file.stat().st_mode & 0o777, 0o600)
        self.assertEqual(again.journal.path.stat().st_mode & 0o777, 0o600)

    async def test_deny_and_stop(self):
        self.a.configure(dict(mode="dev", workspace="demo"))
        self.a.complete = AsyncMock(side_effect=[
            response("", [call("bash", command="touch side-effect")]), response("OK")])
        self.a.start("code")
        self.a.decide(await self.wait_for_approval(), False)
        await self.a.task
        self.assertIn("rejected", self.a.journal.history()[-2]["content"])
        self.assertFalse((self.root / "side-effect").exists())
        self.a.start("!touch side-effect")
        await self.wait_for_approval()
        await self.a.cancel()
        self.assertIsNone(self.a.pending)
        self.assertFalse((self.root / "side-effect").exists())

    async def test_check_offline(self):
        self.a.complete = AsyncMock()
        for yes in (False, True):
            self.a.start("", action="check")
            self.a.decide(await self.wait_for_approval(), yes)
            await self.a.task
            self.assertIn("自检通过" if yes else "拒绝", self.a.status)
        self.a.complete.assert_not_awaited()
        self.assertFalse(self.a.journal.history())

    async def test_tools_and_edit_race(self):
        (self.root / "demo.txt").write_text("a\nb\nc")
        async def use(name, **args):
            return await tools.execute(self.root, name, args, AsyncMock(return_value=True))
        self.assertIn("demo.txt", await use("ls"))
        self.assertEqual("b", await use("read", path="demo.txt", offset=2, limit=1))
        self.assertIn("demo.txt:2", await use("grep", pattern="b"))
        self.assertIn("demo.txt", await use("find", pattern="*.txt"))
        await use("edit", path="demo.txt", old_text="b", new_text="bb")
        self.assertEqual((self.root / "demo.txt").read_text(), "a\nbb\nc")
        with self.assertRaises(ValueError):
            await use("edit", path="demo.txt", old_text="b", new_text="d")
        async def mutate(*_):
            (self.root / "demo.txt").write_text("changed externally")
            return True
        with self.assertRaises(ValueError):
            await tools.execute(self.root, "write", dict(path="demo.txt", content="x"), mutate)
        self.assertEqual((self.root / "demo.txt").read_text(), "changed externally")
        self.assertIn("exit 0\nhello", await use("bash", command="printf hello"))
        self.assertIn("Timed out", await tools.run_shell(self.root, "sleep 4", timeout=.05))

    async def test_paths(self):
        (self.root / "link").symlink_to(self.home)
        (self.root / ".env").write_text("sensitive")
        for path in ("~/", str(self.home), "..", "settings", "demo/link"):
            with self.assertRaises(ValueError):
                tools.project(self.home, path, [self.dir])
        for path in ("../data", "/etc/hosts", ".env", ".git/config", "link/f", "key.pem"):
            with self.assertRaises(ValueError):
                tools.scoped(self.root, path)
        self.assertNotIn("sensitive", tools.inspect(self.root, "grep", {"pattern": "sensitive"}))
        self.assertEqual(tools.project(self.home, "~/demo"), self.root)

    async def test_history_scope_and_compact(self):
        self.a.complete = AsyncMock(return_value=response("answer"))
        self.a.start("one")
        await self.a.task
        head = self.a.journal.head
        self.a.start("two")
        await self.a.task
        self.a.select(head)
        self.a.start("branch")
        await self.a.task
        self.assertNotIn("two", str(self.a.journal.history()))
        self.assertEqual(len(self.a.journal.tree(self.a.scope)), 6)
        self.a.start("/compact")
        await self.a.task
        self.assertEqual(len(self.a.journal.history()), 1)
        self.a.configure({"provider": "Compatible", "base": "http://127.0.0.1:8081/v1", "key": "xyz"})
        self.assertFalse(self.a.journal.history())
        with self.assertRaises(ValueError):
            self.a.select(head)
        self.a.configure({"base": "https://example.com/v1"})
        self.assertFalse(self.a.profile["key"])
        self.a.configure({"provider": "OpenAI"})
        self.assertIn("summary", self.a.journal.history()[0]["content"])
        with self.a.journal.path.open("a") as f:
            f.write('{"truncated":')
        self.assertEqual(Agent(self.home, self.dir).journal.history(), self.a.journal.history())

    async def test_steer_and_queue(self):
        self.a.complete = AsyncMock(return_value=response())
        self.a.start("go")
        self.a.start("last", action="queue")
        self.a.start("change", action="steer")
        await self.a.task
        self.assertEqual([m["content"] for m in self.a.journal.history() if m["role"] == "user"],
                         ["go", "change", "last"])

    async def test_instructions(self):
        for file, text in (("AGENTS.md", "use tests"), (".agents/skills/x/SKILL.md", "skill"),
                           (".2p/prompts/write.md", "draft $1 $@"), ("f.py", "print(1)")):
            path = self.root / file
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_text(text)
        self.assertEqual(resources.expand(self.root, "/write a b"), "draft a a b")
        self.assertIn("skill", resources.expand(self.root, "/skill:x project"))
        self.assertIn("print(1)", resources.expand(self.root, "inspect @f.py"))
        self.assertEqual(resources.expand(None, "inspect @f.py"), "inspect @f.py")
        self.assertEqual(resources.instructions(self.root), "use tests")

    async def test_recent_selects_only_current_game(self):
        for game in ("620", "42"):
            folder = self.home / ".local/share/Steam/userdata/1/760/remote" / game / "screenshots"
            folder.mkdir(parents=True)
            (folder / "frame.jpg").write_bytes(b"\xff\xd8" + game.encode() + b"\xff\xd9")
        self.assertEqual(media.recent(self.home, "620"), "data:image/jpeg;base64,/9g2MjD/2Q==")
        with self.assertRaises(ValueError):
            media.recent(self.home, "1")

    async def test_transcript_is_only_draft(self):
        await self.s.request({"op": "voice_set", "model": "cloud"})
        self.s.rec.start = AsyncMock()
        await self.s.request({"op": "record"})
        self.s.rec.finish = AsyncMock(return_value="hello")
        reply = await self.s.request({"op": "transcribe"})
        self.assertEqual(reply["draft"], "hello")
        self.assertEqual(reply["state"]["messages"], [])

    async def test_control_chars_blocked(self):
        approval = AsyncMock(return_value=True)
        with self.assertRaises(ValueError):
            await tools.execute(self.root, "bash", {"command": "printf '\u202e'"}, approval)
        approval.assert_not_awaited()

    async def test_export_no_attachments_or_secrets(self):
        self.a.append(user("hello", GAME, True))
        path = self.a.journal.export(self.home)
        self.assertTrue(path.is_file())
        self.assertIn("hello", path.read_text())
        self.assertNotIn("test-key", path.read_text())
        self.assertEqual(path.stat().st_mode & 0o777, 0o600)

    async def test_local_audio_offline(self):
        self.s.voice.binary = "/bin/echo"
        manual = self.s.voice.path("manual")
        manual.parent.mkdir(parents=True)
        manual.write_bytes(b"model")
        await self.s.request({"op": "voice_set", "model": "manual"})
        self.s.rec.start = AsyncMock()
        await self.s.request({"op": "record"})
        self.s.rec.task = asyncio.create_task(asyncio.sleep(0, result=b"00" * 16000))
        from types import SimpleNamespace
        self.s.rec.proc = SimpleNamespace(returncode=0)
        with patch("twop.media.transcribe") as network, patch("twop.media.local_voice",
                                                            AsyncMock(return_value="draft")) as local:
            response = await self.s.request({"op":"transcribe"})
            self.assertEqual(response["draft"], "draft")
            self.assertTrue(response["state"]["localVoice"])
            network.assert_not_called()
            local.assert_awaited_once()
            self.assertEqual(media.wave_bytes(b"00" * 100)[:4], b"RIFF")
