import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Freeze,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { c, font } from './theme';
import { CamKey, FPS, SceneData, cameraAt, easeOut, pop, prog, sec } from './lib';

/* ------------------------------------------------------------------ texture */

export const Grain: React.FC<{ dark?: boolean }> = ({ dark }) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 50;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: dark ? 'screen' : 'multiply', opacity: dark ? 0.06 : 0.09 }}>
      <svg width="100%" height="100%">
        <filter id={`grain-${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#grain-${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

export const Paper: React.FC<{ children?: React.ReactNode; dark?: boolean }> = ({ children, dark }) => (
  <AbsoluteFill style={{ background: dark ? c.night : c.paper, color: dark ? c.nightText : c.ink, fontFamily: font.sans }}>
    {children}
    <Grain dark={dark} />
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ type */

/** Chapter label: number, rule that draws in, title — mono, uppercase. */
export const Chapter: React.FC<{ n: string; title: string; at?: number; x?: number; y?: number; dark?: boolean }> = ({
  n,
  title,
  at = 0.1,
  x = 120,
  y = 92,
  dark,
}) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, at + 0.8);
  return (
    <div style={{ position: 'absolute', left: x, top: y, display: 'flex', alignItems: 'center', gap: 18, fontFamily: font.mono, fontSize: 21, letterSpacing: 2.5, textTransform: 'uppercase', color: dark ? c.nightText : c.ink }}>
      <span style={{ color: c.red, fontWeight: 600, opacity: p }}>{n}</span>
      <span style={{ width: 64 * p, height: 1.5, background: dark ? c.nightText : c.ink, display: 'inline-block' }} />
      <span style={{ opacity: p, transform: `translateX(${(1 - p) * -12}px)` }}>{title}</span>
    </div>
  );
};

/** Lines that slide up out of a mask, one after another. */
export const Lines: React.FC<{
  lines: React.ReactNode[];
  at: number;
  stagger?: number;
  size?: number;
  family?: string;
  lineHeight?: number;
  color?: string;
  out?: number;
  style?: React.CSSProperties;
}> = ({ lines, at, stagger = 0.12, size = 92, family = font.serif, lineHeight = 1.02, color, out, style }) => {
  const frame = useCurrentFrame();
  const gone = out === undefined ? 0 : prog(frame, out, out + 0.45);
  return (
    <div style={{ fontFamily: family, fontSize: size, lineHeight, color, letterSpacing: family === font.serif ? -0.5 : -1, ...style }}>
      {lines.map((line, i) => {
        const p = prog(frame, at + i * stagger, at + i * stagger + 0.75);
        return (
          <div key={i} style={{ overflow: 'hidden', paddingBottom: size * 0.08, marginBottom: -size * 0.08 }}>
            <div style={{ transform: `translateY(${(1 - p) * 105 - gone * 105}%)`, opacity: Math.min(p * 1.4, 1 - gone) }}>{line}</div>
          </div>
        );
      })}
    </div>
  );
};

export const Fade: React.FC<{ at: number; out?: number; y?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  at,
  out,
  y = 18,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, at + 0.6);
  const g = out === undefined ? 0 : prog(frame, out, out + 0.4);
  return <div style={{ opacity: p * (1 - g), transform: `translateY(${(1 - p) * y}px)`, ...style }}>{children}</div>;
};

export const Tag: React.FC<{ children: React.ReactNode; tone?: 'red' | 'ink' | 'green' | 'line'; size?: number }> = ({
  children,
  tone = 'ink',
  size = 20,
}) => {
  const styles: Record<string, React.CSSProperties> = {
    red: { background: c.red, color: '#fff' },
    ink: { background: c.ink, color: c.paper },
    green: { background: c.green, color: '#fff' },
    line: { border: `1.5px solid ${c.ink}`, color: c.ink },
  };
  return (
    <span style={{ fontFamily: font.mono, fontSize: size, fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase', padding: `${size * 0.3}px ${size * 0.6}px`, borderRadius: 6, whiteSpace: 'nowrap', ...styles[tone] }}>
      {children}
    </span>
  );
};

/* ------------------------------------------------------------------ sound one-shots */

export const Sfx: React.FC<{ at: number; name: 'pop' | 'tick' | 'whoosh'; volume?: number }> = ({ at, name, volume = 0.5 }) => (
  <Sequence from={Math.max(0, sec(at))} durationInFrames={sec(1.2)} layout="none">
    <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
  </Sequence>
);

/* ------------------------------------------------------------------ screen recording */

export type Callout = {
  from: number;
  to: number;
  rect: { x: number; y: number; w: number; h: number };
  label?: string;
  side?: 'top' | 'bottom';
  tone?: 'red' | 'green' | 'ink';
  spotlight?: boolean;
};

const PAGE_W = 1440;
const PAGE_H = 900;

/**
 * A raw recording (1440x900 CSS page captured at 2x) shown through a moving camera.
 * Cuts come from timeline.json; the last frame is held if the scene runs longer than the footage.
 */
export const Screen: React.FC<{
  sc: SceneData;
  cam: CamKey[];
  x: number;
  y: number;
  width: number;
  height: number;
  callouts?: Callout[];
  enter?: number;
}> = ({ sc, cam, x, y, width, height, callouts = [], enter = 0 }) => {
  const frame = useCurrentFrame();
  const r = cameraAt(frame, cam);
  const s = width / r.w;
  const appear = pop(frame, enter, FPS, 18);
  const last = sc.cuts[sc.cuts.length - 1];
  const visualEnd = Math.round((last.sceneStart + last.length) * FPS);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height,
        borderRadius: 18,
        overflow: 'hidden',
        background: '#fff',
        boxShadow: '0 40px 80px -30px rgba(30,25,15,.35), 0 0 0 1px rgba(18,18,18,.12)',
        transform: `translateY(${(1 - appear) * 60}px) scale(${0.96 + 0.04 * appear})`,
        opacity: appear,
      }}
    >
      <div style={{ position: 'absolute', left: 0, top: 0, width: PAGE_W, height: PAGE_H, transformOrigin: '0 0', transform: `scale(${s}) translate(${-r.x}px, ${-r.y}px)` }}>
        {sc.cuts.map((cut, i) => {
          const from = Math.round(cut.sceneStart * FPS);
          const to = Math.round((cut.sceneStart + cut.length) * FPS);
          return (
            <Sequence key={i} from={from} durationInFrames={Math.max(1, to - from)} layout="none">
              <OffthreadVideo
                src={staticFile(`raw/${cut.src}.mp4`)}
                trimBefore={Math.round(cut.from * FPS)}
                playbackRate={cut.rate}
                muted
                style={{ position: 'absolute', width: PAGE_W, height: PAGE_H }}
              />
            </Sequence>
          );
        })}
        {sc.frames > visualEnd && (
          <Sequence from={visualEnd} layout="none">
            <Freeze frame={Math.max(0, Math.round(last.length * FPS) - 2)}>
              <OffthreadVideo
                src={staticFile(`raw/${last.src}.mp4`)}
                trimBefore={Math.round(last.from * FPS)}
                playbackRate={last.rate}
                muted
                style={{ position: 'absolute', width: PAGE_W, height: PAGE_H }}
              />
            </Freeze>
          </Sequence>
        )}
      </div>
      {callouts.map((co, i) => (
        <CalloutBox key={i} co={co} cam={r} scale={s} />
      ))}
    </div>
  );
};

const CalloutBox: React.FC<{ co: Callout; cam: { x: number; y: number }; scale: number }> = ({ co, cam, scale }) => {
  const frame = useCurrentFrame();
  if (frame < sec(co.from) - 1 || frame > sec(co.to) + sec(0.5)) return null;
  const pad = 8;
  const left = (co.rect.x - cam.x) * scale - pad;
  const top = (co.rect.y - cam.y) * scale - pad;
  const w = co.rect.w * scale + pad * 2;
  const h = co.rect.h * scale + pad * 2;
  const p = prog(frame, co.from, co.from + 0.55);
  const out = prog(frame, co.to, co.to + 0.4);
  const tone = co.tone === 'green' ? c.green : co.tone === 'ink' ? c.ink : c.red;
  const label = pop(frame, co.from + 0.25, FPS, 15);
  const side = co.side ?? 'top';
  return (
    <>
      {co.spotlight !== false && (
        <div style={{ position: 'absolute', left, top, width: w, height: h, borderRadius: 12, boxShadow: `0 0 0 4000px rgba(18,18,18,${0.32 * p * (1 - out)})`, pointerEvents: 'none' }} />
      )}
      <svg style={{ position: 'absolute', left: left - 2, top: top - 2, overflow: 'visible', opacity: 1 - out }} width={w + 4} height={h + 4}>
        <rect x={2} y={2} width={w} height={h} rx={12} fill={`${tone}10`} stroke={tone} strokeWidth={3.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
      </svg>
      {co.label && (
        <div
          style={{
            position: 'absolute',
            left,
            top: side === 'top' ? top - 50 : top + h + 12,
            opacity: Math.min(label, 1 - out),
            transform: `translateY(${(1 - label) * (side === 'top' ? 12 : -12)}px)`,
            fontFamily: font.mono,
            fontSize: 19,
            fontWeight: 500,
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            background: tone,
            color: '#fff',
            padding: '8px 14px',
            borderRadius: 8,
            whiteSpace: 'nowrap',
            boxShadow: '0 10px 24px -10px rgba(0,0,0,.45)',
          }}
        >
          {co.label}
        </div>
      )}
    </>
  );
};

/* ------------------------------------------------------------------ transitions */

/** Ink panel with a signal-red edge that sweeps across a scene boundary (frame-centred). */
export const Wipe: React.FC<{ dur?: number }> = ({ dur = 16 }) => {
  const frame = useCurrentFrame();
  const half = dur / 2;
  const x =
    frame < half
      ? interpolate(frame, [0, half], [-105, 0], { extrapolateRight: 'clamp', easing: easeOut })
      : interpolate(frame, [half, dur], [0, 105], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut });
  if (frame > dur) return null;
  return (
    <AbsoluteFill style={{ transform: `translateX(${x}%)` }}>
      <AbsoluteFill style={{ background: c.ink }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, right: -14, width: 14, background: c.red }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: -14, width: 14, background: c.red }} />
    </AbsoluteFill>
  );
};

/** Small helper for numbers that count up. */
export const useCount = (from: number, to: number, startS: number, endS: number) => {
  const frame = useCurrentFrame();
  return Math.round(from + (to - from) * prog(frame, startS, endS));
};
