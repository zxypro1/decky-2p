"""Standalone CLI and JSON-lines interface for local development."""
import argparse
import asyncio
import json
import os
from pathlib import Path

from .service import Service


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rpc", action="store_true", help="NDJSON over stdin and stdout")
    parser.add_argument("--state", type=Path, default=Path.home() / ".local/share/2p-cli")
    parser.add_argument("--project", type=Path, help="Explicit project path under HOME")
    parser.add_argument("--provider")
    parser.add_argument("--model")
    parser.add_argument("--base")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("prompt", nargs="?")
    args = parser.parse_args()
    service = Service(Path.home(), args.state)
    a = service.agent
    try:
        if args.rpc:
            while True:
                try:
                    line = await asyncio.to_thread(input)
                except EOFError:
                    return
                try:
                    req = json.loads(line)
                    print(json.dumps(await service.request(req), ensure_ascii=False), flush=True)
                except ValueError:
                    print('{"error":"invalid JSON"}', flush=True)
        opts = {k: v for k, v in vars(args).items() if k in ("provider", "model", "base") and v}
        a.configure(dict(mode="dev" if args.project else "chat", workspace=str(args.project.resolve())
                         if args.project else "", **opts))
        a.session_key = os.getenv("TWOP_API_KEY")
        while True:
            try:
                line = args.prompt or await asyncio.to_thread(input, "2P > ")
            except EOFError:
                break
            if line == "/new":
                a.select(None)
                continue
            if line == "/quit":
                break
            a.start(line)
            while a.busy:
                if a.pending and not a.answer.done():
                    p = a.pending
                    ok = False
                    if not args.prompt:
                        ok = await asyncio.to_thread(input, f"{p['path']}\n{p['detail']}\nAllow? [y/N] ") == "y"
                    a.decide(p["id"], ok)
                await asyncio.sleep(.05)
            state = a.snapshot()
            print(json.dumps(state, ensure_ascii=False) if args.json else
                  a.error or (state["messages"][-1]["text"] if state["messages"] else a.status))
            if args.prompt:
                return int(bool(a.error))
    finally:
        await service.close()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
