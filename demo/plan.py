#!/usr/bin/env python3
"""Merge the scene plan (motion/src/scenes.json) with narration lengths (motion/src/vo.json).

Writes motion/src/timeline.json (frame-exact scene + sentence timing for Remotion and sound.py)
and RunbookShield-demo.srt (captions for YouTube / Devpost).
"""
import json
import math
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "motion" / "src"


def ts(t: float) -> str:
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def main() -> None:
    plan = json.loads((SRC / "scenes.json").read_text())
    vo = json.loads((SRC / "vo.json").read_text())
    fps, gap = plan["fps"], plan["gap"]
    start, scenes, srt = 0.0, [], []
    for sc in plan["scenes"]:
        lines = vo[sc["id"]]
        at = sc.get("at", [None] * len(lines))
        assert len(at) == len(lines), f"{sc['id']}: {len(at)} slots for {len(lines)} lines"
        sentences, t = [], 0.0
        for want, line in zip(at, lines):
            s = max(want if want is not None else 0.0, t + (gap if sentences else 0.0))
            if want is not None and want + 0.05 < t + gap and sentences:
                print(f"  ! {sc['id']}: line '{line['caption'][:30]}' pushed from {want} to {s:.2f}")
            sentences.append({**line, "start": round(s, 3), "end": round(s + line["duration"], 3)})
            t = s + line["duration"]
        cuts, visual = [], 0.0
        for c in sc.get("cuts", []):
            length = (c["to"] - c["from"]) / c["rate"]
            cuts.append({**c, "sceneStart": round(visual, 3), "length": round(length, 3)})
            visual += length
        duration = max(sc.get("min", 0.0), t + sc["tail"], visual)
        frames = math.ceil(duration * fps)
        scenes.append({"id": sc["id"], "kind": sc["kind"], "start": round(start, 3), "frames": frames,
                       "startFrame": round(start * fps), "visual": round(visual, 3),
                       "sentences": sentences, "cuts": cuts})
        for s in sentences:
            chunks = s["chunks"]
            total = sum(len(c) for c in chunks)
            ct = start + s["start"]
            for c in chunks:
                cd = s["duration"] * len(c) / total
                srt.append((ct, ct + cd, c))
                ct += cd
        print(f"{sc['id']:9s} start {start:6.1f}s  len {frames / fps:5.1f}s  (voice ends {t:4.1f}, visual {visual:4.1f})")
        start += frames / fps
    total_frames = sum(s["frames"] for s in scenes)
    (SRC / "timeline.json").write_text(json.dumps({"fps": fps, "frames": total_frames, "scenes": scenes}, indent=1))
    (ROOT / "RunbookShield-demo.srt").write_text(
        "".join(f"{i}\n{ts(a)} --> {ts(b)}\n{t}\n\n" for i, (a, b, t) in enumerate(srt, 1)))
    print(f"total {total_frames / fps:.1f}s ({total_frames} frames)")


if __name__ == "__main__":
    main()
