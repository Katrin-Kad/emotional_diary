import { useLocation, useMatch } from 'react-router';
import { nextPageSearch, readNextPage } from '../../shared/helpers/authRedirect';
import AuthForm from './widgets/AuthForm/AuthForm';
import styles from './widgets/AuthForm/AuthForm.module.css';

export default function Auth() {
  const isSignup = useMatch('/signup') !== null;
  const { search } = useLocation();
  const next = readNextPage(search);
  const nextSearch = next ? nextPageSearch(next) : '';

  return (
    <div className={styles.authPage}>
      <div className={styles.authCard}>
        <div className={styles.authCardTitle}>
          {!isSignup ? 'Приятно снова встретиться!' : 'Давай знакомиться!'}
        </div>

        <AuthForm isSignup={isSignup} next={next} nextSearch={nextSearch} />
      </div>
    </div>
  );
}
