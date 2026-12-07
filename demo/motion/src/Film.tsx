import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { FPS, scenes } from './lib';
import { Wipe } from './ui';
import { Cold, Logo } from './scenes/Opening';
import { Audit, Evidence, Panel, Score, Subtasks } from './scenes/Product';
import { Confirm, Mcp, Outro, Rovo } from './scenes/Agent';

const COMPONENTS: Record<string, React.FC> = {
  cold: Cold,
  logo: Logo,
  panel: Panel,
  score: Score,
  evidence: Evidence,
  subtasks: Subtasks,
  audit: Audit,
  rovo: Rovo,
  confirm: Confirm,
  mcp: Mcp,
  outro: Outro,
};

const WIPE = 16;

/** Narration windows in absolute frames, used to duck the music under the voice. */
const VOICE = scenes.flatMap((sc) =>
  sc.sentences.map((s) => [sc.startFrame + Math.round(s.start * FPS), sc.startFrame + Math.round(s.end * FPS)] as const),
);

const musicVolume = (f: number) => {
  const ramp = 9;
  let duck = 0;
  for (const [a, b] of VOICE) {
    const d = f < a ? a - f : f > b ? f - b : 0;
    duck = Math.max(duck, 1 - Math.min(1, d / ramp));
  }
  const fadeIn = interpolate(f, [0, 20], [0, 1], { extrapolateRight: 'clamp' });
  return 0.62 * fadeIn * (1 - 0.5 * duck);
};

export const Film: React.FC = () => (
  <AbsoluteFill style={{ background: '#0D0D0C' }}>
    {scenes.map((sc) => {
      const C = COMPONENTS[sc.id];
      return (
        <Sequence key={sc.id} from={sc.startFrame} durationInFrames={sc.frames} name={sc.id}>
          <C />
          {sc.sentences.map((s, i) => (
            <Sequence key={i} from={Math.round(s.start * FPS)} durationInFrames={Math.ceil(s.duration * FPS) + 6} name={`vo ${i}`} layout="none">
              <Audio src={staticFile(s.file)} volume={1} />
            </Sequence>
          ))}
        </Sequence>
      );
    })}
    {scenes.slice(2).map((sc) => (
      <Sequence key={`wipe-${sc.id}`} from={sc.startFrame - WIPE / 2} durationInFrames={WIPE + 1} name={`wipe → ${sc.id}`}>
        <Wipe dur={WIPE} />
        <Audio src={staticFile('sfx/whoosh.wav')} volume={0.42} />
      </Sequence>
    ))}
    <Audio src={staticFile('sfx/music.wav')} volume={musicVolume} />
  </AbsoluteFill>
);
