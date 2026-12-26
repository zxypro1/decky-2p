"""Provide the model with Steam state and a one-shot game vision tool."""
import json
from pathlib import Path

NAME = "read_game_screen"
SCHEMA = dict(name=NAME, description=(
    "Capture a fresh frame of the active Steam game for this question. Use it before giving live "
    "gameplay advice, including follow-ups and after a game switch. Previous frames are "
    "unavailable. Skip if the player declines, the context is sensitive, or the answer does not "
    "depend on the screen. Call it at most once with {}. The host checks which game is in the "
    "foreground."),
    parameters=dict(type="object", properties={}, required=[], additionalProperties=False))
SKILL = (Path(__file__).with_name("skills") / "game-screen" / "SKILL.md").read_text(encoding="utf-8")


def context(game, history):
    """Describe the change since the previous question without classifying either message."""
    previous = None
    prior_read = False
    for entry in reversed(history):
        if entry["role"] == "user":
            previous = entry.get("game") or {}
            # Older versions recorded the capture on the user message.
            prior_read = prior_read or bool(entry.get("screenNote"))
            break
        prior_read = prior_read or bool(entry.get("screen"))

    prompt = "\nSteam running game (metadata): " + json.dumps(game or None, ensure_ascii=False)
    if not game:
        return prompt + "\nNo game is currently detected. Do not assume an earlier title is still running."
    prompt += "\nThis is the latest Steam title and AppID. Metadata identifies the game, not the scene."
    if previous and previous.get("id") != game["id"]:
        prompt += ("\nThe player switched games. Prior positions, objectives and advice belong to another "
                   "game. Resolve any ongoing gameplay request against the new game.")
    elif previous == {}:
        prompt += "\nSteam now reports a newly detected game. Previous context may concern another activity."
    elif prior_read:
        prompt += ("\nThe previous question involved a screen read. That frame has expired. "
                   "The player may have acted on the last answer and moved on.")
    return prompt


def eligible(game, *, enabled, attached):
    """Host capability checks only. Intent is decided by the model."""
    return bool(enabled is True and game and int(game["id"]) != 769 and not attached)
