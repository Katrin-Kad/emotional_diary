import { useEffect, useRef, useState } from 'react';
import { IconMenu2, IconUser, IconX } from '@tabler/icons-react';
import { Link, NavLink, useLocation } from 'react-router';
import { nextPageSearch, readNextPage } from '../../../shared/helpers/authRedirect';
import Logo from '../../Logo/Logo';
import { buttonClass } from '../../ui';
import { guestTabs, memberTabs, profile } from '../navigation';
import TabLink from '../TabLink/TabLink';
import styles from '../AppShell.module.css';

export default function AppHeader({ authed }: { authed: boolean }) {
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
