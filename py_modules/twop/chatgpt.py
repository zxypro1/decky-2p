"""Local ChatGPT registrations, isolated from API keys and from the model's tools."""
import asyncio
import json
import ssl
import time
import urllib.error
import urllib.request
from urllib.parse import urlencode
from uuid import uuid4

from . import oidc
from .journal import save
from .providers import http_opener

INVALID = {"invalid_grant", "invalid_refresh_token", "token_expired", "refresh_token_expired",
           "refresh_token_invalidated", "refresh_token_reused"}


class Failure(ValueError):
    def __init__(self, message, code=""):
        super().__init__(message)
        self.code = code


def fetch(url, form=None, bearer=None):
    step = {oidc.TOKEN: "token refresh" if form and form.get("grant_type") == "refresh_token" else "code exchange",
            oidc.ISSUER + "/.well-known/jwks.json": "signing key fetch",
            oidc.API + "/models": "model list fetch"}.get(url, "account request")
    headers = {"Accept": "application/json"}
    if bearer:
        headers["Authorization"] = "Bearer " + bearer
    req = urllib.request.Request(url, urlencode(form).encode() if form else None, headers)
    try:
        with http_opener().open(req, timeout=12) as reply:
            raw = reply.read(2_000_000)
            if not raw and reply.status == 200 and form and "token_type_hint" in form:
                return {}
            result = json.loads(raw)
            if not isinstance(result, dict):
                raise ValueError
            return result
    except urllib.error.HTTPError as exc:
        code = ""
        with exc:
            try:
                code = json.loads(exc.read(16384)).get("error", "")
                if isinstance(code, dict):
                    code = code.get("code")
            except (OSError, ValueError, AttributeError):
                pass
        if exc.code == 403 and code == "unsupported_country_region_territory":
            raise Failure(oidc.REGION_ERROR, code) from None
        raise Failure(f"ChatGPT {step} failed · HTTP {exc.code}", str(code)) from None
    except OSError as exc:
        cause = getattr(exc, "reason", exc)
        if isinstance(cause, ssl.SSLCertVerificationError):
            raise Failure(f"ChatGPT {step} failed · TLS verification failed. Check system time and certificates.") from None
        if isinstance(cause, TimeoutError):
            raise Failure(f"ChatGPT {step} timed out. Check your network.") from None
        raise Failure(f"ChatGPT {step} failed · Could not connect. Check your network.") from None
    except ValueError:
        raise Failure(f"ChatGPT {step} failed · Invalid response format.") from None


def grant(form, old, nonce=None):
    data = fetch(oidc.TOKEN, form)
    # A new authorization must explicitly grant plan use, even on a previously linked account.
    default = "" if nonce is not None else " ".join(old["scopes"])
    scopes = data.get("scope", default).split()
    client = form["client_id"]
    record = dict(old, client_id=client, scopes=scopes)
    if nonce is not None or data.get("id_token"):
        keys = fetch(oidc.ISSUER + "/.well-known/jwks.json")["keys"]
        claims = oidc.verify(data["id_token"], keys, client, nonce)
        if old and old["sub"] != claims["sub"]:
            raise Failure("Signed-in account does not match the current one. Choose Add account.")
        record.update(sub=claims["sub"], email=claims.get("email") or old.get("email", ""),
                      id_token=data["id_token"])
    if "openid" in scopes and not {oidc.PLAN, "resource.invoke"} <= set(scopes):
        record.pop("access_token", None)
        record.pop("expires", None)
        record["refresh_token"] = data.get("refresh_token")
        return record
    if (data.get("token_type", "").lower() != "bearer" or not data.get("access_token")
            or not 0 < data["expires_in"] <= 86400 or "openid" not in scopes):
        raise Failure("Incomplete ChatGPT credentials. Sign in again.")
    record.update(access_token=data["access_token"], refresh_token=data.get("refresh_token"),
                  expires=time.time() + data["expires_in"])
    if permitted(record) and not record["refresh_token"]:
        raise Failure("ChatGPT did not return a refresh token. Authorize again.")
    return record


def permitted(record):
    return bool(record.get("access_token") and {oidc.PLAN, "resource.invoke"} <= set(record["scopes"]))


def revoked(record):
    for k in ("id_token", "access_token", "refresh_token", "scopes", "expires", "models"):
        record.pop(k, None)


def revoke(record):
    if not record.get("refresh_token"):
        return False
    for delay in (0, 1):
        time.sleep(delay)
        try:
            doc = fetch(oidc.ISSUER + "/.well-known/openid-configuration")
            endpoint = doc.get("revocation_endpoint", "")
            if doc.get("issuer") != oidc.ISSUER or not endpoint.startswith(oidc.ISSUER + "/"):
                return False
            fetch(endpoint, dict(token=record["refresh_token"], token_type_hint="refresh_token",
                                 client_id=record["client_id"]))
            return True
        except Failure:
            pass
    return False


