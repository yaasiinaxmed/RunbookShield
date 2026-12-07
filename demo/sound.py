#!/usr/bin/env python3
"""Original score + sound effects for the film, synthesised from scratch (no samples, no licences).

Reads motion/src/timeline.json so the music hits the scene boundaries, writes WAVs to motion/public/sfx/.
Run with demo/.tts/bin/python (needs numpy + soundfile).
"""
import json
import pathlib

import numpy as np
import soundfile as sf

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "motion" / "public" / "sfx"
SR = 44100
rng = np.random.default_rng(7)


def hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def env_adsr(n: int, a: float, r: float) -> np.ndarray:
    """Raised-cosine attack and release over n samples (a, r in seconds)."""
    e = np.ones(n)
    na, nr = min(int(a * SR), n // 2), min(int(r * SR), n // 2)
    if na:
        e[:na] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, na))
    if nr:
        e[-nr:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, nr))
    return e


def one_pole(x: np.ndarray, cutoff: np.ndarray | float) -> np.ndarray:
    """Time-varying one-pole low-pass (used only on short SFX, so a Python loop is fine)."""
    c = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = np.exp(-2 * np.pi * c / SR)
    y, z = np.empty_like(x), 0.0
    for i in range(len(x)):
        z = (1 - a[i]) * x[i] + a[i] * z
        y[i] = z
    return y


def reverb(stereo: np.ndarray, seconds: float = 2.6, wet: float = 0.28) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = np.empty_like(stereo)
    for ch in range(2):
        ir = rng.standard_normal(n) * np.exp(-t * 3.2)
        ir = np.convolve(ir, np.ones(8) / 8, mode="same")  # darken the tail
        ir /= np.sqrt(np.sum(ir ** 2))
        size = 1 << int(np.ceil(np.log2(len(stereo) + n)))
        conv = np.fft.irfft(np.fft.rfft(stereo[:, ch], size) * np.fft.rfft(ir, size), size)[: len(stereo)]
        out[:, ch] = (1 - wet) * stereo[:, ch] + wet * conv
    return out


# ---------------------------------------------------------------- music

BPM = 88
BEAT = 60 / BPM
BAR = 4 * BEAT
# D minor colour: Dm9 – Bbmaj9 – Fmaj7 – C6/9, two bars each.
PROGRESSION = [
    (38, [53, 57, 60, 64]),
    (34, [50, 53, 57, 60]),
    (41, [53, 57, 60, 64]),
    (36, [52, 55, 57, 62]),
]


def add(buf: np.ndarray, start: float, sig: np.ndarray, pan: float = 0.0) -> None:
    i = int(start * SR)
    if i >= len(buf):
        return
    sig = sig[: len(buf) - i]
    left, right = np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)
    buf[i:i + len(sig), 0] += sig * left
    buf[i:i + len(sig), 1] += sig * right


def pad_note(f: float, dur: float, amp: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for cents in (-7, 0, 7):
        ff = f * 2 ** (cents / 1200)
        ph = rng.uniform(0, 2 * np.pi)
        sig += np.sin(2 * np.pi * ff * t + ph) + 0.22 * np.sin(4 * np.pi * ff * t + ph) + 0.06 * np.sin(6 * np.pi * ff * t)
    trem = 1 + 0.06 * np.sin(2 * np.pi * 0.23 * t + rng.uniform(0, 6))
    return sig / 3 * trem * env_adsr(n, 1.6, 1.8) * amp


def pluck(f: float, amp: float) -> np.ndarray:
    n = int(1.4 * SR)
    t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 9) + 0.1 * np.sin(6 * np.pi * f * t) * np.exp(-t * 14)
    return sig * np.exp(-t / 0.32) * np.minimum(1, t / 0.004) * amp


def thump(amp: float) -> np.ndarray:
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    f = 48 + 60 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * amp


def tick_sound(amp: float, f: float = 2300) -> np.ndarray:
    n = int(0.03 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 260) * amp


def hat(amp: float) -> np.ndarray:
    n = int(0.06 * SR)
    noise = np.diff(rng.standard_normal(n + 1))
    return noise * np.exp(-np.arange(n) / SR * 70) * amp


def boom() -> np.ndarray:
    n = int(3.0 * SR)
    t = np.arange(n) / SR
    f = 38 + 70 * np.exp(-t * 6)
    low = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    noise = one_pole(rng.standard_normal(n), 900 * np.exp(-t * 3) + 80) * np.exp(-t * 3.5) * 0.9
    return (low * 0.75 + noise * 0.35)


