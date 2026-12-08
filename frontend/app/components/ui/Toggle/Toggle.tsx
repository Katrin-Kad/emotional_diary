import styles from '../ui.module.css';

export function Toggle({ label, checked, onChange, disabled }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={styles.toggle}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled}
        onChange={(event) => onChange(event.target.checked)} />
      <span className={styles.track} aria-hidden="true" />
      {label}
    </label>
  );
}
