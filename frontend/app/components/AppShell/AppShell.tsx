import { useEffect, useRef, useState } from 'react';
import { IconBook, IconBook2, IconChartBar, IconFileText, IconMenu2, IconUser, IconX } from '@tabler/icons-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { nextPageSearch, readNextPage } from '../../shared/helpers/authRedirect';
import { ym } from '../../shared/helpers/ym';
import { useAppSelector } from '../../shared/store/hooks';
import Logo from '../Logo/Logo';
import { buttonClass } from '../ui';
import styles from './AppShell.module.css';

const profile = { to: '/profile', label: 'Профиль', Icon: IconUser };

const memberTabs = [
  { to: '/diary', label: 'Дневник', Icon: IconBook, goal: 'tab_diary' },
  { to: '/analytics', label: 'Аналитика', Icon: IconChartBar, goal: 'tab_stats' },
  { to: '/articles', label: 'Статьи', Icon: IconFileText },
];

const guestTabs = [
  { to: '/articles', label: 'Статьи', Icon: IconFileText },
  { to: '/', label: 'Как это работает', Icon: IconBook2 },
  { to: '/psy', label: 'Для психологов', Icon: IconUser },
];

const footerLinks = [
  { to: '/about', label: 'О проекте' },
  { to: '/psy', label: 'Для психологов' },
  { to: '/privacy', label: 'Политика конфиденциальности' },
  { to: '/terms', label: 'Пользовательское соглашение' },
  { to: '/contacts', label: 'Контакты' },
];

type Tab = (typeof memberTabs)[number] | (typeof guestTabs)[number];

function TabLink({ tab: { to, label, Icon, goal }, onClick }: { tab: Tab & { goal?: string }; onClick?: () => void }) {
  return (
    <NavLink to={to} end={to === '/'} onClick={() => {
      if (goal) ym('reachGoal', goal);
      onClick?.();
    }}>
      <Icon size={18} aria-hidden="true" />
      {label}
    </NavLink>
  );
}

function Header({ authed }: { authed: boolean }) {
  const { key, pathname, search } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [authed, key]);

  const next = pathname === '/login' || pathname === '/signup' ? readNextPage(search) : null;
  const authSearch = next ? nextPageSearch(next) : '';
  const menuLabel = menuOpen ? 'Закрыть меню' : 'Открыть меню';
  const MenuIcon = menuOpen ? IconX : IconMenu2;

  return (
    <header className={styles.header} onKeyDown={(event) => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }}>
      <div className={styles.headerInner}>
        <Link className={styles.brand} to={authed ? '/diary' : '/'} onClick={() => setMenuOpen(false)}>
          <Logo size="small" />
        </Link>
        {!authed && (
          <button
            ref={menuButton}
            className={styles.menuButton}
            type="button"
            aria-label={menuLabel}
            aria-expanded={menuOpen}
            aria-controls="header-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MenuIcon size={21} aria-hidden="true" />
          </button>
        )}
        <div id="header-navigation" className={styles.navigation} data-expanded={!authed && menuOpen}>
          <nav aria-label="Основная навигация" className={styles.navTabs}>
            {(authed ? memberTabs : guestTabs).map((tab) => (
              <TabLink key={tab.to} tab={tab} onClick={() => setMenuOpen(false)} />
            ))}
          </nav>
          {authed ? (
            <div className={styles.headerRight}>
              <NavLink to={profile.to} className={styles.profileLink} aria-label={profile.label}>
                <IconUser size={20} aria-hidden="true" />
              </NavLink>
            </div>
          ) : (
            <div className={styles.headerRight}>
              <Link className={buttonClass('secondary')} to={{ pathname: '/login', search: authSearch }}>Войти</Link>
              <Link className={buttonClass('primary')} to={{ pathname: '/signup', search: authSearch }}>Начать бесплатно</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function Footer({ authed }: { authed: boolean }) {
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

export default function AppShell() {
  const authed = useAppSelector((state) => state.auth.authed) === true;
  const { pathname } = useLocation();
  const memberContent = pathname === '/diary' ? `${styles.memberContent} ${styles.diaryContent}` : styles.memberContent;

  return (
    <div className={authed ? styles.memberShell : styles.shell}>
      <Header authed={authed} />
      <main className={authed ? memberContent : styles.content}>
        <Outlet />
      </main>
      <Footer authed={authed} />
      {authed && (
        <nav aria-label="Вкладки" className={styles.tabBar}>
          {[...memberTabs, profile].map((tab) => <TabLink key={tab.to} tab={tab} />)}
        </nav>
      )}
    </div>
  );
}
