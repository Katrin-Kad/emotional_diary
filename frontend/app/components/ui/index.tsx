import { useId, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type InputHTMLAttributes, type MouseEventHandler, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { getEmotion, type Emotion } from '../../shared/helpers/emotions';
import styles from './ui.module.css';

type ButtonVariant = 'primary' | 'secondary' | 'small';

export function buttonClass(variant: ButtonVariant) {
  return `${styles.button} ${styles[variant]}`;
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button {...props} type={type} className={`${buttonClass(variant)} ${className}`} />;
}

export function Chip({ pressed = false, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { pressed?: boolean }) {
  return <button {...props} type="button" className={`${styles.chip} ${className}`} aria-pressed={pressed} />;
}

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

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`${styles.card} ${className}`} />;
}

type FieldProps = { label: string; error?: string } & (
  | ({ as?: 'input' } & InputHTMLAttributes<HTMLInputElement>)
  | ({ as: 'textarea' } & TextareaHTMLAttributes<HTMLTextAreaElement>)
);

export function TextField({ label, error, id, ...field }: FieldProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  const errorId = `${fieldId}-error`;
  const describedBy = [field['aria-describedby'], error ? errorId : undefined].filter(Boolean).join(' ');
  const shared = {
    id: fieldId,
    className: ['ym-disable-keys', field.className].filter(Boolean).join(' '),
    'aria-invalid': error ? true : field['aria-invalid'],
    'aria-describedby': describedBy || undefined,
  };

  let input;
  if (field.as === 'textarea') {
    const { as: Field, ...props } = field;
    input = <Field {...props} {...shared} />;
  } else {
    const { as: Field = 'input', ...props } = field;
    input = <Field {...props} {...shared} />;
  }

  return (
    <div className={styles.field}>
      <label htmlFor={fieldId}>{label}</label>
      {input}
      {error && <span id={errorId} className="error">{error}</span>}
    </div>
  );
}

interface Choice {
  value: string;
  label: string;
  disabled?: boolean;
}

export function Segmented({ label, options, value, onChange }: {
  label: string;
  options: readonly Choice[];
  value: string;
  onChange: (value: string) => void;
}) {
  const name = useId();

  return (
    <fieldset className={styles.segments}>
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

export function Bubble({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`${styles.bubble} ${className}`} />;
}
