import type { ButtonHTMLAttributes } from 'react';
import styles from '../ui.module.css';

type ButtonVariant = 'primary' | 'secondary' | 'small';

export function buttonClass(variant: ButtonVariant) {
  return `${styles.button} ${styles[variant]}`;
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button {...props} type={type} className={`${buttonClass(variant)} ${className}`} />;
}
