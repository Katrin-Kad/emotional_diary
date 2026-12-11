import { IconChevronDown } from '@tabler/icons-react';
import type { SelectHTMLAttributes } from 'react';
import styles from './Select.module.css';

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={className ? styles.select + ' ' + className : styles.select}>
      <select className={styles.control} {...props}>{children}</select>
      <IconChevronDown className={styles.chevron} size={18} aria-hidden="true" focusable="false" />
    </span>
  );
}
