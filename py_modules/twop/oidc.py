"""OpenAI public-client OAuth. The browser only receives a temporary loopback link."""
import asyncio
import base64
import hashlib
import json
import secrets
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit

ISSUER = "https://auth.openai.com"
API = "https://api.openai.com/v1"
TOKEN = ISSUER + "/api/accounts/oauth/token"
PLAN = "chatgpt.tokens.use.direct"
DYNAMIC = "dynamic_agent_client"
CALLBACK = "/auth/callback"
REGION_ERROR = "ChatGPT is not available in this region. Check OpenAI supported countries and regions."


class LoginError(ValueError):
    """A local sign-in error safe to show in the plugin."""


def callback_page(accepted, language="en"):
    # Static content only. Never echo the request URL, code or issuer's error text.
    if language == "zh":
        lang, page = "zh-CN", "ChatGPT 登录"
        title = "2P 已收到登录回调" if accepted else "这次登录请求无效或已过期"
        detail = "请关闭此页，回到「… → Decky → 2P」查看授权结果。" if accepted else "请回到 2P 重新发起登录。"
    else:
        lang, page = "en", "ChatGPT sign-in"
        title = "2P received the sign-in callback" if accepted else "This sign-in request is invalid or expired"
        detail = "Close this page and return to … → Decky → 2P to check the authorization result." if accepted else "Return to 2P and start sign-in again."
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>2P · {page}</title>
<style>
body{{margin:0;background:#101a24;color:#eef4fb;font:20px/1.6 sans-serif}}
main{{max-width:33em;margin:12vh auto;padding:0 6vw}}
h1{{font-size:1.5em;margin:.4em 0}}b{{color:#ff935f}}p{{margin:.5em 0;color:#c9d9e8}}
</style></head><body><main><b>2P · PLAYER TWO</b>
<h1>{title}</h1><p>{detail}</p></main></body></html>""".encode("utf-8")


def decode(value):
    return base64.b64decode(value + "=" * (-len(value) % 4), altchars=b"-_", validate=True)


def public_der(key):
    # Convert the two positive JWK integers to an RSA public key for system OpenSSL.
    def der(tag, data):
        n = len(data)
        length = n.to_bytes((n.bit_length() + 7) // 8, "big")
        return bytes([tag]) + (length if n < 128 else bytes([128 + len(length)]) + length) + data

    def integer(field):
        data = decode(key[field])
        return der(2, (b"\0" if data[0] >= 128 else b"") + data)

    return der(48, integer("n") + integer("e"))


def verify(token, keys, client, nonce=None):
    """Only accept signed OpenAI ID tokens for this exact registration and login."""
    try:
        head, payload, signature = token.split(".")
        header = json.loads(decode(head))
        if header["alg"] != "RS256" or not header["kid"] or header.get("crit"):
            raise ValueError
        key, = [k for k in keys if k.get("kid") == header["kid"]]
        if (key["kty"] != "RSA" or key.get("alg", "RS256") != "RS256"
                or key.get("use", "sig") != "sig" or len(decode(key["n"])) < 256):
            raise ValueError
        from .media import session_env  # Drop the Loader's bundled library search path.
        with tempfile.TemporaryDirectory(prefix="2p-verify-") as folder:
            pub, sig = Path(folder) / "pub.der", Path(folder) / "sig"
            pub.write_bytes(public_der(key))
            sig.write_bytes(decode(signature))
            subprocess.run(["/usr/bin/openssl", "dgst", "-sha256", "-keyform", "DER",
                            "-verify", str(pub), "-signature", str(sig)],
                           input=f"{head}.{payload}".encode("ascii"), capture_output=True, timeout=5,
                           env=session_env(), check=True)
        claims = json.loads(decode(payload))
        now = time.time()
        aud = claims["aud"]
        if (claims["iss"] != ISSUER or (aud != client and aud != [client])
                or claims.get("azp", client) != client or not isinstance(claims["sub"], str)
                or not claims["sub"].strip() or not 0 < claims["iat"] <= now + 60
                or not claims["exp"] > now or not claims.get("nbf", 0) <= now + 60
                or (nonce is not None and claims.get("nonce") != nonce)):
            raise ValueError
        return claims
    except FileNotFoundError:
        raise LoginError("OpenSSL is required to verify ChatGPT sign-in") from None
    except (IndexError, KeyError, TypeError, ValueError, AttributeError, subprocess.SubprocessError):
        raise LoginError("Could not verify ChatGPT identity. Check system time and sign in again.") from None


class Login:
    """Single-use, five-minute callback. No access or ID tokens cross the Decky RPC."""
    def __init__(self, language="en"):
        self.language = language

    async def start(self, host, record):
        self.result = asyncio.get_running_loop().create_future()
        self.state, self.nonce, self.verifier = (secrets.token_urlsafe(32) for _ in range(3))
        self.route = "/start/" + secrets.token_urlsafe(18)
        self.server = await asyncio.start_server(self.handle, "127.0.0.1", 0, limit=16384)
        self.host = "127.0.0.1:" + str(self.server.sockets[0].getsockname()[1])
        self.redirect = "http://" + self.host + CALLBACK
        challenge = base64.urlsafe_b64encode(hashlib.sha256(self.verifier.encode()).digest()).decode().rstrip("=")
        params = dict(client_id=record.get("client_id", DYNAMIC), ext_agent_host_id=host,
                      redirect_uri=self.redirect, response_type="code", resource=API, state=self.state,
                      scope="openid profile email offline_access resource.invoke " + PLAN,
                      nonce=self.nonce, code_challenge=challenge, code_challenge_method="S256")
        if not record:
            params["agent_name_hint"] = "2P"
        elif record.get("id_token"):
            params["id_token_hint"] = record["id_token"]
        if record and PLAN not in record.get("scopes", []) and record.get("id_token"):
            params["prompt"] = "consent"
        self.url = ISSUER + "/api/accounts/authorize?" + urlencode(params)
        return "http://" + self.host + self.route

    async def handle(self, reader, writer):
        try:
            raw = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 5)
            line, *headers = raw.decode("ascii").split("\r\n")
            method, path, _ = line.split()
            hosts = [x.partition(":")[2].strip() for x in headers if x.lower().startswith("host:")]
            status, body = "400 Bad Request", callback_page(False, self.language)
            if method == "GET" and hosts == [self.host] and not self.result.done():
                if path == self.route:
                    status, body = "302 Found\r\nLocation: " + self.url, b""
                elif path.startswith(CALLBACK + "?"):
                    args = parse_qs(urlsplit(path).query, keep_blank_values=True, max_num_fields=24)
                    if (args.get("state") == [self.state] and all(len(v) == 1 for v in args.values())
                            and args.get("iss", [ISSUER]) == [ISSUER]):
                        self.result.set_result({k: v[0] for k, v in args.items()})
                        status, body = "200 OK", callback_page(True, self.language)
            writer.write((f"HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\n"
                          f"Content-Length: {len(body)}\r\nX-Content-Type-Options: nosniff\r\n"
                          "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\n"
                          "Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; "
                          "base-uri 'none'; frame-ancestors 'none'; form-action 'none'\r\n"
                          "Connection: close\r\n\r\n").encode("ascii") + body)
            await writer.drain()
        except (ValueError, OSError, asyncio.IncompleteReadError, asyncio.LimitOverrunError, asyncio.TimeoutError):
            pass
        finally:
            writer.close()

    async def wait(self, record):
        try:
            params = await asyncio.wait_for(self.result, 300)
        finally:
            self.close()
        if params.get("error") == "unsupported_country_region_territory":
            raise LoginError(REGION_ERROR)
        if "error" in params:
            raise LoginError("ChatGPT sign-in was canceled or not authorized")
        client = params.get("client_id", record.get("client_id"))
        if (not client or client == DYNAMIC or client != record.get("client_id", client)
                or not params.get("code") or len(client) > 256):
            raise LoginError("ChatGPT registration mismatch. Sign in again.")
        return dict(grant_type="authorization_code", client_id=client, code=params["code"],
                    code_verifier=self.verifier, redirect_uri=self.redirect, resource=API)

    def close(self):
        self.server.close()
        self.result.cancel()
