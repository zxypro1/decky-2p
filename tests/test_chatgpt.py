"""Local browser callbacks and real signature checks. No account or internet required."""
import asyncio
import base64
import hashlib
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import ssl
import subprocess
import sys
import tempfile
from threading import Event, Thread
import time
import unittest
from unittest.mock import patch
import urllib.request
from urllib.parse import parse_qs, urlencode, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
from twop import oidc, responses, chatgpt
from twop.service import Service


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def sse(*events):
    return b"".join(b"data: " + json.dumps(event).encode() + b"\n\n" for event in events)


def completed(*items):
    return dict(type="response.completed", response=dict(status="completed", output=items, usage={"total_tokens": 28}))


class Identity:
    def __init__(self, path):
        self.path = path
        subprocess.run(["openssl", "genpkey", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:2048",
                        "-out", str(path)], check=True, capture_output=True)
        modulus = subprocess.check_output(["openssl", "rsa", "-noout", "-modulus", "-in", str(path)])
        self.key = dict(kid="test", kty="RSA", n=b64(bytes.fromhex(modulus.decode().split("=")[1])), e="AQAB")

    def sign(self, **claims):
        payload = dict(iss=oidc.ISSUER, sub="subject", aud="issued", nonce="nonce", iat=int(time.time()),
                       exp=int(time.time()) + 3600, email="test@example.org")
        payload.update(claims)
        head = b64(json.dumps(dict(alg="RS256", kid="test")).encode())
        data = head + "." + b64(json.dumps(payload).encode())
        sig = subprocess.check_output(["openssl", "dgst", "-sha256", "-sign", str(self.path)], input=data.encode())
        return data + "." + b64(sig)


async def browse(link, host=None):
    url = urlsplit(link)
    reader, writer = await asyncio.open_connection("127.0.0.1", url.port)
    target = url.path + ("?" + url.query if url.query else "")
    writer.write(f"GET {target} HTTP/1.1\r\nHost: {host or url.netloc}\r\n\r\n".encode())
    raw = (await reader.read()).decode()
    writer.close()
    await writer.wait_closed()
    return raw


