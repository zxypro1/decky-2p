"""HTTP adapters. A turn is a text message with zero or more named calls."""
import asyncio
import json
from pathlib import Path
import ssl
import threading
import urllib.error
import urllib.request
from urllib.parse import urlsplit

from . import responses

MODELS = {"ChatGPT": "", "OpenAI": "gpt-5.4-mini", "Claude": "claude-sonnet-4-6", "Grok": "grok-4.3",
          "Gemini": "gemini-3.5-flash", "Compatible": "local"}
BASE = {"OpenAI": "https://api.openai.com/v1", "Claude": "https://api.anthropic.com/v1",
        "Grok": "https://api.x.ai/v1", "Gemini": "https://generativelanguage.googleapis.com/v1beta/openai"}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def http_opener(redirect=None):
    # Decky's bundled OpenSSL can start with an empty store on SteamOS. Load
    # system roots only in that case. Keep hostname checks and CERT_REQUIRED.
    context = ssl.create_default_context()
    bundle = Path("/etc/ssl/certs/ca-certificates.crt")
    if not context.cert_store_stats()["x509_ca"] and bundle.is_file():
        context.load_verify_locations(cafile=str(bundle))
    return urllib.request.build_opener(redirect or NoRedirect(),
                                       urllib.request.HTTPSHandler(context=context))


def endpoint(cfg):
    provider = cfg["provider"]
    if provider == "ChatGPT":
        return responses.API
    if provider != "Compatible":
        return BASE[provider]
    base = cfg["base"].rstrip("/")
    url = urlsplit(base)
    local = url.hostname in ("localhost", "127.0.0.1", "::1")
    if (not url.hostname or url.username is not None or url.query or url.fragment or "\\" in base
            or not (url.scheme == "https" or (local and url.scheme == "http"))):
        raise ValueError("Custom URL must use HTTPS or local HTTP with no user info or query parameters")
    return base


def headers(cfg):
    key = cfg.get("key", "")
    if not key and cfg["provider"] != "Compatible":
        raise ValueError("Enter an API key in Settings first")
    if cfg["provider"] == "Claude":
        return {"x-api-key": key, "anthropic-version": "2023-06-01"}
    return {"Authorization": "Bearer " + key} if key else {}


def request(cfg, system, messages, tools, image):
    if cfg["provider"] == "ChatGPT":
        return responses.request(cfg, system, messages, tools, image)
    images = [image] if isinstance(image, str) else image or []
    history = []
    last = max((i for i, m in enumerate(messages) if m["role"] == "user"), default=-1)
    claude = cfg["provider"] == "Claude"
    for i, m in enumerate(messages):
        role = m["role"]
        text = m["content"]
        calls = m.get("calls", [])
        if claude:
            parts = [{"type": "text", "text": text}] if text else []
            if i == last:
                for src in reversed(images):
                    mime, data = src.split(",", 1)
                    parts.insert(0, {"type": "image", "source": {"type": "base64", "data": data,
                                                                 "media_type": mime[5:].split(";")[0]}})
            if role == "tool":
                role = "user"
                parts = [{"type": "tool_result", "tool_use_id": m["call_id"], "content": text or "(empty)"}]
            for c in calls:
                parts.append({"type": "tool_use", "id": c["id"], "name": c["name"], "input": c["args"]})
            if history and history[-1]["role"] == role:
                history[-1]["content"].extend(parts)
            else:
                history.append({"role": role, "content": parts})
        else:
            out = {"role": role, "content": text}
            if i == last and images:
                out["content"] = [{"type": "text", "text": text}]
                out["content"].extend({"type": "image_url", "image_url": {"url": src}} for src in images)
            if role == "tool":
                out["tool_call_id"] = m["call_id"]
            if calls:
                out["tool_calls"] = [
                    {"id": c["id"], "type": "function",
                     "function": {"name": c["name"], "arguments": json.dumps(c["args"])},
                     **({"extra_content": c["extra_content"]} if "extra_content" in c else {})}
                    for c in calls]
            history.append(out)
    body = {"model": cfg["model"], "stream": True, "messages": history}
    if claude:
        body.update(system=system, max_tokens=4096)
        if tools:
            body["tools"] = [{"name": t["name"], "description": t["description"],
                              "input_schema": t["parameters"]} for t in tools]
    else:
        history.insert(0, {"role": "system", "content": system})
        if tools:
            body["tools"] = [{"type": "function", "function": tool} for tool in tools]
        if cfg.get("effort") in ("low", "medium", "high"):
            body["reasoning_effort"] = cfg["effort"]
    return endpoint(cfg) + ("/messages" if claude else "/chat/completions"), headers(cfg), body


