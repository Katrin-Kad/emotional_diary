import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAppDispatch } from '../../shared/store/hooks';
import { setSession } from '../../shared/store/auth/authSlice';
import { useLogoutMutation } from '../../shared/api/auth/authApi';
import { resetTheme } from '../../shared/helpers/theme';
import Logo from '../Logo/Logo';
import { ym } from '../../shared/helpers/ym';
import styles from './AppShell.module.css';

export default function AppShell() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [logout] = useLogoutMutation();

  useEffect(() => {
    ym('hit', location.pathname);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout().catch(() => {});
    resetTheme();
    dispatch(setSession(null));
    navigate('/login');
  };

  return (
    <div>
      <header className={styles.appHeader}>
        <div className={styles.appHeaderInner}>
          <Logo size="small" className={styles.appLogo} />
          <nav className={styles.navTabs}>
            <NavLink
              to="/diary"
              className={({ isActive }) => `${styles.navTab} ${isActive ? styles.active : ''}`}
              onClick={() => ym('reachGoal', 'tab_diary')}
            >
              Дневник эмоций
            </NavLink>
            <NavLink
              to="/analytics"
              className={({ isActive }) => `${styles.navTab} ${isActive ? styles.active : ''}`}
              onClick={() => ym('reachGoal', 'tab_stats')}
            >
              Аналитика
            </NavLink>
          </nav>
          <div className={styles.headerRight}>
            <button className="btn btn-ghost" onClick={handleLogout}>Выйти</button>
          </div>
        </div>
      </header>

      <main className={styles.app}>
        <Outlet />
      </main>

      <footer className={styles.appFooter}>
        <div className={styles.footerLeft}>
          <span>©2026 Аффекта</span>
          <a href="#">О нас</a>
          <a href="#">Контакты</a>
        </div>
        <div className={styles.footerSocial}>
          <a href="#" className={styles.socialIcon} title="ВКонтакте">
            <img src="/assets/vk.svg" alt="ВКонтакте" />
          </a>
          <a href="#" className={styles.socialIcon} title="Telegram">
            <img src="/assets/telegram.svg" alt="Telegram" />
          </a>
          <a href="#" className={styles.socialIcon} title="Twitter">
            <img src="/assets/twitter.svg" alt="Twitter" />
          </a>
        </div>
      </footer>
    </div>
  );
}
