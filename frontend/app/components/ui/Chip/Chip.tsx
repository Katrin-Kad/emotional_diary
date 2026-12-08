import type { ButtonHTMLAttributes } from 'react';
import styles from '../ui.module.css';

export function Chip({ pressed = false, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { pressed?: boolean }) {
  return <button {...props} type="button" className={`${styles.chip} ${className}`} aria-pressed={pressed} />;
}
