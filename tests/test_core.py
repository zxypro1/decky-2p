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

    async def test_interface_language_is_independent_of_provider_history_and_voice(self):
        self.assertEqual(self.a.snapshot()["uiLanguage"], "auto")
        self.a.append(user("Settings"))
        previous = self.a.snapshot()
        voice = dict(self.s.voice.options)
        # Saving the UI must work even if the current provider cannot be used.
        with patch.object(self.a, "configure", side_effect=AssertionError("provider reset")):
            result = await self.s.request(dict(op="ui_language", language="zh"))
        self.assertEqual(result["state"]["uiLanguage"], "zh")
        self.assertEqual(self.a.snapshot(), {**previous, "uiLanguage": "zh"})
        self.assertEqual(self.s.voice.options, voice)
        for language in ("fr", "", None, [], 0):
            invalid = await self.s.request(dict(op="ui_language", language=language))
            self.assertEqual(invalid, {"error": "Invalid language setting"})
        reloaded = Service(self.home, self.dir)
        self.addAsyncCleanup(reloaded.close)
        self.assertEqual(reloaded.agent.snapshot()["uiLanguage"], "zh")
        self.assertEqual(reloaded.agent.snapshot()["head"], previous["head"])
        self.assertEqual(reloaded.voice.options, voice)
        for language in ("en", "auto"):
            changed = await reloaded.request(dict(op="ui_language", language=language))
            self.assertEqual(changed["state"]["uiLanguage"], language)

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
            self.assertEqual(len(specs), 8 if mode == "dev" else 1)
            self.assertEqual(specs[-1]["name"], "read_game_screen")
            self.assertIn("read_game_screen", system)
            self.assertIsNone(image)
        self.assertEqual(game_context({"id": "../0"}), {})
        self.assertEqual(game_context(None), {})

    async def test_screenshot_checks_gamescope_before_and_after_capture(self):
        def prop(value):
            return media.subprocess.CompletedProcess([], 0, stdout=value)

        game = prop(b"GAMESCOPE_FOCUSED_APP_GFX = 620\n")
        steam = prop(b"GAMESCOPE_FOCUSED_APP_GFX = 769\n")
        with patch.object(media.shutil, "which", return_value="/usr/bin/gamescopectl"), \
                patch.object(media.subprocess, "run") as query, \
                patch.object(media, "_capture_frame", AsyncMock(return_value="frame")) as frame:
            for failure in (steam, prop(b"GAMESCOPE_FOCUSED_APP_GFX: not found."),
                            prop(b"GAMESCOPE_FOCUSED_APP = 620\n"), FileNotFoundError(),
                            media.subprocess.TimeoutExpired("xprop", 1)):
                query.side_effect = [failure]
                with self.assertRaises(ValueError):
                    await media.capture(GAME["id"])
            frame.assert_not_awaited()
            query.side_effect = [game, steam]
            with self.assertRaisesRegex(ValueError, "Return to the game"):
                await media.capture(GAME["id"])
            query.side_effect = [game, game]
            self.assertEqual(await media.capture(GAME["id"]), "frame")
            self.assertEqual(frame.await_count, 2)

    def test_quick_access_takes_input_focus_but_game_stays_on_base_plane(self):
        def xprop(command, **kwargs):
            values = {"GAMESCOPE_FOCUSED_APP": "769", "GAMESCOPE_FOCUSED_APP_GFX": "620"}
            name = command[-1]
            return media.subprocess.CompletedProcess(command, 0, stdout=f"{name} = {values[name]}\n".encode())

        with patch.object(media.subprocess, "run", side_effect=xprop):
            media.check_game_focus("620")
            with self.assertRaisesRegex(ValueError, "Return to the game"):
                media.check_game_focus("769")

    async def test_removed_shortcuts_cannot_capture_or_read_the_gallery(self):
        with patch("twop.media.capture") as capture, patch.object(self.s.gallery, "select") as select:
            for op in ("capture", "recent"):
                self.assertEqual(await self.s.request(dict(op=op, game=GAME)), {"error":"Unknown action"})
            capture.assert_not_awaited()
            select.assert_not_called()
            self.assertIsNone(self.s.attachment)

    async def test_chat_cannot_use_project_tools_even_with_a_game(self):
        self.a.complete = AsyncMock(return_value=response("", [call("write", path="x", content="hi")]))
        self.a.start("hello", GAME)
        await self.a.task
        self.assertEqual(self.a.phase, "error")
        self.assertFalse((self.root / "x").exists())

    async def test_screen_setting_persists_and_blocks_unadvertised_calls(self):
        self.assertTrue(self.a.snapshot()["autoScreen"])
        self.assertIn("error", await self.s.request(dict(op="settings", autoScreen="false")))
        await self.s.request(dict(op="settings", autoScreen=False))
        self.assertFalse(Agent(self.home, self.dir).snapshot()["autoScreen"])
        requests = [
            ("这里怎么走？", GAME, None),
            ("这里怎么走？", None, None),
            ("这里怎么走？", {"id": 769}, None),
            ("/compact-info", GAME, None),
            ("!pwd", GAME, None),
            ("请解释这一张", GAME, ["album-photo"]),
        ]
        with patch("twop.media.capture") as capture:
            for i, (text, game, image) in enumerate(requests):
                with self.subTest(text=text, index=i):
                    self.a.configure(dict(autoScreen=i != 0))
                    self.a.complete = AsyncMock(side_effect=[
                        response("", [call("read_game_screen")]), response("done")])
                    self.a.start(text, game, image)
                    await self.a.task
                    self.assertFalse(self.a.error)
                    for request in self.a.complete.await_args_list:
                        self.assertEqual(request.args[3], [])
                        self.assertEqual(request.args[4], image)
            capture.assert_not_awaited()

    async def test_screen_tool_cannot_choose_target_or_read_from_project_output(self):
        self.a.configure(dict(mode="dev", workspace="demo"))
        (self.root / "data").write_text("read_game_screen")
        for text, first in [
            ("下一步？", call("read_game_screen", appid="99", path="/tmp/pic")),
            ("@data", call("read_game_screen")),
            ("读文件", call("read", path="data")),
        ]:
            with self.subTest(text=text), patch("twop.media.capture") as capture:
                self.a.complete = AsyncMock(side_effect=[
                    response("", [first]), response("", [call("read_game_screen")]), response("done")])
                self.a.start(text, GAME)
                await self.a.task
                self.assertEqual(self.a.phase, "done", self.a.error)
                capture.assert_not_awaited()
                for request in self.a.complete.await_args_list[1:]:
                    self.assertNotIn("read_game_screen", [s["name"] for s in request.args[3]])

    async def test_screen_is_transient_and_not_duplicated_or_queued(self):
        self.a.configure(dict(mode="dev", workspace="demo"))
        second = dict(call("read_game_screen"), id="again")
        self.a.complete = AsyncMock(side_effect=[
            response("", [call("read_game_screen"), second]),
            response("", [call("ls")]), response("done"), response("next")])
        with patch("twop.media.capture", return_value="frame-data") as capture:
            self.a.start("该保留哪张卡牌？", GAME)
            self.a.start("下一条", GAME, action="queue")
            await self.a.task
            capture.assert_awaited_once_with("620")
        self.assertEqual(self.a.phase, "done", self.a.error)
        calls = self.a.complete.await_args_list
        self.assertEqual([c.args[4] for c in calls], [None, "frame-data", None, None])
        self.assertEqual([any(s["name"] == "read_game_screen" for s in c.args[3]) for c in calls],
                         [True, False, False, True])
        self.assertNotIn("frame-data", str(self.a.snapshot()) + self.a.journal.path.read_text())

    async def test_steering_uses_the_new_game_and_never_forwards_an_old_frame(self):
        self.a.complete = AsyncMock(side_effect=[
            response("", [call("read_game_screen")]),
            response("", [dict(call("read_game_screen"), id="new-game")]), response()])

        async def capture(appid):
            if appid == "620":
                self.a.start("这边往哪走？", {"id":"123"}, action="steer")
            return "frame-" + appid

        with patch("twop.media.capture", side_effect=capture):
            self.a.start("我想要更多提示", GAME)
            await self.a.task
        self.assertEqual(self.a.phase, "done", self.a.error)
        self.assertEqual([c.args[4] for c in self.a.complete.await_args_list], [None, None, "frame-123"])
        self.assertIn("switched games", self.a.complete.call_args.args[1])
        self.assertNotIn("frame-", self.a.journal.path.read_text())

    async def test_screen_failure_keeps_answering_without_an_album_fallback(self):
        self.a.complete = AsyncMock(side_effect=[
            response("", [call("read_game_screen")]), response("请说一下关卡名")])
        with patch("twop.media.capture", side_effect=ValueError("internal detail")) as capture, \
                patch.object(self.s.gallery, "select") as select:
            self.a.start("这个值不值得买？", GAME)
            await self.a.task
            capture.assert_awaited_once_with("620")
            select.assert_not_called()
        self.assertEqual(self.a.phase, "done", self.a.error)
        self.assertIsNone(self.a.complete.call_args.args[4])
        self.assertNotIn("internal detail", str(self.a.snapshot()))
        self.assertIn("Could not read the game screen", self.a.snapshot()["messages"][-2]["text"])
        self.assertEqual(self.a.snapshot()["messages"][-1]["text"], "请说一下关卡名")

    async def test_switches_and_followups_only_read_after_the_model_requests_a_frame(self):
        self.a.complete = AsyncMock(side_effect=[
            reply for i in range(4) for reply in
            (response("", [dict(call("read_game_screen"), id=f"live-{i}")]), response())])
        other = {"id": "42", "name": "Other game"}
        with patch("twop.media.capture", side_effect=["frame-A", "frame-B", "frame-C", "frame-C"]) as capture:
            for text, game in [("这关怎么过？", GAME), ("现在呢？", GAME),
                               ("那接下来呢", other), ("然后呢", other)]:
                self.a.start(text, game)
                await self.a.task
                self.assertEqual(self.a.phase, "done", self.a.error)
                self.assertEqual(self.a.snapshot()["messages"][-2]["text"], "Game screen captured")
            self.assertEqual([c.args[0] for c in capture.await_args_list], ["620","620","42","42"])
        calls = self.a.complete.await_args_list
        decisions, answers = calls[::2], calls[1::2]
        for request in decisions:
            self.assertIsNone(request.args[4])
            self.assertEqual([spec["name"] for spec in request.args[3]], ["read_game_screen"])
            self.assertIn("No live frame is attached yet", request.args[1])
            self.assertIn("game-screen", request.args[1])
        self.assertEqual([c.args[4] for c in answers], ["frame-A", "frame-B", "frame-C", "frame-C"])
        self.assertTrue(all(not c.args[3] for c in answers))
        self.assertIn("frame has expired", decisions[1].args[1])
        self.assertIn("Frame data changed", answers[1].args[1])
        self.assertIn("switched games", decisions[2].args[1])
        self.assertIn("Other game", decisions[2].args[1])
        self.assertNotIn("Frame data changed", answers[2].args[1])
        self.assertIn("identical", answers[3].args[1])
        self.assertNotIn("frame-", self.a.journal.path.read_text() + str(self.a.snapshot()))

    async def test_followup_after_model_read_gets_new_frame_and_expires_old_result(self):
        self.a.complete = AsyncMock(side_effect=[
            response("", [call("read_game_screen")]), response(),
            response("", [dict(call("read_game_screen"), id="follow-up")]), response()])
        with patch("twop.media.capture", side_effect=["first-image", "new-image"]):
            self.a.start("还能拿到额外奖励吗？", GAME)
            await self.a.task
            self.a.start("这个呢", GAME)
            await self.a.task
        calls = self.a.complete.await_args_list
        self.assertEqual([c.args[4] for c in calls], [None, "first-image", None, "new-image"])
        previous = next(m for m in calls[-1].args[2] if m.get("screen"))
        self.assertIn("expired", previous["content"])
        self.assertEqual(previous["call_id"], "id1")
        self.assertEqual(self.a.journal.history()[2]["content"], "Game screen captured")

    async def test_title_query_and_game_transitions_supply_context_for_each_decision(self):
        self.a.complete = AsyncMock(side_effect=[
            response(), response("", [call("read_game_screen")]), response(), response(),
            response("", [dict(call("read_game_screen"), id="new-game")]), response()])
        with patch("twop.media.capture", return_value="current-frame") as capture:
            for text, game in [("我在玩什么游戏？", GAME), ("现在呢？", GAME),
                               ("现在呢？", None), ("现在呢？", GAME)]:
                self.a.start(text, game)
                await self.a.task
        calls = self.a.complete.await_args_list
        self.assertEqual([c.args[4] for c in calls], [None, None, "current-frame", None, None, "current-frame"])
        self.assertEqual(capture.await_count, 2)
        self.assertIn("Portal 2", calls[0].args[1])
        self.assertIn("No game", calls[3].args[1])
        self.assertIn("newly detected game", calls[4].args[1])
        self.assertNotIn("identical", calls[5].args[1])

    async def test_no_wording_or_prior_read_can_trigger_capture_without_a_model_call(self):
        self.a.complete = AsyncMock(side_effect=[
            response("", [call("read_game_screen")]), response(),
            *[response() for _ in range(11)]])
        with patch("twop.media.capture", return_value="new-image") as capture:
            self.a.start("难道我要原路返回？", GAME)
            await self.a.task
            for text, game, image in [
                ("现在呢？", GAME, None),
                ("这关怎么过？", {"id":"42"}, None),
                ("帮我看看当前游戏画面", GAME, None),
                ("今天吃什么好？", GAME, None),
                ("然后呢？", GAME, None),
                ("这里怎么走？不要读屏", GAME, None),
                ("这关怎么过？", GAME, ["album"]),
                ("现在呢？", GAME, None),
                ("这段代码怎么过关卡测试？", GAME, None),
                ("你好", {"id":"42"}, None),
                ("现在是什么情况？", None, None),
            ]:
                self.a.start(text, game, image)
                await self.a.task
                self.assertEqual(self.a.phase, "done", self.a.error)
                self.assertEqual(self.a.complete.call_args.args[4], image)
            capture.assert_awaited_once_with("620")

    async def test_tool_availability_does_not_depend_on_user_wording(self):
        self.a.complete = AsyncMock(return_value=response())
        with patch("twop.media.capture") as capture:
            for text in ("这里怎么走？", "别截图，只给提示", "Without screenshots, what next?",
                         "解释验证码的含义", "¿Y ahora?", "修复编程错误", "ここは？"):
                self.a.start(text, GAME)
                await self.a.task
                _, system, history, specs, image, _ = self.a.complete.call_args.args
                self.assertEqual(history[-1]["content"], text)
                self.assertIn("Respect refusals", system)
                self.assertIn("sensitive", system)
                self.assertEqual([tool["name"] for tool in specs], ["read_game_screen"])
                self.assertIsNone(image)
            capture.assert_not_awaited()

    async def test_unsuccessful_tool_call_never_reuses_a_frame_or_retries(self):
        self.a.complete = AsyncMock(side_effect=[
            response("", [call("read_game_screen")]), response(),
            response("", [dict(call("read_game_screen"), id="failed")]), response()])
        with patch("twop.media.capture", side_effect=["old-image", ValueError("internal")]) as capture:
            self.a.start("这个任务怎么做？", GAME)
            await self.a.task
            self.a.start("下一步呢？", GAME)
            await self.a.task
        self.assertEqual(capture.await_count, 2)
        self.assertEqual(self.a.complete.await_count, 4)
        self.assertIsNone(self.a.complete.call_args.args[4])
        self.assertFalse(self.a.complete.call_args.args[3])
        self.assertIn("capture failed", self.a.complete.call_args.args[1])
        self.assertIn("Could not read the game screen", self.a.snapshot()["messages"][-2]["text"])
        self.assertNotIn("internal", str(self.a.snapshot()))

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

    async def test_unknown_actions_never_start_a_task(self):
        self.a.complete = AsyncMock()
        self.assertEqual(await self.s.request({"op": "check"}), {"error": "Unknown action"})
        with self.assertRaisesRegex(ValueError, "Unknown action"):
            self.a.start("message", action="unknown")
        self.assertFalse(self.a.busy)
        self.assertIsNone(self.a.pending)
        self.a.complete.assert_not_awaited()
        self.assertFalse(self.a.journal.history())

    async def test_picker_only_lists_safe_folders_and_rechecks_when_saving(self):
        async def browse(path="", page=0):
            return await self.s.request({"op": "folders", "path": path, "page": page})

        (self.home / ".ssh").mkdir()
        (self.home / "link").symlink_to(self.root)
        (self.home / "notes.txt").touch()
        (self.home / "skip\nbad").mkdir()
        (self.root / "node_modules").mkdir()
        for i in range(8):
            (self.root / f"项目 {i}").mkdir()
        folder = (await browse())["folders"]
        self.assertEqual(folder["names"], ["demo"])
        self.assertFalse(folder["selectable"])
        first = (await browse("demo"))["folders"]
        self.assertTrue(first["selectable"])
        self.assertEqual(first["names"], [f"项目 {i}" for i in range(5)])
        self.assertEqual((await browse("demo", 1))["folders"]["names"], ["项目 5", "项目 6", "项目 7"])
        self.assertEqual((await browse("demo/项目 7"))["folders"]["names"], [])
        self.assertEqual(self.a.config["workspace"], "")
        for path in ("..", "/", "demo/../demo", "link", ".ssh", "settings", "notes.txt", "demo/node_modules"):
            self.assertIn("error", await browse(path))
        selected = "demo/项目 7"
        self.assertEqual((await self.s.request({"op": "settings", "workspace": selected}))["state"]["workspace"], selected)
        last = self.root / "项目 6"
        last.rmdir()
        self.assertIn("error", await self.s.request({"op": "settings", "workspace": "demo/项目 6"}))
        last.symlink_to(self.root)
        self.assertIn("error", await self.s.request({"op": "settings", "workspace": "demo/项目 6"}))
        self.assertEqual(self.a.config["workspace"], selected)
        self.assertIsNone(self.a.pending)
        self.assertIsNone(self.a.task)

    async def test_missing_branch_does_not_break_reopening_project(self):
        self.a.configure(dict(mode="dev", workspace="demo"))
        self.a.append(user("old"))
        self.a.journal.path.unlink()
        restored = Agent(self.home, self.dir)
        self.assertIsNone(restored.journal.head)
        self.assertFalse(restored.config["heads"])
        self.assertEqual(restored.workspace(), self.root)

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
