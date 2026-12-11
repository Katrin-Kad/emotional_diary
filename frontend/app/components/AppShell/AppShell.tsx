import { Outlet, useLocation } from 'react-router';
import { useAppSelector } from '../../shared/store/hooks';
import AppFooter from './AppFooter/AppFooter';
import AppHeader from './AppHeader/AppHeader';
import { memberTabs, profile } from './navigation';
import TabLink from './TabLink/TabLink';
import styles from './AppShell.module.css';

export default function AppShell() {
  const authed = useAppSelector((state) => state.auth.authed) === true;
  const { pathname } = useLocation();
  const wideContent = ['/diary', '/analytics', '/profile'].includes(pathname);
  const memberContent = wideContent ? `${styles.memberContent} ${styles.wideMemberContent}` : styles.memberContent;

  return (
    <div className={authed ? styles.memberShell : styles.shell}>
      <AppHeader authed={authed} />
      <main className={authed ? memberContent : styles.content}>
        <Outlet />
      </main>
      <AppFooter authed={authed} />
      {authed && (
        <nav aria-label="Вкладки" className={styles.tabBar}>
          {[...memberTabs, profile].map((tab) => <TabLink key={tab.to} tab={tab} />)}
        </nav>
      )}
    </div>
  );
}
