import { Link, Navigate } from 'react-router';
import { useAppSelector } from '../../shared/store/hooks';
import { buttonClass } from '../../components/ui';
import PageFrame from '../../components/PageFrame/PageFrame';
import styles from './widgets/HomeActions.module.css';
import SessionPending from '../../components/SessionPending/SessionPending';

export default function Home() {
  const authed = useAppSelector((state) => state.auth.authed);

  if (authed === null) return <SessionPending />;
  if (authed) return <Navigate to="/diary" replace />;

  return (
    <PageFrame title="Дневник эмоций">
      <div className={styles.actions}>
        <Link className={buttonClass('primary')} to="/signup">Начать бесплатно</Link>
      </div>
    </PageFrame>
  );
}
