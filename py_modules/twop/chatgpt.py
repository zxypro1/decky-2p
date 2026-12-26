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
    step = {oidc.TOKEN: "续期" if form and form.get("grant_type") == "refresh_token" else "兑换授权码",
            oidc.ISSUER + "/.well-known/jwks.json": "获取签名公钥",
            oidc.API + "/models": "获取模型列表"}.get(url, "账号请求")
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
        raise Failure(f"ChatGPT {step}失败 · HTTP {exc.code}", str(code)) from None
    except OSError as exc:
        cause = getattr(exc, "reason", exc)
        if isinstance(cause, ssl.SSLCertVerificationError):
            raise Failure(f"ChatGPT {step}失败 · TLS 证书验证失败，请检查系统时间和证书") from None
        if isinstance(cause, TimeoutError):
            raise Failure(f"ChatGPT {step}超时，请检查网络") from None
        raise Failure(f"ChatGPT {step}失败 · 无法连接服务，请检查网络") from None
    except ValueError:
        raise Failure(f"ChatGPT {step}失败 · 服务响应格式无效") from None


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
            raise Failure("登录账号和原账号不一致，请选择添加账号")
        record.update(sub=claims["sub"], email=claims.get("email") or old.get("email", ""),
                      id_token=data["id_token"])
    if "openid" in scopes and not {oidc.PLAN, "resource.invoke"} <= set(scopes):
        record.pop("access_token", None)
        record.pop("expires", None)
        record["refresh_token"] = data.get("refresh_token")
        return record
    if (data.get("token_type", "").lower() != "bearer" or not data.get("access_token")
            or not 0 < data["expires_in"] <= 86400 or "openid" not in scopes):
        raise Failure("ChatGPT 登录凭据不完整，请重新登录")
    record.update(access_token=data["access_token"], refresh_token=data.get("refresh_token"),
                  expires=time.time() + data["expires_in"])
    if permitted(record) and not record["refresh_token"]:
        raise Failure("ChatGPT 未返回续期凭据，请重新授权")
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
            label = f"账号 {i}" + (" · " + email[:2] + "…@" + email.split("@")[-1] if "@" in email else "")
            accounts.append(dict(id=ident, label=label, signed=bool(r.get("id_token")),
                                 allowed=permitted(r), models=r.get("models", [])))
        return dict(accounts=accounts, active=active, action=self.action, link=self.link,
                    focus=self.focus, notice=self.notice, welcome=self.data.get("welcome") is True)

    def check(self, ident, model=None):
        record = self.records.get(ident, {})
        if not permitted(record):
            raise ValueError("请在设置中登录 ChatGPT 并授权使用订阅")
        if model is not None and model not in [m["id"] for m in record.get("models", [])]:
            raise ValueError("请从此 ChatGPT 账号的可用模型中选择")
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
            raise Failure("ChatGPT 会话已失效，请在设置中重新登录") from None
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

    async def command(self, op, ident):
        if op == "cancel" and self.action == "login" and self.link:
            self.login.close()
            await asyncio.gather(self.task, return_exceptions=True)
            self.notice = "已取消登录"
            return
        if self.action:
            raise ValueError("请先完成当前账号操作")
        if op == "dismiss":
            self.focus, self.notice = None, ""
            return
        if op == "welcome":
            self.data["welcome"] = False
            save(self.file, self.data)
            return
        if op not in ("login", "models", "logout") or (ident not in self.records and (op != "login" or ident)):
            raise ValueError("账号操作无效")
        if op == "login":
            save(self.file, self.data)
            login = oidc.Login()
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
                self.notice = "已退出 ChatGPT" if ok else "已清除本机凭据。未确认远端撤销，请在 ChatGPT 设置中断开连接。"
                return
            if op == "login":
                form = await self.login.wait(r)
                self.link = ""
                self.action = "verify"
                if not ident and any(row["client_id"] == form["client_id"] for row in self.records.values()):
                    raise Failure("此账号已注册，请从列表中选择它")
                r = await asyncio.to_thread(grant, form, r, self.login.nonce)
                ident = self.focus = ident or uuid4().hex
                r.pop("models", None)
                self.records[ident] = r
                if permitted(r):
                    self.data.setdefault("welcome", True)
                save(self.file, self.data)
                if not permitted(r):
                    self.notice = "已登录，尚未允许 2P 使用订阅。可重新授权或选择 OpenAI API Key。"
                    return
            self.action = "models"
            token = await self.token(ident)
            catalog = await asyncio.to_thread(fetch, oidc.API + "/models", bearer=token)
            models = [dict(id=m["slug"], name=m.get("display_name") or m["slug"]) for m in catalog["models"]
                      if m.get("visibility") == "list" and m.get("slug")]
            if not models:
                raise Failure("此账号暂时没有可用模型，请检查工作区和订阅权限")
            self.records[ident]["models"] = models
            save(self.file, self.data)
            self.notice = "选择模型后点「保存」启用" if op == "login" else "模型列表已更新"
        except asyncio.TimeoutError:
            self.notice = "登录已超时，请再次发起登录"
        except Failure as exc:
            self.notice = str(exc)
        except ValueError as exc:
            self.notice = str(exc) if str(exc).startswith(("验证 ChatGPT", "无法验证", "ChatGPT", "请在设置")) else "登录响应无效，请重新授权"
        except Exception:
            self.notice = "无法完成账号操作，请检查网络和本机设置目录"
        finally:
            self.login = None
            self.action = self.link = ""

    async def close(self):
        if self.login:
            self.login.close()
        if self.task:
            await asyncio.gather(self.task, return_exceptions=True)
