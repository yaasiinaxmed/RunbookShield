#!/usr/bin/env python3
"""Generate the film's narration with Kokoro (open-source neural TTS, runs locally).

Writes one WAV per sentence to motion/public/vo/ and their durations to motion/src/vo.json.
Run with demo/.tts/bin/python (see README in demo/).
"""
import json
import pathlib
import re

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = pathlib.Path(__file__).resolve().parent
MODELS = ROOT / ".tts" / "models"
VO_DIR = ROOT / "motion" / "public" / "vo"
VO_JSON = ROOT / "motion" / "src" / "vo.json"

VOICE = "af_heart"
SPEED = 1.0
TARGET_RMS = 0.085  # roughly -21 dBFS speech level before final loudness pass

# Each line: (what the voice says, what the caption shows). Pronunciation helpers live in the
# spoken text only, so captions stay correct.
SCRIPT: dict[str, list[tuple[str, str]]] = {
    "cold": [
        ("Friday afternoon.", "Friday afternoon."),
        ("Someone's about to migrate the billing database.", "Someone's about to migrate the billing database."),
        ("The last time anyone touched billing, customers got charged twice, and payments started getting rejected.",
         "The last time anyone touched billing, customers got charged twice — and payments started getting rejected."),
        ("It's all written down, in Jira and Confluence.", "It's all written down, in Jira and Confluence."),
        ("Nobody's going to read it before they hit deploy.", "Nobody's going to read it before they hit deploy."),
    ],
    "logo": [
        ("Meet Runbook Shield.", "Meet RunbookShield."),
    ],
    "panel": [
        ("Open any Jira work item, and Runbook Shield is already there.",
         "Open any Jira work item, and RunbookShield is already there."),
        ("It reads the change, searches your team's own history, and scores the risk.",
         "It reads the change, searches your team's own history, and scores the risk."),
    ],
    "score": [
        ("Eighty-four out of a hundred. Critical.", "84 out of 100. Critical."),
        ("And it shows its work.", "And it shows its work."),
        ("Nine related incidents. A schema change. Money on the line. A late-week deploy.",
         "Nine related incidents. A schema change. Money on the line. A late-week deploy."),
        ("There's a runbook for this area, so that takes eight points off.",
         "There's a runbook for this area, so that takes eight points off."),
        ("No black box. Just arithmetic you can check.", "No black box. Just arithmetic you can check."),
    ],
    "evidence": [
        ("Every signal links to the evidence behind it.", "Every signal links to the evidence behind it."),
        ("Related tickets. The runbooks and post-mortems it found in Confluence.",
         "Related tickets. The runbooks and postmortems it found in Confluence."),
        ("And a mitigation checklist, with the must-dos first.",
         "And a mitigation checklist, with the must-dos first."),
    ],
    "subtasks": [
        ("One click turns the must-dos into sub-tasks.", "One click turns the must-dos into sub-tasks."),
        ("Seven of them.", "Seven of them."),
        ("Click again, and nothing gets duplicated.", "Click again, and nothing gets duplicated."),
    ],
    "audit": [
        ("Then, record the decision.", "Then, record the decision."),
        ("The audit comment captures the score, the signals, the evidence, and the plan.",
         "The audit comment captures the score, the signals, the evidence, and the plan."),
        ("So months from now, anyone can see why this shipped. Or why it didn't.",
         "So months from now, anyone can see why this shipped. Or why it didn't."),
    ],
    "rovo": [
        ("Rather just ask?", "Rather just ask?"),
        ("Runbook Shield is also a Rovo agent.", "RunbookShield is also a Rovo agent."),
        ("Is this safe to deploy?", "“Is this safe to deploy?”"),
        ("It runs the same engine, and answers. Not safe. Eighty-four, critical.",
         "It runs the same engine, and answers. Not safe. 84, critical."),
        ("With the incidents to prove it, and a checklist to fix it.",
         "With the incidents to prove it, and a checklist to fix it."),
    ],
    "confirm": [
        ("And when it takes action, it asks first.", "And when it takes action, it asks first."),
        ("You see exactly what it's going to write.", "You see exactly what it's going to write."),
        ("Confirm, and it's on the record.", "Confirm, and it's on the record."),
    ],
    "mcp": [
        ("Live in your editor instead?", "Live in your editor instead?"),
        ("The same tools are available over M C P, for Claude Code, Cursor, or V S Code.",
         "The same tools are available over MCP, for Claude Code, Cursor, or VS Code."),
        ("Plus an open-source skill file, that teaches your agent the workflow.",
         "Plus an open-source skill file that teaches your agent the workflow."),
    ],
    "outro": [
        ("No API keys. No external services.", "No API keys. No external services."),
        ("Just your team's own history, at the moment it matters.",
         "Just your team's own history, at the moment it matters."),
        ("Runbook Shield.", "RunbookShield."),
    ],
}

MAX_CAPTION = 58


def load_voices() -> pathlib.Path:
    """Pack the per-voice .bin files from Hugging Face into the npz kokoro-onnx expects."""
    out = MODELS / "voices.npz"
    voices = {p.stem: np.fromfile(p, dtype=np.float32).reshape(-1, 1, 256) for p in MODELS.glob("*.bin")}
    np.savez(out, **voices)
    return out


def caption_chunks(text: str) -> list[str]:
    """Split a caption at clause boundaries so no line runs past MAX_CAPTION characters."""
    if len(text) <= MAX_CAPTION:
        return [text]
    parts = re.split(r"(?<=[,—:.?])\s+", text)
    chunks, cur = [], ""
    for part in parts:
        candidate = f"{cur} {part}".strip()
        if cur and len(candidate) > MAX_CAPTION:
            chunks.append(cur)
            cur = part
        else:
            cur = candidate
    if cur:
        chunks.append(cur)
    return chunks


def main() -> None:
    VO_DIR.mkdir(parents=True, exist_ok=True)
    kokoro = Kokoro(str(MODELS / "model.onnx"), str(load_voices()))
    out: dict[str, list[dict]] = {}
    for scene, lines in SCRIPT.items():
        out[scene] = []
        for i, (spoken, caption) in enumerate(lines):
            audio, sr = kokoro.create(spoken, voice=VOICE, speed=SPEED, lang="en-us")
            wave = audio.astype(np.float32)
            voiced = wave[np.abs(wave) > 0.01]
            rms = float(np.sqrt(np.mean(voiced ** 2))) if voiced.size else 1.0
            wave = np.clip(wave * (TARGET_RMS / max(rms, 1e-6)), -0.97, 0.97)
            name = f"{scene}-{i}.wav"
            sf.write(VO_DIR / name, wave, sr, subtype="PCM_16")
            out[scene].append({"file": f"vo/{name}", "duration": round(len(wave) / sr, 3),
                               "caption": caption, "chunks": caption_chunks(caption)})
        print(f"{scene:9s} " + " ".join(f"{x['duration']:.1f}" for x in out[scene]))
    VO_JSON.write_text(json.dumps(out, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