def parse(lines, delta, stop):
    """Reject incomplete streams before dispatching any tool."""
    chunks, calls, finished, usage = [], {}, False, {}
    size = 0
    for line in lines:
        if stop.is_set():
            raise InterruptedError
        size += len(line)
        if size > 4_000_000:
            raise ValueError("Reply is too long")
        if not line.startswith(b"data:"):
            continue
        data = line[5:].strip()
        if data == b"[DONE]":
            finished = True
            break
        if not data:
            continue
        event = json.loads(data)
        if event.get("error") or event.get("type") == "error":
            raise ValueError("Model stopped replying. Check the model name and quota.")
        kind = event.get("type")
        usage.update(event.get("usage") or event.get("message", {}).get("usage") or {})
        piece = ""
        if kind == "content_block_start":
            b = event["content_block"]
            if b["type"] == "tool_use":
                calls[event["index"]] = {"name": b["name"], "id": b["id"], "json": ""}
            piece = b.get("text", "")
        elif kind == "content_block_delta":
            d = event["delta"]
            piece = d.get("text", "")
            if "partial_json" in d:
                calls[event["index"]]["json"] += d["partial_json"]
        elif kind == "message_delta" and event.get("delta", {}).get("stop_reason") == "max_tokens":
            raise ValueError("Reply was cut off. Shorten your request.")
        elif kind == "message_stop":
            finished = True
        elif event.get("choices"):
            choice = event["choices"][0]
            d = choice.get("delta") or {}
            piece = d.get("content") or ""
            for part in d.get("tool_calls") or ():
                c = calls.setdefault(part["index"], {"name": "", "id": "", "json": ""})
                c["id"] = part.get("id") or c["id"]
                fn = part.get("function", {})
                c["name"] += fn.get("name") or ""
                c["json"] += fn.get("arguments") or ""
                if part.get("extra_content"):
                    c["extra_content"] = part["extra_content"]
            if choice.get("finish_reason") in ("length", "content_filter"):
                raise ValueError("Reply was cut off. Skipped incomplete tool request.")
            if choice.get("finish_reason"):
                finished = True
        if piece:
            chunks.append(piece)
            delta(piece)
    if not finished or not (chunks or calls) or len(calls) > 12:
        raise ValueError("Incomplete reply. Try again or check streaming support.")
    ids = set()
    for c in calls.values():
        c["args"] = json.loads(c.pop("json") or "{}")
        if not c["id"] or c["id"] in ids or not isinstance(c["args"], dict):
            raise ValueError("Invalid tool argument format")
        ids.add(c["id"])
    return {"role": "assistant", "content": "".join(chunks), "calls": list(calls.values()),
            "tokens": usage.get("total_tokens", usage.get("input_tokens", 0) + usage.get("output_tokens", 0))}


def stream(args, delta, stop):
    plan = args[0]["provider"] == "ChatGPT"
    url, auth, body = request(*args)
    req = urllib.request.Request(url, json.dumps(body).encode(),
                                 {**auth, "Content-Type": "application/json", "Accept": "text/event-stream"})
    opener = http_opener()
    for n in range(3):
        try:
            with opener.open(req, timeout=40) as res:
                return (responses.parse if plan else parse)(res, delta, stop)
        except urllib.error.HTTPError as exc:
            if plan and (exc.code not in (500, 502, 503, 504) or n == 2):
                with exc:
                    try:
                        data = json.loads(exc.read(16384))
                    except ValueError:
                        data = {}
                    raise responses.failure(exc.code, data, exc.headers.get("x-request-id")) from None
            exc.close()
            if exc.code not in (429, 500, 502, 503, 504) or n == 2:
                raise ValueError(f"HTTP {exc.code} · Check your API key, model, quota, and image support.") from None
            if stop.wait(2 ** n):
                raise InterruptedError
        except (OSError, TimeoutError):
            raise ValueError("Could not connect to the model. Check the URL and network.") from None


async def complete(cfg, system, messages, tools, image, delta):
    loop = asyncio.get_running_loop()
    stop = threading.Event()

    def on_text(piece):
        if not stop.is_set() and not loop.is_closed():
            loop.call_soon_threadsafe(lambda: None if stop.is_set() else delta(piece))

    try:
        return await asyncio.wait_for(asyncio.to_thread(
            stream, (cfg, system, messages, tools, image), on_text, stop), 180)
    finally:
        stop.set()
