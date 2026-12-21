"""The same small command surface powers Decky and local JSON-lines clients."""
import asyncio
from pathlib import Path
from uuid import uuid4

from .agent import Agent, game_context
from . import media, resources
from .voice import Voice


class Service:
    def __init__(self, home, directory, notify=None):
        self.agent = Agent(home, directory, notify)
        self.rec = media.Recorder()
        self.voice = Voice(self.agent.home, self.agent.journal.directory)
        self.recording = None
        self.attachment = None
        self.lock = asyncio.Lock()

    async def close(self):
        self.attachment = None
        self.recording = None
        await asyncio.gather(self.rec.close(), self.agent.cancel(), self.voice.close())
        await self.agent.accounts.close()

    async def request(self, req):
        try:
            async with self.lock:
                return await self.dispatch(req)
        except (KeyError, OSError, ValueError, TypeError, asyncio.TimeoutError) as exc:
            return {"error": str(exc)[:200] if isinstance(exc, ValueError) else "操作失败，请检查路径、权限和设备"}

    async def dispatch(self, req):
        op, a = req["op"], self.agent
        game = game_context(req.get("game"))
        extra = {}
        voice_key = a.config["profiles"].get("OpenAI", {}).get("key")
        if isinstance(op, str) and op.startswith("chatgpt_"):
            if a.busy:
                raise ValueError("请先停止当前任务")
            previous = a.scope
            await a.accounts.command(op[8:], req.get("account"))
            if a.accounts.action and a.config["provider"] == "ChatGPT":
                def sync_history(_):
                    if previous != a.scope:
                        a.restore()
                        self.attachment = None
                a.accounts.task.add_done_callback(sync_history)
        elif op == "settings":
            a.configure(req)
            self.attachment = None
        elif op == "select":
            a.select(req.get("id"))
            self.attachment = None
        elif op == "export":
            a.idle()
            extra["exported"] = str(a.journal.export(a.home))
        elif op == "tree":
            extra["tree"] = a.journal.tree(a.scope)
            extra["resources"] = list(resources.resources(a.workspace())) if a.config["workspace"] else []
        elif op == "decide":
            a.decide(req["id"], req["allow"])
        elif op == "abort":
            await a.cancel()
        elif op in ("send", "steer", "queue", "check"):
            text, image = req.get("text", ""), None
            if req.get("attachment"):
                if (not self.attachment or op != "send" or
                        (req["attachment"], game.get("id")) != self.attachment[:2]):
                    raise ValueError("附件已失效或游戏已切换，请重新截图")
                image = self.attachment[2]
                if text.strip().startswith(("!", "/compact")):
                    raise ValueError("请先移除附件或输入问题")
            a.start(text or ("请描述这张截图" if image else ""), game, image, op)
            if image:
                self.attachment = None
        elif op in ("capture", "recent"):
            a.idle()
            if not game:
                raise ValueError("需要先启动游戏")
            image = (await media.capture() if op == "capture" else
                     await asyncio.to_thread(media.recent, a.home, game["id"]))
            ident = uuid4().hex
            self.attachment = (ident, game["id"], image)
            extra["attachment"] = {"id": ident, "src": image, "game": game["id"]}
        elif op == "remove":
            self.attachment = None
        elif isinstance(op, str) and op.startswith("voice_"):
            if self.rec.task and op != "voice_cancel":
                raise ValueError("请先完成录音")
            await self.voice.command(req, voice_key)
        elif op == "record":
            # Freeze destination and context for this recording, including during downloads.
            route = await self.voice.route(voice_key)
            project = Path(a.config["workspace"]).name if a.dev else ""
            prompt = media.hint(game.get("name"), project, self.voice.options["language"])
            await self.rec.start()
            self.recording = (route, self.voice.options["language"], self.voice.options["device"], prompt)
        elif op in ("transcribe", "discard"):
            recording, self.recording = self.recording, None
            if op == "discard":
                await self.rec.finish()
            elif recording:
                extra["draft"] = await self.rec.finish(*recording)
            else:
                raise ValueError("没有待转写的录音")
        elif op != "state":
            raise ValueError("未知操作")
        voice = self.voice.snapshot(a.config["profiles"].get("OpenAI", {}).get("key"))
        local = isinstance(self.recording[0], tuple) if self.recording else voice["ready"] and voice["source"] != "cloud"
        return {"state": {**a.snapshot(int(req.get("offset", 0))), "voice": voice, "localVoice": local}, **extra}
