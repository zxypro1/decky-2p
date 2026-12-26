import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
from twop import gallery, media, providers
from twop.agent import user
from twop.service import Service


class Screenshots(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name).resolve()
        self.service = Service(self.home, self.home / "settings")
        self.addAsyncCleanup(self.service.close)
        self.agent = self.service.agent
        self.agent.configure({"key": "local-test"})
        self.agent.complete = AsyncMock(return_value=dict(role="assistant", content="ok", calls=[]))

    def shot(self, game, n, ext="jpg"):
        path = self.home / f".local/share/Steam/userdata/7/760/remote/{game}/screenshots/screen-{n}.{ext}"
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(b"\xff\xd8" + str(n).encode() + b"\xff\xd9")
        os.utime(path, (n, n))
        return path

    async def call(self, op, **kwargs):
        return await self.service.request(dict(op=op, **kwargs))

    async def test_page_order_thumbnails_and_current_game_filter(self):
        self.assertEqual((await self.call("screenshots"))["screenshots"]["total"], 0)
        files = [self.shot(10 + i % 2, i, "JPG") for i in range(8)]
        thumb = files[-1].parent / "thumbnails" / files[-1].name
        thumb.parent.mkdir()
        thumb.write_bytes(b"\xff\xd8preview\xff\xd9")
        (thumb.parent / "extra.jpg").write_bytes(b"\xff\xd8extra\xff\xd9")
        a = (await self.call("screenshots", refresh=True))["screenshots"]
        b = (await self.call("screenshots", page=1))["screenshots"]
        self.assertEqual((a["total"], a["pages"], b["page"]), (8, 2, 1))
        self.assertEqual([item["time"] for item in a["items"] + b["items"]], list(range(7000, -1, -1000)))
        self.assertEqual(a["items"][0]["thumb"], media.picture(thumb))
        self.assertEqual(a["items"][1]["thumb"], media.picture(files[-2]))
        self.assertNotIn("userdata", str(a))
        self.assertNotIn("screen-", str(a))
        sub = (await self.call("screenshots", filter="11", refresh=True))["screenshots"]
        self.assertEqual(sub["total"], 4)
        self.assertEqual(sub["items"][0]["id"], a["items"][0]["id"])
        self.assertEqual(len((await self.call("screenshots", size=6))["screenshots"]["items"]), 6)
        self.assertIn("error", await self.call("screenshots", size=400))
        self.assertIn("error", await self.call("screenshots", page=-1))
        self.agent.complete.assert_not_awaited()
        self.assertIsNone(self.service.attachment)

    async def test_cross_game_album_without_live_game_sends_only_on_request(self):
        old, new = self.shot(10, 1), self.shot(11, 2)
        a, b = (await self.call("screenshots"))["screenshots"]["items"]
        data = await self.call("attach_screenshots", ids=[b["id"], a["id"]], names={"10": "旧游戏", "11": "新游戏"})
        token = data["attachment"]["id"]
        expected = [media.picture(old), media.picture(new)]
        self.assertEqual([s["src"] for s in data["attachment"]["items"]], expected)
        self.agent.complete.assert_not_awaited()
        self.assertIn("error", await self.call("steer", attachment=token, text="hi"))
        old.unlink()
        self.assertNotIn("error", await self.call("send", attachment=token))
        await self.agent.task
        _, system, history, _, images, _ = self.agent.complete.call_args.args
        self.assertEqual(images, expected)
        self.assertLess(system.index("旧游戏"), system.index("新游戏"))
        self.assertIn("running game (metadata): null", system)
        self.assertEqual(history[-1]["content"], "Describe these screenshots")
        self.assertNotIn("data:image", str(self.agent.snapshot()))
        self.assertNotIn("data:image", self.agent.journal.path.read_text())
        self.assertIn("error", await self.call("send", attachment=token))
        await self.call("send", text="next")
        await self.agent.task
        self.assertIsNone(self.agent.complete.call_args.args[4])

    async def test_gallery_does_not_confuse_running_game_or_replace_attachment_on_error(self):
        path = self.shot(12, 1)
        item = (await self.call("screenshots"))["screenshots"]["items"][0]
        ident = item["id"]
        selected = (await self.call("attach_screenshots", ids=[ident]))["attachment"]
        for ids in ([], [ident, ident], ["../file"], [str(path)], [None], {}, list("abcde")):
            self.assertIn("error", await self.call("attach_screenshots", ids=ids))
        path.write_bytes(b"\xff\xd8changed\xff\xd9")
        self.assertIn("error", await self.call("attach_screenshots", ids=[ident]))
        await self.call("send", attachment=selected["id"], text="identify", game={"id":"99", "name":"Running"})
        await self.agent.task
        _, system, history, _, images, _ = self.agent.complete.call_args.args
        self.assertIn("Running", system)
        self.assertEqual(history[-1]["game"]["id"], "99")
        self.assertEqual(history[-1]["screenshots"][0]["id"], "12")
        self.assertEqual(images, [selected["items"][0]["src"]])

    async def test_language_change_preserves_attachment_and_localizes_only_implicit_prompt(self):
        self.shot(12, 1)
        shot, = (await self.call("screenshots"))["screenshots"]["items"]
        attachment = (await self.call("attach_screenshots", ids=[shot["id"]]))["attachment"]
        await self.call("ui_language", language="zh")
        result = await self.call("send", attachment=attachment["id"], text="", locale="en")
        self.assertNotIn("error", result)
        await self.agent.task
        self.assertEqual(self.agent.journal.history()[0]["content"], "请描述这张截图")
        await self.call("ui_language", language="en")
        self.assertEqual(self.agent.journal.history()[0]["content"], "请描述这张截图")

    async def test_symlinks_and_bad_images_cannot_replace_a_shot(self):
        path = self.shot(13, 1)
        outside = self.home / "outside.jpg"
        outside.write_bytes(b"\xff\xd8outside\xff\xd9")
        (path.parent / "link.jpg").symlink_to(outside)
        (path.parent / "thumbnails").symlink_to(self.home, target_is_directory=True)
        (path.parents[2] / "14").symlink_to(path.parents[1], target_is_directory=True)
        os.link(outside, path.parent / "hard.jpg")
        item, = (await self.call("screenshots"))["screenshots"]["items"]
        self.assertEqual(item["thumb"], media.picture(path))
        path.unlink()
        path.symlink_to(outside)
        self.assertIn("error", await self.call("attach_screenshots", ids=[item["id"]]))
        bad = self.shot(15, 2)
        bad.write_bytes(b"invalid")
        item, = (await self.call("screenshots", refresh=True))["screenshots"]["items"]
        self.assertIsNone(item["thumb"])
        self.assertIn("error", await self.call("attach_screenshots", ids=[item["id"]]))

    async def test_large_source_uses_in_memory_downsize(self):
        path = self.shot(13, 3)
        path.write_bytes(b"\xff\xd8" + b"x" * media.CAP + b"\xff\xd9")
        with patch.object(gallery, "_resize", return_value=b"\xff\xd8small\xff\xd9") as resize:
            item, = (await self.call("screenshots"))["screenshots"]["items"]
            result = await self.call("attach_screenshots", ids=[item["id"]])
        self.assertEqual([c.args[1] for c in resize.call_args_list], [320, 1920])
        self.assertEqual(result["attachment"]["items"][0]["src"], item["thumb"])

    def test_multiple_images_in_order_on_latest_user_only(self):
        shots = ["data:image/jpeg;base64,YQ==", "data:image/png;base64,Yg=="]
        for provider in ("ChatGPT", "OpenAI", "Claude", "Gemini", "Grok", "Compatible"):
            cfg = {"provider": provider, "model": "test", "key": "fake", "access_token": "fake",
                   "base": "http://127.0.0.1:1234"}
            _, _, body = providers.request(cfg, "sys", [user("old"), user("new")], [], shots)
            messages = body.get("messages", body.get("input"))
            self.assertNotIn("YQ==", str(messages[:-1]))
            parts = str(messages[-1]["content"])
            self.assertLess(parts.index("YQ=="), parts.index("Yg=="))