class Flow(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.identity = Identity(Path(folder.name) / "key")

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "demo").mkdir()
        self.directory = self.root / "settings"
        self.start()
        self.requests, self.forms, self.revocations = [], [], []
        self.nonce = self.challenge = self.redirect = ""
        self.scopes = "openid profile email offline_access resource.invoke " + oidc.PLAN
        self.sub = "subject"
        self.fault = ""
        self.sent = 0
        fixture = self

        class MockOpenAI(BaseHTTPRequestHandler):
            def send(self, data, status=200):
                self.send_response(status)
                self.send_header("Content-Type", "text/event-stream" if isinstance(data, bytes) else "application/json")
                self.end_headers()
                self.wfile.write(data if isinstance(data, bytes) else json.dumps(data).encode())

            def do_GET(self):
                if self.path == "/.well-known/jwks.json":
                    return self.send({"keys": [fixture.identity.key]})
                if self.path == "/.well-known/openid-configuration":
                    return self.send(dict(issuer=oidc.ISSUER, revocation_endpoint=oidc.ISSUER + "/revoke"))
                assert self.path == "/v1/models"
                assert self.headers["Authorization"].startswith("Bearer PRIVATE_ACCESS")
                return self.send(dict(models=[dict(slug="hidden", visibility="hide"),
                                               dict(slug="model-1", display_name="First", visibility="list"),
                                               dict(slug="model-2", display_name="Second", visibility="list")]))

            def do_POST(self):
                payload = self.rfile.read(int(self.headers["Content-Length"]))
                if self.path == "/v1/responses":
                    assert self.headers["Authorization"].startswith("Bearer PRIVATE_ACCESS")
                    body = json.loads(payload)
                    fixture.requests.append(body)
                    if fixture.fault == "quota":
                        return self.send(dict(error=dict(code="subscription_sharing_usage_limit_exceeded",
                                                         message="PRIVATE_SERVER_DETAIL")), 429)
                    if fixture.fault == "game-screen" and any(
                            t["name"] == "read_game_screen" for t in body.get("tools", [])):
                        call = dict(type="function_call", name="read_game_screen",
                                    call_id=f"screen_{len(fixture.requests)}", arguments="{}")
                        self.send(sse(completed(call)))
                    elif len(fixture.requests) == 1 and any(t["name"] == "project" for t in body.get("tools", [])):
                        call = dict(type="function_call", name="write", namespace="project",
                                    call_id="call_1", arguments='{"path":"demo.txt","content":"2P"}')
                        self.send(sse(dict(type="response.output_item.done", item=call),
                                      completed(dict(type="reasoning", encrypted_content="opaque"), call)))
                    else:
                        self.send(sse(dict(type="response.output_text.delta", delta="完成"),
                                      completed(dict(type="message", role="assistant", phase="final_answer",
                                                     content=[dict(type="output_text", text="完成")]))))
                    return
                form = {k: v[0] for k, v in parse_qs(payload.decode()).items()}
                if self.path == "/revoke":
                    fixture.revocations.append(form)
                    return self.send(b"")
                assert self.path == "/api/accounts/oauth/token"
                fixture.forms.append(form)
                assert form["resource"] == oidc.API and "client_secret" not in form
                if fixture.fault == "unsupported_country_region_territory":
                    return self.send(dict(error=dict(code=fixture.fault)), 403)
                if form["grant_type"] == "authorization_code":
                    assert fixture.redirect == form["redirect_uri"]
                    assert fixture.challenge == b64(hashlib.sha256(form["code_verifier"].encode()).digest())
                else:
                    assert "scope" not in form and form["grant_type"] == "refresh_token"
                    if fixture.fault:
                        return self.send(dict(error=fixture.fault), 400)
                fixture.sent += 1
                self.send(dict(id_token=fixture.identity.sign(nonce=fixture.nonce, aud=form["client_id"], sub=fixture.sub),
                               access_token="PRIVATE_ACCESS" + str(fixture.sent), scope=fixture.scopes,
                               refresh_token="PRIVATE_REFRESH" + str(fixture.sent), token_type="Bearer", expires_in=3600))

            def log_message(self, *args):
                pass

        server = ThreadingHTTPServer(("127.0.0.1", 0), MockOpenAI)
        Thread(target=server.serve_forever, args=(.01,), daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        self.urls = []

        def local(req, timeout):
            url = urlsplit(req.full_url)
            self.assertIn(url.hostname, ("auth.openai.com", "api.openai.com"))
            self.assertEqual(url.scheme, "https")
            self.urls.append(req.full_url)
            fake = urllib.request.Request(f"http://127.0.0.1:{server.server_port}" + url.path, req.data, req.headers)
            return opener.open(fake, timeout=timeout)

        self.request = self.enterContext(patch("urllib.request.build_opener")).return_value.open
        self.request.side_effect = local

    def start(self):
        self.service = Service(self.root, self.directory)
        self.addAsyncCleanup(self.service.close)
        self.agent = self.service.agent
        self.accounts = self.agent.accounts

    async def rpc(self, op, **data):
        reply = await self.service.request(dict(op=op, **data))
        self.assertNotIn("error", reply, reply.get("error"))
        return reply["state"]

    async def begin(self, account=None):
        auth = (await self.rpc("chatgpt_login", account=account))["chatgpt"]
        link = auth["link"]
        self.assertRegex(link, r"^http://127\.0\.0\.1:\d+/start/")
        self.assertIn("400 Bad", await browse(link, "example.net"))
        response = await browse(link)
        location = response.split("Location: ")[1].split("\r\n")[0]
        self.assertTrue(location.startswith(oidc.ISSUER + "/api/accounts/authorize?"))
        q = {k: v[0] for k, v in parse_qs(urlsplit(location).query).items()}
        self.assertEqual(q["resource"], oidc.API)
        self.assertEqual(q["code_challenge_method"], "S256")
        self.assertIn(oidc.PLAN, q["scope"])
        self.assertTrue(q["ext_agent_host_id"].startswith("urn:uuid:"))
        self.nonce, self.redirect, self.challenge = q["nonce"], q["redirect_uri"], q["code_challenge"]
        self.assertIn("400 Bad", await browse(self.redirect + "?state=invalid&code=BAD"))
        self.assertIn("400 Bad", await browse(self.redirect + "?state=" + q["state"] + "&state=fake&code=BAD"))
        return q

    async def finish(self, q, **params):
        result = await browse(self.redirect + "?" + urlencode(dict(state=q["state"], **params)))
        self.assertIn("200 OK", result)
        self.assertNotIn("SECRET", result)
        headers, body = result.split("\r\n\r\n", 1)
        self.assertIn("Content-Type: text/html; charset=utf-8", headers)
        self.assertIn(f"Content-Length: {len(body.encode())}\r\n", headers)
        self.assertIn("Cache-Control: no-store", headers)
        self.assertIn("default-src 'none'", headers)
        self.assertIn('<html lang="en">', body)
        self.assertIn("2P received the sign-in callback", body)
        self.assertIn("background:#101a24;color:#eef4fb", body)
        self.assertNotIn(q["state"], result)
        self.assertNotIn("<script", body)
        await self.accounts.task
        with self.assertRaises(OSError):
            await browse(self.redirect)
        return (await self.rpc("state"))["chatgpt"]

    async def connect(self, client="issued"):
        q = await self.begin()
        self.assertEqual((q["client_id"], q["agent_name_hint"]), ("dynamic_agent_client", "2P"))
        auth = await self.finish(q, code="SECRET", client_id=client)
        self.assertTrue(auth["focus"], auth["notice"])
        return auth["focus"]

    async def enable(self, ident, mode="chat"):
        return await self.rpc("settings", provider="ChatGPT", account=ident, model="model-1", mode=mode, workspace="demo")

    async def test_chinese_callback_is_static_and_respects_interface_preference(self):
        await self.rpc("ui_language", language="zh")
        q = await self.begin()
        invalid = await browse(self.redirect + "?state=invalid&code=BAD")
        self.assertIn("这次登录请求无效或已过期", invalid)
        self.assertNotIn("code=BAD", invalid)
        result = await browse(self.redirect + "?" + urlencode(dict(state=q["state"], error="access_denied")))
        self.assertIn('<html lang="zh-CN">', result)
        self.assertIn("2P 已收到登录回调", result)
        self.assertNotIn(q["state"], result)
        self.assertNotIn("access_denied", result)
        await self.accounts.task

    async def test_region_denial_closes_login_and_does_not_exchange_code(self):
        auth = await self.finish(await self.begin(), error="unsupported_country_region_territory")
        self.assertEqual(auth["notice"], oidc.REGION_ERROR)
        self.assertFalse(auth["accounts"])
        self.assertFalse(auth["link"])
        self.assertFalse(self.forms)

    async def test_untrusted_exception_with_login_prefix_is_hidden(self):
        with patch("twop.chatgpt.grant", side_effect=ValueError("ChatGPT PRIVATE")):
            auth = await self.finish(await self.begin(), code="SECRET", client_id="issued")
        self.assertEqual(auth["notice"], "Invalid sign-in response. Authorize again.")
        self.assertNotIn("PRIVATE", str(auth))

    async def test_token_tls_failure_names_step_without_leaking_exception(self):
        self.request.side_effect = urllib.error.URLError(ssl.SSLCertVerificationError("PRIVATE"))
        auth = await self.finish(await self.begin(), code="SECRET", client_id="issued")
        self.assertIn("code exchange", auth["notice"])
        self.assertIn("TLS verification failed", auth["notice"])
        self.assertNotIn("PRIVATE", str(auth))
        self.assertFalse(auth["accounts"])
        self.assertEqual(self.request.call_count, 1)

    async def test_invalid_callback_has_visible_private_error_page(self):
        await self.begin()
        result = await browse(self.redirect + "?state=bad&code=SECRET")
        self.assertIn("400 Bad Request", result)
        self.assertIn("invalid or expired", result)
        self.assertNotIn("SECRET", result)
        self.assertEqual(self.accounts.action, "login")

    async def test_region_error_from_token_endpoint_is_actionable(self):
        self.fault = "unsupported_country_region_territory"
        auth = await self.finish(await self.begin(), code="demo", client_id="issued")
        self.assertEqual(auth["notice"], oidc.REGION_ERROR)
        self.assertFalse(auth["accounts"])

    def test_id_token_validation(self):
        keys = [self.identity.key]
        token = self.identity.sign()
        self.assertEqual(oidc.verify(token, keys, "issued", "nonce")["sub"], "subject")
        for kwargs in (dict(iss="wrong"), dict(aud="other"), dict(exp=10), dict(nonce="wrong"), dict(sub="")):
            with self.assertRaises(ValueError):
                oidc.verify(self.identity.sign(**kwargs), keys, "issued", "nonce")
        with self.assertRaises(ValueError):
            oidc.verify(token[:-6] + "ABCDEF", keys, "issued", "nonce")
        with self.assertRaises(ValueError):
            oidc.verify(token, keys * 2, "issued", "nonce")

    async def test_cancel_denial_and_unapproved_grant(self):
        q = await self.begin()
        await self.rpc("chatgpt_cancel")
        with self.assertRaises(OSError):
            await browse(q["redirect_uri"])
        q2 = await self.begin()
        self.assertNotEqual(q["nonce"], q2["nonce"])
        self.assertEqual(q["ext_agent_host_id"], q2["ext_agent_host_id"])
        denied = await self.finish(q2, error="access_denied")
        self.assertIn("not authorized", denied["notice"])
        self.assertFalse(self.forms)
        self.scopes = "openid profile email"
        ident = await self.connect()
        self.assertNotIn(oidc.API + "/models", self.urls)
        self.assertIn("error", await self.service.request(dict(op="settings", provider="ChatGPT", account=ident, model="x")))
        repeat = await self.begin(ident)
        self.assertEqual(repeat["prompt"], "consent")
        self.assertEqual(repeat["client_id"], "issued")
        self.assertNotIn("agent_name_hint", repeat)
        result = await self.finish(repeat, code="SECRET", client_id="unexpected")
        self.assertIn("mismatch", result["notice"])
        self.assertEqual(len(self.forms), 1)

    async def test_isolation_refresh_and_sign_out(self):
        await self.rpc("settings", key="KEY_NOT_USED")
        ident = await self.connect()
        state = await self.enable(ident)
        self.assertTrue(state["chatgpt"]["welcome"])
        self.assertEqual([m["id"] for m in state["chatgpt"]["accounts"][0]["models"]], ["model-1", "model-2"])
        await self.rpc("chatgpt_welcome")
        self.assertEqual(self.accounts.file.stat().st_mode & 0o777, 0o600)
        await self.service.close()
        host = self.accounts.data["host"]
        self.start()
        self.assertEqual(self.accounts.data["host"], host)
        self.accounts.records[ident]["expires"] = 0
        self.assertEqual(await asyncio.gather(self.accounts.token(ident), self.accounts.token(ident)),
                         ["PRIVATE_ACCESS2"] * 2)
        self.assertEqual(self.forms[-1]["refresh_token"], "PRIVATE_REFRESH1")
        await self.rpc("send", text="private chat", game=dict(id=42, name="Toy game"))
        await self.agent.task
        self.assertIn("Toy game", self.requests[0]["instructions"])
        self.assertEqual([t["name"] for t in self.requests[0]["tools"]], ["read_game_screen"])
        self.assertFalse(self.agent.error, self.agent.error)
        self.assertEqual(self.agent.snapshot()["messages"][-1]["text"], "完成")
        self.assertNotIn("PRIVATE_", json.dumps(self.agent.snapshot()) + self.agent.file.read_text() +
                         self.agent.journal.path.read_text())
        other = await self.connect("second")
        second = await self.enable(other)
        self.assertFalse(second["chatgpt"]["welcome"])
        self.assertEqual(second["messages"], [])
        again = await self.enable(ident)
        self.assertEqual(again["messages"][0]["text"], "private chat")
        await self.rpc("chatgpt_logout", account=ident)
        await self.accounts.task
        self.assertEqual(self.revocations[0]["token"], "PRIVATE_REFRESH2")
        self.assertNotIn("PRIVATE_REFRESH2", self.accounts.file.read_text())
        self.assertFalse((await self.rpc("state"))["messages"])
        q = await self.begin(ident)
        self.assertNotIn("id_token_hint", q)
        self.assertEqual(q["client_id"], "issued")
        self.sub = "changed"
        result = await self.finish(q, code="NEW")
        self.assertIn("does not match", result["notice"])
        self.assertFalse(result["accounts"][0]["signed"])

    async def test_game_screen_uses_only_the_current_question_and_one_frame(self):
        await self.enable(await self.connect())
        self.fault = "game-screen"
        shot = "data:image/png;base64,FIXTURE_FRAME"
        with patch("twop.media.capture", return_value=shot) as capture:
            await self.rpc("send", text="哪个流派更适合我？", game=dict(id=42, name="Toy game"))
            await self.agent.task
            capture.assert_awaited_once_with("42")
        self.assertEqual(self.agent.phase, "done", self.agent.error)
        first, follow = self.requests
        tool, = first["tools"]
        self.assertEqual((tool["type"], tool["name"]), ("function", "read_game_screen"))
        self.assertEqual(tool["parameters"]["properties"], {})
        self.assertNotIn("FIXTURE_FRAME", str(first))
        self.assertEqual(follow["input"][0]["content"][1], dict(type="input_image", image_url=shot))
        self.assertEqual(follow["input"][-1]["type"], "function_call_output")
        self.assertEqual(follow["input"][-1]["call_id"], "screen_1")
        self.assertNotIn("tools", follow)
        self.assertNotIn("FIXTURE_FRAME", self.agent.journal.path.read_text() + str(self.agent.snapshot()))
        await self.rpc("send", text="谢谢")
        await self.agent.task
        self.assertNotIn("FIXTURE_FRAME", str(self.requests[-1]))
        self.assertNotIn("tools", self.requests[-1])

    async def test_chatgpt_assesses_context_before_requesting_a_frame_after_switch(self):
        await self.enable(await self.connect())
        self.fault = "game-screen"
        shots = ["data:image/png;base64,FIRST", "data:image/png;base64,SECOND"]
        with patch("twop.media.capture", side_effect=shots):
            await self.rpc("send", text="这关怎么过？", game=dict(id=42, name="First game"))
            await self.agent.task
            await self.rpc("send", text="那现在呢？", game=dict(id=43, name="Second game"))
            await self.agent.task
        first, first_answer, second, second_answer = self.requests
        for decision in first, second:
            self.assertNotIn("base64", str(decision))
            self.assertIn("read_game_screen", decision["instructions"])
            self.assertEqual(decision["tools"][0]["name"], "read_game_screen")
        self.assertEqual(first_answer["input"][-3]["content"][1]["image_url"], shots[0])
        self.assertEqual(second_answer["input"][-3]["content"][1]["image_url"], shots[1])
        self.assertNotIn(shots[0], str(second))
        self.assertNotIn(shots[0], str(second_answer))
        self.assertIn("expired", str(second["input"]))
        self.assertIn("switched games", second["instructions"])
        self.assertIn("Second game", second["instructions"])
        self.assertNotIn("tools", second_answer)
        self.assertNotIn("base64", self.agent.journal.path.read_text())

    async def test_tool_approval_manual_image_and_game(self):
        await self.enable(await self.connect(), "dev")
        shot = "data:image/png;base64,TESTSHOT"
        game = dict(id=1, name="ExistingGame")
        with patch.object(self.service.gallery, "select", return_value=[dict(id="a", game="1", src=shot)]):
            image = (await self.service.request(dict(op="attach_screenshots", ids=["a"])))["attachment"]["id"]
        await self.rpc("send", text="write file", attachment=image, game=game)
        for _ in range(250):
            if self.agent.pending or not self.agent.busy:
                break
            await asyncio.sleep(.01)
        self.assertTrue(self.agent.pending, self.agent.error)
        target = self.root / "demo/demo.txt"
        self.assertFalse(target.exists())
        await self.rpc("decide", id=self.agent.pending["id"], allow=True)
        await self.agent.task
        self.assertFalse(self.agent.error, self.agent.error)
        self.assertEqual(target.read_text(), "2P")
        first, follow = self.requests
        self.assertEqual(self.urls.count(oidc.API + "/responses"), 2)
        self.assertTrue(first["stream"])
        self.assertFalse(first["store"])
        self.assertIn("ExistingGame", first["instructions"])
        self.assertEqual(first["tools"][0]["type"], "namespace")
        self.assertEqual(first["input"][0]["content"][1]["image_url"], shot)
        self.assertEqual([x["type"] for x in follow["input"][1:]], ["reasoning", "function_call", "function_call_output"])
        self.assertEqual(follow["input"][-1]["call_id"], "call_1")
        self.assertNotIn("TESTSHOT", self.agent.journal.path.read_text())
        await self.rpc("send", text="again")
        await self.agent.task
        self.assertNotIn("TESTSHOT", str(self.requests[-1]))

    async def test_no_fallback_or_retry_on_quota_or_expired_grant(self):
        await self.rpc("settings", key="KEY_NOT_USED")
        ident = await self.connect()
        await self.enable(ident)
        self.fault = "quota"
        await self.rpc("send", text="hi")
        await self.agent.task
        self.assertIn("429", self.agent.error)
        self.assertNotIn("PRIVATE_SERVER_DETAIL", self.agent.error)
        self.assertEqual(len(self.requests), 1)
        self.fault = "invalid_grant"
        self.accounts.records[ident]["expires"] = 0
        await self.rpc("send", text="hi")
        await self.agent.task
        self.assertIn("Sign in again", self.agent.error)
        self.assertNotIn("PRIVATE_REFRESH", self.accounts.file.read_text())
        self.assertIn("error", await self.service.request(dict(op="send", text="hi")))
        self.assertEqual(len(self.requests), 1)

    async def test_stopping_during_refresh_keeps_rotated_session(self):
        ident = await self.connect()
        await self.enable(ident)
        self.accounts.records[ident]["expires"] = 0
        started, release = Event(), Event()
        grant = chatgpt.grant

        def slow_refresh(*args):
            started.set()
            release.wait(3)
            return grant(*args)

        with patch("twop.chatgpt.grant", slow_refresh):
            await self.rpc("send", text="interrupt")
            self.assertTrue(await asyncio.to_thread(started.wait, 2))
            self.agent.task.cancel()
            release.set()
            await asyncio.gather(self.agent.task, return_exceptions=True)
        self.assertIn("PRIVATE_REFRESH2", self.accounts.file.read_text())
        self.assertEqual(self.requests, [])

    async def test_refresh_network_failure_and_offline_logout(self):
        ident = await self.connect()
        self.accounts.records[ident]["expires"] = 0
        self.fault = "temporarily_unavailable"
        with self.assertRaises(chatgpt.Failure):
            await self.accounts.token(ident)
        self.assertIn("PRIVATE_REFRESH1", self.accounts.file.read_text())
        with patch("twop.chatgpt.revoke", return_value=False):
            await self.rpc("chatgpt_logout", account=ident)
            await self.accounts.task
        self.assertNotIn("PRIVATE_REFRESH1", self.accounts.file.read_text())
        self.assertIn("unconfirmed", self.accounts.notice)

    async def test_reauthorization_cannot_inherit_missing_scopes(self):
        ident = await self.connect()
        q = await self.begin(ident)
        self.assertIn("id_token_hint", q)
        self.assertNotIn(q["id_token_hint"], str(await self.rpc("state")))
        self.scopes = "openid email"
        auth = await self.finish(q, code="new")
        self.assertFalse(auth["accounts"][0]["allowed"])
        self.assertEqual(self.urls.count(oidc.API + "/models"), 1)

    async def test_unload_closes_listener(self):
        await self.begin()
        await self.service.close()
        with self.assertRaises(OSError):
            await browse(self.redirect)
        self.assertFalse(self.accounts.action)

    def test_stream_requires_completed_envelope(self):
        parts = []
        event = dict(type="response.output_text.delta", delta="hello")
        call = dict(type="function_call", call_id="1", name="write", arguments="{}")
        with self.assertRaises(ValueError):
            responses.parse(sse(event, dict(type="response.output_item.done", item=call)).splitlines() +
                            [b"data: [DONE]"], parts.append, Event())
        self.assertEqual(parts, ["hello"])
        for bad in (completed(call, call), completed(dict(call, arguments="[]")),
                    dict(type="response.incomplete"), dict(type="response.failed")):
            with self.assertRaises(ValueError):
                responses.parse(sse(bad).splitlines(), parts.append, Event())
