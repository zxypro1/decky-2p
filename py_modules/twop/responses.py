"""Stateless Responses transport for the ChatGPT plan. No Chat Completions fallback."""
import json
import re

from . import game_screen
from .oidc import API


def request(cfg, system, messages, tools, image):
    images = [image] if isinstance(image, str) else image or []
    history = []
    last = max((i for i, m in enumerate(messages) if m["role"] == "user"), default=-1)
    for i, m in enumerate(messages):
        if m["role"] == "tool":
            history.append(dict(type="function_call_output", call_id=m["call_id"], output=m["content"]))
        elif m.get("items"):
            # Replay assistant phases, namespaced calls and encrypted reasoning in order.
            history.extend(m["items"])
        elif i == last and images:
            parts = [dict(type="input_text", text=m["content"])]
            parts.extend(dict(type="input_image", image_url=src) for src in images)
            history.append(dict(role="user", content=parts))
        else:
            history.append(dict(role=m["role"], content=m["content"]))
    body = dict(model=cfg["model"], instructions=system, input=history, stream=True, store=False)
    if tools:
        project = [dict(t, type="function", strict=False) for t in tools if t["name"] != game_screen.NAME]
        body["tools"] = []
        if project:
            body["tools"].append(dict(type="namespace", name="project",
                                      description="Local 2P project tools", tools=project))
        body["tools"].extend(dict(t, type="function", strict=False) for t in tools
                             if t["name"] == game_screen.NAME)
    if cfg.get("effort"):
        body["reasoning"] = {"effort": cfg["effort"]}
    if not cfg.get("access_token"):
        raise ValueError("Allow access to your ChatGPT plan first")
    return API + "/responses", {"Authorization": "Bearer " + cfg["access_token"]}, body


def failure(status, data, request_id=""):
    error = data.get("error") if isinstance(data, dict) else None
    error = error if isinstance(error, dict) else {}
    reasons = {401: "Sign in to ChatGPT again in Settings", 403: "Your account, workspace, or region does not allow ChatGPT plan access",
               429: "Usage limit reached. Open More → Manage usage.", 503: "ChatGPT plan service is temporarily unavailable. Try again later.",
               400: "Check model, image, and tool support"}
    # Never show arbitrary server messages, which can echo private input or credentials.
    tags = [v for v in (error.get("code"), error.get("param"), request_id)
            if isinstance(v, str) and re.fullmatch(r"[\w.\[\]-]{1,80}", v)]
    return ValueError(" · ".join(["ChatGPT " + str(status), reasons.get(status, "Incomplete reply"), *tags]))


def parse(lines, delta, stop):
    size = 0
    for line in lines:
        if stop.is_set():
            raise InterruptedError
        size += len(line)
        if size > 8_000_000:
            raise ValueError("ChatGPT reply is too long")
        if not line.startswith(b"data:"):
            continue
        data = line[5:].strip()
        if not data:
            continue
        if data == b"[DONE]":
            break
        event = json.loads(data)
        kind = event.get("type")
        if kind in ("response.output_text.delta", "response.refusal.delta"):
            delta(event["delta"])
        elif kind in ("error", "response.failed", "response.incomplete"):
            raise failure("Interrupted", event.get("response", event))
        elif kind == "response.completed":
            response = event["response"]
            if response.get("status") != "completed" or response.get("error"):
                raise failure("Interrupted", response)
            return completed(response)
    raise ValueError("ChatGPT reply was incomplete. No tools ran.")


def completed(response):
    text, calls, items = [], [], []
    for part in response["output"]:
        kind = part["type"]
        if part.get("status", "completed") != "completed":
            raise ValueError("ChatGPT output was incomplete")
        if kind == "message" and part.get("role") == "assistant":
            for block in part["content"]:
                text.append(block.get("text") or block.get("refusal") or "")
        elif kind == "function_call":
            args = json.loads(part["arguments"])
            if (not part["call_id"] or not isinstance(args, dict) or len(calls) >= 12
                    or part.get("namespace") not in (None, "project")
                    or (part.get("namespace") and part["name"] == game_screen.NAME)
                    or any(c["id"] == part["call_id"] for c in calls)):
                raise ValueError("Invalid ChatGPT tool arguments")
            calls.append(dict(name=part["name"], id=part["call_id"], args=args))
        elif kind != "reasoning" or not part.get("encrypted_content"):
            continue
        items.append(part)
    content = "".join(text)
    if not (calls or content):
        raise ValueError("ChatGPT returned no text or tool call")
    return dict(role="assistant", content=content, calls=calls, items=items,
                tokens=(response.get("usage") or {}).get("total_tokens", 0))
