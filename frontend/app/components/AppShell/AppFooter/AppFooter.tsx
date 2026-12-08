import { Link } from 'react-router';
import Logo from '../../Logo/Logo';
import styles from '../AppShell.module.css';

const footerLinks = [
  { to: '/about', label: 'О проекте' },
  { to: '/psy', label: 'Для психологов' },
  { to: '/privacy', label: 'Политика конфиденциальности' },
  { to: '/terms', label: 'Пользовательское соглашение' },
  { to: '/contacts', label: 'Контакты' },
];

export default function AppFooter({ authed }: { authed: boolean }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <Link className={styles.brand} to={authed ? '/diary' : '/'}>
            <Logo size="small" />
          </Link>
          <span>© 2026 Аффекта</span>
        </div>
        <nav className={styles.footerLinks} aria-label="Ссылки в подвале">
          {footerLinks.map(({ to, label }) => <Link key={to} to={to}>{label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