def riser(seconds: float) -> np.ndarray:
    n = int(seconds * SR)
    t = np.arange(n) / SR
    x = t / seconds
    noise = one_pole(rng.standard_normal(n), 300 + 5200 * x ** 2.2)
    tone = np.sin(2 * np.pi * np.cumsum(220 + 440 * x ** 2) / SR) * 0.15
    return (noise * 0.8 + tone) * x ** 2.4 * 0.55


def music(timeline: dict) -> np.ndarray:
    scenes = {s["id"]: s for s in timeline["scenes"]}
    total = timeline["frames"] / timeline["fps"]
    buf = np.zeros((int((total + 1) * SR), 2))
    logo = scenes["logo"]["start"]
    arps_from = scenes["panel"]["start"]
    outro = scenes["outro"]["start"]

    # Cold open: held Dm9 drone, slow heartbeat and a clock tick, rising into the logo.
    for m in (38, 53, 57, 64):
        add(buf, 0.0, pad_note(hz(m), logo + 0.8, 0.05 if m > 40 else 0.07), pan=rng.uniform(-0.3, 0.3))
    t = 1.6
    while t < logo - 1.2:
        add(buf, t, thump(0.22))
        add(buf, t + 0.28, thump(0.13))
        t += 1.45
    t = 0.6
    while t < logo - 0.4:
        add(buf, t, tick_sound(0.05), pan=0.25)
        t += 1.0
    add(buf, logo - 2.4, riser(2.4))
    add(buf, logo, boom() * 0.6)

    # Main theme from the logo hit to the end.
    bar0, i = logo, 0
    while bar0 < total + 2 * BAR:
        bass, chord = PROGRESSION[i % len(PROGRESSION)]
        if bar0 >= outro + 4:
            bass, chord = 41, [53, 57, 60, 64, 69]  # resolve on Fmaj9 for the ending
        length = 2 * BAR + 1.8
        for m in chord:
            add(buf, bar0, pad_note(hz(m), length, 0.038), pan=rng.uniform(-0.5, 0.5))
        add(buf, bar0, pad_note(hz(bass), length, 0.075))
        if arps_from - 0.1 <= bar0 < outro + 4:
            tones = [m + 12 for m in chord] + [chord[1] + 24]
            pattern = [0, 2, 1, 3, 4, 2, 3, 1]
            for k in range(16):
                vel = 0.045 * (1.0 if k % 4 == 0 else rng.uniform(0.55, 0.85))
                add(buf, bar0 + k * BEAT / 2, pluck(hz(tones[pattern[k % 8]]), vel), pan=0.35 if k % 2 else -0.35)
            if bar0 >= scenes["score"]["start"]:
                for k in range(8):
                    add(buf, bar0 + (k + 0.5) * BEAT, hat(0.012), pan=0.2)
        bar0 += 2 * BAR
        i += 1

    buf = reverb(buf)
    fade = int(3.5 * SR)
    end = int(total * SR)
    buf[end - fade:end] *= np.linspace(1, 0, fade)[:, None]
    buf[end:] = 0
    buf = buf[:end]
    return buf / np.max(np.abs(buf)) * 0.6


# ---------------------------------------------------------------- one-shots

def whoosh() -> np.ndarray:
    n = int(0.75 * SR)
    t = np.arange(n) / SR
    x = t / t[-1]
    shape = np.where(x < 0.6, (x / 0.6) ** 2, ((1 - x) / 0.4) ** 1.5)
    noise = one_pole(rng.standard_normal(n), 400 + 3800 * np.sin(np.pi * x) ** 2)
    mono = noise * shape
    pan = np.linspace(-0.6, 0.6, n)
    st = np.stack([mono * np.sqrt((1 - pan) / 2), mono * np.sqrt((1 + pan) / 2)], axis=1)
    return st / np.max(np.abs(st)) * 0.5


def pop() -> np.ndarray:
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    f = 700 + 500 * (1 - np.exp(-t * 40))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 38) * np.minimum(1, t / 0.002)
    return np.stack([s, s], axis=1) * 0.35


def tick() -> np.ndarray:
    s = tick_sound(0.4, 1900)
    return np.stack([s, s], axis=1)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    timeline = json.loads((ROOT / "motion" / "src" / "timeline.json").read_text())
    sf.write(OUT / "music.wav", music(timeline), SR, subtype="PCM_16")
    sf.write(OUT / "whoosh.wav", whoosh(), SR, subtype="PCM_16")
    sf.write(OUT / "pop.wav", pop(), SR, subtype="PCM_16")
    sf.write(OUT / "tick.wav", tick(), SR, subtype="PCM_16")
    print("wrote", sorted(p.name for p in OUT.glob("*.wav")))


if __name__ == "__main__":
    main()
