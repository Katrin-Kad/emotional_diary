import type { ReactNode } from 'react';
import styles from './PublicPage.module.css';

export default function PageFrame({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className={styles.page}>
      <h1>{title}</h1>
      {children}
    </section>
  );
}
