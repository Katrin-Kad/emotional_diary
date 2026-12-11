import { useId } from 'react';
import styles from '../ui.module.css';

interface Choice {
  value: string;
  label: string;
  disabled?: boolean;
}

export function Segmented({ label, options, value, onChange, className = '' }: {
  label: string;
  options: readonly Choice[];
  value: string;
  className?: string;
  onChange: (value: string) => void;
}) {
  const name = useId();

  return (
    <fieldset className={`${styles.segments} ${className}`}>
      <legend className={styles.hidden}>{label}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input type="radio" name={name} value={option.value} checked={value === option.value}
            disabled={option.disabled} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
