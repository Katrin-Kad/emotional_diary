import type { HTMLAttributes } from 'react';
import styles from '../ui.module.css';

export function Bubble({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`${styles.bubble} ${className}`} />;
}
