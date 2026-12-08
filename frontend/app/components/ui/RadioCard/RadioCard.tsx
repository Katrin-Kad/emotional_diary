import type { InputHTMLAttributes, ReactNode } from 'react';
import styles from '../ui.module.css';

export function RadioCard({ label, description, ...props }: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  description?: ReactNode;
}) {
  return (
    <label className={styles.radioCard}>
      <input {...props} type="radio" />
      <span className={styles.radioBody}>
        <strong>{label}</strong>
        {description && <span className={styles.description}>{description}</span>}
      </span>
    </label>
  );
}
