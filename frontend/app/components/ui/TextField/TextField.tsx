import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import styles from '../ui.module.css';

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
