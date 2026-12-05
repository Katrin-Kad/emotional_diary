import { Link, Navigate } from 'react-router';
import { useAppSelector } from '../shared/store/hooks';
import PageFrame from './PageFrame';
import styles from './PublicPage.module.css';

export default function Home() {
  const authed = useAppSelector((state) => state.auth.authed);

  if (authed) return <Navigate to="/diary" replace />;

  return (
    <PageFrame title="Дневник эмоций">
      <div className={styles.actions}>
        <Link className="btn btn-primary" to="/login">Войти</Link>
        <Link className="btn btn-ghost" to="/signup">Зарегистрироваться</Link>
      </div>
    </PageFrame>
  );
}
