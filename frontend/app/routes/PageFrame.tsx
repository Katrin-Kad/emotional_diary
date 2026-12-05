import type { ReactNode } from 'react';
import Logo from '../components/Logo/Logo';
import styles from './PublicPage.module.css';

export default function PageFrame({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className={styles.page}>
      <Logo size="small" />
      <h1>{title}</h1>
      {children}
    </section>
  );
}
