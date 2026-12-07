import React from 'react';
import { Composition, Still } from 'remotion';
import { Film } from './Film';
import { Thumbnail } from './Thumbnail';
import timeline from './timeline.json';

export const Root: React.FC = () => (
  <>
    <Composition id="Film" component={Film} durationInFrames={timeline.frames} fps={timeline.fps} width={1920} height={1080} />
    <Still id="Thumbnail" component={Thumbnail} width={1500} height={1000} />
  </>
);
