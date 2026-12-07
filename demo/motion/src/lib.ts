import { Easing, interpolate, spring } from 'remotion';
import timeline from './timeline.json';

export const FPS = timeline.fps;

export type Sentence = { file: string; start: number; end: number; duration: number; caption: string };
export type Cut = { src: string; from: number; to: number; rate: number; sceneStart: number; length: number };
export type SceneData = {
  id: string;
  kind: string;
  start: number;
  startFrame: number;
  frames: number;
  visual: number;
  sentences: Sentence[];
  cuts: Cut[];
};

export const scenes = timeline.scenes as SceneData[];
export const scene = (id: string): SceneData => {
  const s = scenes.find((x) => x.id === id);
  if (!s) throw new Error(`scene ${id} missing from timeline.json`);
  return s;
};

export const sec = (s: number) => Math.round(s * FPS);

/** Scene-local seconds at which a moment `t` (seconds) of raw recording `src` is on screen. */
export const srcToScene = (sc: SceneData, src: string, t: number): number => {
  for (const cut of sc.cuts) {
    if (cut.src === src && t >= cut.from - 1e-6 && t <= cut.to + 1e-6) {
      return cut.sceneStart + (t - cut.from) / cut.rate;
    }
  }
  throw new Error(`${sc.id}: ${src}@${t}s is not inside any cut`);
};

export const ease = Easing.bezier(0.65, 0, 0.35, 1);
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

/** 0→1 progress between two scene-second marks, eased. */
export const prog = (frame: number, fromS: number, toS: number, easing = easeOut) =>
  interpolate(frame, [sec(fromS), sec(toS)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });

export const pop = (frame: number, atS: number, fps = FPS, damping = 14) =>
  spring({ frame: frame - sec(atS), fps, config: { damping, stiffness: 140, mass: 0.7 } });

export type Rect = { x: number; y: number; w: number };
export type CamKey = { t: number; r: Rect };

/** Camera rectangle (in page CSS px) at a frame, eased between keyframes. */
export const cameraAt = (frame: number, keys: CamKey[]): Rect => {
  const t = frame / FPS;
  if (t <= keys[0].t) return keys[0].r;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t <= b.t) {
      const p = ease(Math.min(1, Math.max(0, (t - a.t) / Math.max(0.001, b.t - a.t))));
      return { x: a.r.x + (b.r.x - a.r.x) * p, y: a.r.y + (b.r.y - a.r.y) * p, w: a.r.w + (b.r.w - a.r.w) * p };
    }
  }
  return keys[keys.length - 1].r;
};
