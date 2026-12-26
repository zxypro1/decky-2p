"""Append-only local session tree. A complete tool round is a single record."""
import json
import os
import tempfile
from pathlib import Path
from time import time
from uuid import uuid4


def save(path, data):
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False) as f:
        json.dump(data, f, ensure_ascii=False)
        f.flush()
        os.fsync(f.fileno())
    os.replace(f.name, path)


class Journal:
    def __init__(self, directory):
        self.directory = Path(directory)
        self.directory.mkdir(mode=0o700, exist_ok=True, parents=True)
        self.directory.chmod(0o700)
        self.path = self.directory / "sessions.jsonl"
        self.nodes = {}
        self.head = None
        if self.path.exists():
            with self.path.open("rb+") as journal:
                while line := journal.readline():
                    try:
                        node = json.loads(line)
                    except ValueError:
                        if line.endswith(b"\n"):
                            raise ValueError("Session file is corrupted. Back it up first.")
                        journal.truncate(journal.tell() - len(line))
                        break
                    if not line.endswith(b"\n"):
                        journal.write(b"\n")
                    self.nodes[node["id"]] = node

    def select(self, head, scope):
        if head is not None and (head not in self.nodes or self.nodes[head]["scope"] != scope):
            raise ValueError("Switch to the matching mode, provider, and project first")
        self.head = head

    def append(self, scope, messages, **meta):
        row = dict(id=uuid4().hex[:12], parent=self.head, scope=scope,
                   time=int(time()), messages=messages, **meta)
        with os.fdopen(os.open(self.path, os.O_CREAT | os.O_APPEND | os.O_WRONLY, 0o600), "a") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
        self.head = row["id"]
        self.nodes[self.head] = row
        return row

    def history(self):
        rows = []
        head = self.head
        while head:
            node = self.nodes[head]
            rows.append(node)
            if node.get("summary"):
                break
            head = node["parent"]
        return [m for row in reversed(rows) for m in row["messages"]]

    def tree(self, scope):
        rows = []
        for n in reversed(self.nodes.values()):
            if n["scope"] != scope:
                continue
            m = n["messages"][-1]
            if m["role"] != "tool":
                rows.append(dict(id=n["id"], parent=n["parent"], time=n["time"],
                                 text=("You · " if m["role"] == "user" else "2P · ") + m["content"][:65],
                                 summary=n.get("summary", False)))
        return rows

    def export(self, home):
        if not self.head:
            raise ValueError("This chat is empty")
        directory = home / "Documents" / "2P"
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        path = directory / f"2P-{self.head}-{uuid4().hex[:5]}.md"
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_EXCL | os.O_CREAT, 0o600), "w") as f:
            for m in self.history():
                title = m["role"].capitalize()
                f.write(f"## {title}\n\n" + m["content"] + "\n\n")
        return path
