import asyncio
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import tempfile
from threading import Event, Thread
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
from twop import providers
from twop.agent import Agent, user


def sse(events):
    return [b"data: " + json.dumps(x).encode() + b"\n" for x in events]


def delta(obj, end=False):
    return {"choices": [{"delta": obj, "finish_reason": "stop" if end else None}]}


class Protocol(unittest.TestCase):
    def test_stream_and_incomplete(self):
        part = {"index": 0, "id": "c", "function": {"name": "read", "arguments": '{"path":'}}
        lines = sse([delta({"content": "看一下"}), delta({"tool_calls": [part]}),
                     delta({"tool_calls": [{"index": 0, "function": {"arguments": '"f"}'}}]}, True)])
        output = []
        result = providers.parse(lines, output.append, Event())
        self.assertEqual(output, ["看一下"])
        self.assertEqual(result["calls"][0]["args"]["path"], "f")
        with self.assertRaises(ValueError):
            providers.parse(lines[:-1], output.append, Event())

    def test_truncated_tool_is_never_dispatched(self):
        for event in ({"type": "message_delta", "delta": {"stop_reason":"max_tokens"}},
                      {"choices":[{"finish_reason":"length", "delta":{"content":"partial"}}]}):
            with self.assertRaisesRegex(ValueError, "截断"):
                providers.parse(sse([event]), print, Event())

    def test_claude_sse(self):
        parts = sse([{"type": "message_start", "message": {"usage": {"input_tokens": 3}}},
                     {"type": "content_block_start", "index": 0,
                      "content_block": {"type": "tool_use", "name": "ls", "id": "tool_1"}},
                     {"type": "content_block_delta", "index": 0, "delta": {"partial_json": "{}"}},
                     {"type": "message_delta", "usage": {"output_tokens": 4}},
                     {"type": "message_stop"}])
        result = providers.parse(parts, print, Event())
        self.assertEqual(result["tokens"], 7)
        self.assertEqual(result["calls"], [{"name": "ls", "args": {}, "id": "tool_1"}])

    def test_wav_format(self):
        from twop.media import wave_bytes
        import io, wave
        with wave.open(io.BytesIO(wave_bytes(b"12" * 16000))) as wav:
            self.assertEqual((wav.getframerate(), wav.getnchannels(), wav.getnframes()), (16000, 1, 16000))

    def test_provider_wire_formats(self):
        calls = [{"name": "ls", "args": {}, "id": "c", "extra_content": {"google": {"thought_signature": "s"}}}]
        messages = [user("look"), {"role": "assistant", "content": "", "calls": calls},
                    {"role": "tool", "call_id": "c", "content": "a"}]
        for provider in ("OpenAI", "Claude", "Grok", "Gemini"):
            url, auth, body = providers.request({"provider": provider, "model": "m", "key": "k"},
                                                 "system", messages, [], "data:image/jpeg;base64,YQ==")
            self.assertNotIn("Authorization", body)
            self.assertIn("YQ==", str(body))
            if provider == "Claude":
                self.assertTrue(url.endswith("/messages"))
                self.assertEqual(body["messages"][-1]["content"][0]["type"], "tool_result")
                self.assertIn("x-api-key", auth)
            else:
                self.assertTrue(url.endswith("/chat/completions"))
                self.assertEqual(body["messages"][-1]["tool_call_id"], "c")
                self.assertIn("thought_signature", str(body))
                self.assertEqual(auth["Authorization"], "Bearer k")

    def test_untrusted_endpoints(self):
        for url in ("file:///path", "http://example.com/v1", "https://user@host", "https://host/?a=1"):
            with self.assertRaises(ValueError):
                providers.endpoint({"provider": "Compatible", "base": url})

    def test_decky_entry(self):
        import types
        with patch.dict(sys.modules, {"decky": types.SimpleNamespace()}):
            import main
            async def start():
                with tempfile.TemporaryDirectory() as tmp:
                    main.decky.DECKY_USER_HOME = tmp
                    main.decky.DECKY_PLUGIN_SETTINGS_DIR = tmp + "/settings"
                    plugin = main.Plugin()
                    await plugin._main()
                    result = await plugin.request({"op": "state"})
                    self.assertEqual(result["state"]["mode"], "chat")
                    await plugin._unload()
            asyncio.run(start())


class Integration(unittest.IsolatedAsyncioTestCase):
    async def test_real_http_and_local_edit(self):
        requests = []

        class Fake(BaseHTTPRequestHandler):
            def do_POST(self):
                assert self.path == "/v1/chat/completions"
                requests.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
                item = len(requests)
                if item < 3:
                    name, args = (("read", {"path": "f"}) if item == 1 else
                                  ("edit", {"path": "f", "old_text": "before", "new_text": "after"}))
                    d = {"tool_calls": [dict(index=0, id="c" + str(item),
                                             function=dict(name=name, arguments=json.dumps(args)))]}
                else:
                    d = {"content": "done"}
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.end_headers()
                self.wfile.write(b"".join(sse([delta(d, True)])) + b"\ndata: [DONE]\n\n")

            def log_message(self, *args):
                pass

        with ThreadingHTTPServer(("127.0.0.1", 0), Fake) as http, tempfile.TemporaryDirectory() as tmp:
            Thread(target=http.serve_forever, daemon=True).start()
            root = Path(tmp) / "code"
            root.mkdir()
            target = root / "f"
            target.write_text("before")
            a = Agent(tmp, Path(tmp) / "state")
            a.configure(dict(mode="dev", provider="Compatible", workspace="code",
                             base=f"http://127.0.0.1:{http.server_port}/v1"))
            with patch.dict("os.environ", {"no_proxy": "127.0.0.1"}):
                try:
                    a.start("fix", {"id": 42, "name": "Example"})
                    for i in range(200):
                        if a.pending or not a.busy:
                            break
                        await asyncio.sleep(.01)
                    self.assertTrue(a.pending, a.error)
                    self.assertEqual(target.read_text(), "before")
                    a.decide(a.pending["id"], True)
                    await asyncio.wait_for(a.task, 4)
                    self.assertEqual(a.phase, "done", a.error)
                    self.assertEqual(target.read_text(), "after")
                    self.assertEqual(len(requests), 3)
                    self.assertTrue(all("Example" in r["messages"][0]["content"] for r in requests))
                    self.assertEqual(requests[1]["messages"][-1]["content"], "before")
                finally:
                    await a.cancel()
                    await asyncio.to_thread(http.shutdown)
