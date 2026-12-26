"""The same small command surface powers Decky and local JSON-lines clients."""
import asyncio
from pathlib import Path
from uuid import uuid4

from .agent import Agent, game_context
from . import media, resources, tools
from .gallery import Gallery
from .voice import Voice


class Service:
    def __init__(self, home, directory, notify=None):
        self.agent = Agent(home, directory, notify)
        self.rec = media.Recorder()
        self.gallery = Gallery(self.agent.home)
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
            return {"error": str(exc)[:200] if isinstance(exc, ValueError) else "Action failed. Check path, permissions, and device."}

    async def dispatch(self, req):
        op, a = req["op"], self.agent
        game = game_context(req.get("game"))
        language = a.config["uiLanguage"]
        if language == "auto":
            language = "zh" if req.get("locale") == "zh" else "en"
        extra = {}
        voice_key = a.config["profiles"].get("OpenAI", {}).get("key")
        if isinstance(op, str) and op.startswith("chatgpt_"):
            if a.busy:
                raise ValueError("Stop the current task first")
            previous = a.scope
            await a.accounts.command(op[8:], req.get("account"), language)
            if a.accounts.action and a.config["provider"] == "ChatGPT":
                def sync_history(_):
                    if previous != a.scope:
                        a.restore()
                        self.attachment = None
                a.accounts.task.add_done_callback(sync_history)
        elif op == "folders":
            result = await asyncio.to_thread(tools.folders, a.home, req.get("path", ""),
                                             (a.journal.directory,), req.get("page", 0))
            return {"folders": result}
        elif op == "screenshots":
            result = await asyncio.to_thread(self.gallery.page, req.get("page", 0), req.get("size", 4),
                                             req.get("filter"), req.get("refresh", False))
            return {"screenshots": result}
        elif op == "ui_language":
            a.set_ui_language(req.get("language"))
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
        elif op in ("send", "steer", "queue"):
            text, image, sources = req.get("text", ""), None, None
            if req.get("attachment"):
                if not self.attachment or op != "send" or req["attachment"] != self.attachment[0]:
                    raise ValueError("Attachment expired. Select the screenshot again.")
                _, image, sources = self.attachment
                if text.strip().startswith(("!", "/compact")):
                    raise ValueError("Remove attachments or enter a question first")
                if not text.strip():
                    if language == "zh":
                        text = "请描述这些截图" if len(sources) > 1 else "请描述这张截图"
                    else:
                        text = "Describe these screenshots" if len(sources) > 1 else "Describe this screenshot"
            a.start(text, game, image, op, sources=sources)
            if image:
                self.attachment = None
        elif op == "attach_screenshots":
            a.idle()
            items = await asyncio.to_thread(self.gallery.select, req.get("ids"))
            names = req.get("names") or {}
            if not isinstance(names, dict):
                raise ValueError("Invalid game info")
            sources = [dict(id=item["game"], name=str(names.get(item["game"]) or "App " + item["game"])[:150])
                       for item in items]
            ident = uuid4().hex
            # Keep the exact bytes previewed, even if a Steam file changes.
            self.attachment = (ident, [entry["src"] for entry in items], sources)
            extra["attachment"] = {"id": ident, "items": items}
        elif op == "remove":
            self.attachment = None
        elif isinstance(op, str) and op.startswith("voice_"):
            if self.rec.task and op != "voice_cancel":
                raise ValueError("Finish recording first")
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
                raise ValueError("No recording to transcribe")
        elif op != "state":
            raise ValueError("Unknown action")
        voice = self.voice.snapshot(voice_key)
        local = isinstance(self.recording[0], tuple) if self.recording else voice["ready"] and voice["source"] != "cloud"
        return {"state": {**a.snapshot(int(req.get("offset", 0))), "voice": voice, "localVoice": local}, **extra}
