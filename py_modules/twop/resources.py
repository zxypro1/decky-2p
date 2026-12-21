"""Project instructions, on-demand skills, prompt templates and file references."""
import re
import shlex

from .tools import scoped, read_text


def resources(root):
    found = {}
    if not root:
        return found
    for prefix, folder, mask in (("skill:", ".agents/skills", "*/SKILL.md"),
                                 ("", ".2p/prompts", "*.md")):
        try:
            folder = scoped(root, folder)
            for file in folder.glob(mask):
                name = file.parent.name if prefix else file.stem
                if re.fullmatch(r"[\w-]{1,64}", name):
                    path = scoped(root, str(file.relative_to(root)))
                    found[prefix + name] = path
                    if len(found) >= 64:
                        return found
        except (OSError, ValueError):
            continue
    return found


def instructions(root):
    if root:
        try:
            return read_text(scoped(root, "AGENTS.md"))[:6000]
        except (ValueError, OSError):
            pass
    return ""


def expand(root, text):
    if not root:
        return text
    if text.startswith("/"):
        command, _, params = text[1:].partition(" ")
        found = resources(root)
        if command in found:
            body = read_text(found[command])[:12000]
            if command.startswith("skill:"):
                text = body + "\n" + params
            else:
                values = shlex.split(params)
                text = re.sub(r"\$(\d+|@)", lambda m: params if m[1] == "@" else
                              (values[int(m[1]) - 1] if 0 < int(m[1]) <= len(values) else ""), body)
    paths = re.findall(r"(?:^|\s)@([\w./-]+)", text)[:3]
    for path in paths:
        text += f"\n\n<{path}>\n" + read_text(scoped(root, path))[:6000]
    return text[:30000]
