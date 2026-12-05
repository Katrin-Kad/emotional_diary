import { useEffect, useState, type CSSProperties } from 'react';
import type { Emotion } from '../../shared/helpers/emotions';
import { GHOST_MOTION_QUERY, ghostSource } from './ghostAssets';
import styles from './Ghost.module.css';

type GhostState = 'idle' | 'think' | 'react' | 'breath';

interface GhostProps {
  size: number;
  state: GhostState;
  emotion?: Emotion;
  reactionId?: number;
}

const reactionMovement: Partial<Record<Emotion, string>> = {
  гнев: styles.exhale,
  отвращение: styles.shake,
};

function GhostSprite({ size, state, emotion }: GhostProps) {
  const reaction = state === 'react' ? emotion : undefined;
  const poster = ghostSource(reaction, false);
  const animated = state === 'idle' || state === 'react' ? ghostSource(reaction, true) : poster;
  const movement = reaction ? reactionMovement[reaction] : styles[state];

  return (
    <div
      className={styles.ghost}
      style={{ '--ghost-size': `${size}px` } as CSSProperties}
      data-ghost-state={state}
    >
      <picture className={`${styles.picture} ${movement ?? ''}`}>
        {animated !== poster && <source media={GHOST_MOTION_QUERY} srcSet={animated} />}
        <img src={poster} alt="" width={400} height={400} />
      </picture>
    </div>
  );
}

function Reaction({ size, emotion }: { size: number; emotion: Emotion }) {
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFinished(true), 6500);
    return () => clearTimeout(timer);
  }, []);

  return <GhostSprite size={size} state={finished ? 'idle' : 'react'} emotion={emotion} />;
}

export default function Ghost({ size, state, emotion, reactionId }: GhostProps) {
  if (state === 'react') {
    if (!emotion) return <GhostSprite size={size} state="idle" />;
    return <Reaction key={`${emotion}:${reactionId}`} size={size} emotion={emotion} />;
  }

  return <GhostSprite size={size} state={state} />;
}
