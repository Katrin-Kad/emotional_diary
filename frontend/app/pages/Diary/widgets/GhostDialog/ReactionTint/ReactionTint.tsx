import { useEffect, useState, type CSSProperties } from 'react';
import { getEmotion, type Emotion } from '../../../../../shared/helpers/emotions';
import styles from './ReactionTint.module.css';

const TINT_DURATION = 6500;

export default function ReactionTint({ emotion, x, y, startedAt }: {
  emotion: Emotion;
  x: number;
  y: number;
  startedAt: number;
}) {
  const [offset] = useState(() => Date.now() - startedAt);
  const [finished, setFinished] = useState(offset >= TINT_DURATION);

  useEffect(() => {
    const timer = setTimeout(() => setFinished(true), Math.max(0, TINT_DURATION - (Date.now() - startedAt)));
    return () => clearTimeout(timer);
  }, [startedAt]);

  if (finished) return null;
  const { color } = getEmotion(emotion);
  return (
    <div aria-hidden="true" data-diary-tint="" className={styles.tint} style={{
      '--reaction-color': color,
      '--reaction-floor': emotion === 'гнев' ? getEmotion('грусть').color : color,
      '--reaction-x': `${x}px`,
      '--reaction-y': `${y}px`,
      '--reaction-offset': `${offset}ms`,
    } as CSSProperties} />
  );
}
