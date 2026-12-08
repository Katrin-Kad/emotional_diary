import type { CSSProperties } from 'react';
import type { Emotion } from '../../../shared/helpers/emotions';
import { GHOST_MOTION_QUERY, ghostSource } from '../ghostAssets';
import styles from '../Ghost.module.css';

export interface GhostSpriteProps {
  size: number;
  state: 'idle' | 'think' | 'react' | 'breath';
  emotion?: Emotion;
}

const reactionMovement: Partial<Record<Emotion, string>> = {
  гнев: styles.exhale,
  отвращение: styles.shake,
};

export default function GhostSprite({ size, state, emotion }: GhostSpriteProps) {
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
