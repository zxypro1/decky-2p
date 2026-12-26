"""Decky Loader API v1 entry point. No root flag or external daemon."""
import decky
from twop.service import Service


class Plugin:
    async def _main(self):
        async def notify(phase):
            await decky.emit("phase", phase, self.service.agent.config["uiLanguage"])

        self.service = Service(decky.DECKY_USER_HOME, decky.DECKY_PLUGIN_SETTINGS_DIR, notify)

    async def request(self, req):
        if not hasattr(self, "service"):
            return {"error": "2P is starting. Try again shortly."}
        return await self.service.request(req)

    async def _unload(self):
        if hasattr(self, "service"):
            await self.service.close()
