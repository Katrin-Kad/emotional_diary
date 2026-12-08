import type { CSSProperties, MouseEventHandler } from 'react';
import { getEmotion, type Emotion } from '../../../shared/helpers/emotions';
import styles from '../ui.module.css';

export function EmotionChip({ emotion, inferred = false, selected = false, onClick }: {
  emotion: Emotion;
  inferred?: boolean;
  selected?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}) {
  const { label, color, ink } = getEmotion(emotion);
  const props = {
    className: styles.emotion,
    style: { '--chip-color': color, '--chip-ink': ink } as CSSProperties,
    'data-inferred': inferred,
    'data-selected': selected,
  };
  const content = <><span className={styles.emotionDot} aria-hidden="true" />{label}{inferred && <span className={styles.hidden}> — как определила система</span>}</>;

  if (onClick) return <button {...props} type="button" aria-pressed={selected} onClick={onClick}>{content}</button>;
  return <span {...props}>{content}</span>;
}