class Accounts:
    def __init__(self, directory):
        self.file = directory / "chatgpt.json"
        self.data = json.loads(self.file.read_text()) if self.file.exists() else dict(host=uuid4().urn, records={})
        self.records = self.data["records"]
        self.lock = asyncio.Lock()
        self.task = self.login = self.focus = None
        self.action = self.notice = self.link = ""

    def snapshot(self, active):
        accounts = []
        for i, (ident, r) in enumerate(self.records.items(), 1):
            email = r["email"]
            label = f"Account {i}" + (" · " + email[:2] + "…@" + email.split("@")[-1] if "@" in email else "")
            accounts.append(dict(id=ident, label=label, signed=bool(r.get("id_token")),
                                 allowed=permitted(r), models=r.get("models", [])))
        return dict(accounts=accounts, active=active, action=self.action, link=self.link,
                    focus=self.focus, notice=self.notice, welcome=self.data.get("welcome") is True)

    def check(self, ident, model=None):
        record = self.records.get(ident, {})
        if not permitted(record):
            raise oidc.LoginError("Sign in to ChatGPT in Settings and allow access to your ChatGPT plan")
        if model is not None and model not in [m["id"] for m in record.get("models", [])]:
            raise ValueError("Choose an available model for this ChatGPT account")
        return record

    async def renew(self, ident, r):
        form = dict(grant_type="refresh_token", client_id=r["client_id"],
                    refresh_token=r["refresh_token"], resource=oidc.API)
        try:
            self.records[ident] = await asyncio.to_thread(grant, form, r)
        except Failure as exc:
            if exc.code not in INVALID:
                raise
            revoked(r)
            save(self.file, self.data)
            raise Failure("ChatGPT session expired. Sign in again in Settings.") from None
        save(self.file, self.data)

    async def token(self, ident):
        async with self.lock:
            r = self.check(ident)
            if time.time() + 90 >= r["expires"]:
                # Once a rotating refresh is sent, persist its replacement even if the turn stops.
                task = asyncio.create_task(self.renew(ident, r))
                try:
                    await asyncio.shield(task)
                except asyncio.CancelledError:
                    await asyncio.gather(task, return_exceptions=True)
                    raise
            return self.check(ident)["access_token"]

    async def command(self, op, ident, language="en"):
        if op == "cancel" and self.action == "login" and self.link:
            self.login.close()
            await asyncio.gather(self.task, return_exceptions=True)
            self.notice = "Sign-in canceled"
            return
        if self.action:
            raise ValueError("Finish the current account action first")
        if op == "dismiss":
            self.focus, self.notice = None, ""
            return
        if op == "welcome":
            self.data["welcome"] = False
            save(self.file, self.data)
            return
        if op not in ("login", "models", "logout") or (ident not in self.records and (op != "login" or ident)):
            raise ValueError("Invalid account action")
        if op == "login":
            save(self.file, self.data)
            login = oidc.Login(language)
            self.link = await login.start(self.data["host"], self.records.get(ident, {}))
            self.login = login
        self.action, self.notice, self.focus = op, "", ident or ""
        self.task = asyncio.create_task(self.run(op, ident))

    async def run(self, op, ident):
        try:
            r = self.records.get(ident, {})
            if op == "logout":
                try:
                    ok = await asyncio.to_thread(revoke, r)
                finally:
                    revoked(r)
                    save(self.file, self.data)
                self.notice = "Signed out of ChatGPT" if ok else "Local credentials cleared. Remote revocation is unconfirmed. Disconnect in ChatGPT settings."
                return
            if op == "login":
                form = await self.login.wait(r)
                self.link = ""
                self.action = "verify"
                if not ident and any(row["client_id"] == form["client_id"] for row in self.records.values()):
                    raise Failure("This account is already added. Select it from the list.")
                r = await asyncio.to_thread(grant, form, r, self.login.nonce)
                ident = self.focus = ident or uuid4().hex
                r.pop("models", None)
                self.records[ident] = r
                if permitted(r):
                    self.data.setdefault("welcome", True)
                save(self.file, self.data)
                if not permitted(r):
                    self.notice = "Signed in. 2P cannot use your ChatGPT plan yet. Authorize again or choose OpenAI API key."
                    return
            self.action = "models"
            token = await self.token(ident)
            catalog = await asyncio.to_thread(fetch, oidc.API + "/models", bearer=token)
            models = [dict(id=m["slug"], name=m.get("display_name") or m["slug"]) for m in catalog["models"]
                      if m.get("visibility") == "list" and m.get("slug")]
            if not models:
                raise Failure("No models are available for this account. Check your workspace and ChatGPT plan permissions.")
            self.records[ident]["models"] = models
            save(self.file, self.data)
            self.notice = "Choose a model, then select Save to enable" if op == "login" else "Model list updated"
        except asyncio.TimeoutError:
            self.notice = "Sign-in timed out. Start sign-in again."
        except (Failure, oidc.LoginError) as exc:
            self.notice = str(exc)
        except ValueError:
            self.notice = "Invalid sign-in response. Authorize again."
        except Exception:
            self.notice = "Account action failed. Check your network and local settings directory."
        finally:
            self.login = None
            self.action = self.link = ""

    async def close(self):
        if self.login:
            self.login.close()
        if self.task:
            await asyncio.gather(self.task, return_exceptions=True)
