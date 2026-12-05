import { useState, type FormEvent } from 'react';
import { useLoginMutation, useRegisterMutation } from '../../shared/api/auth/authApi';
import { getApiErrorMessage } from '../../shared/helpers/errors';
import Logo from '../../components/Logo/Logo';
import styles from './Auth.module.css';

const GENDERS = ['', 'Мужской', 'Женский', 'Другой'];

type Tab = 'login' | 'register';

export default function Auth() {
  const [login, { isLoading: loggingIn }] = useLoginMutation();
  const [register, { isLoading: registering }] = useRegisterMutation();

  const [tab, setTab] = useState<Tab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [gender, setGender] = useState('');
  const [error, setError] = useState('');

  const loading = loggingIn || registering;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tab === 'login') {
        await login({ email, password, timezone }).unwrap();
      } else {
        await register({ email, password, name, gender, timezone }).unwrap();
      }
      window.location.assign('/diary');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className={styles.authPage}>
      <Logo size="large" className={styles.authLogo} />

      <div className={styles.authCard}>
        <div className={styles.authCardTitle}>
          {tab === 'login' ? 'Приятно снова встретиться!' : 'Давай знакомиться!'}
        </div>

        <form onSubmit={submit} className={styles.formGroup}>
          {tab === 'register' && (
            <div className={styles.formRow}>
              <div>
                <label>Имя</label>
                <input type="text" className="ym-disable-keys" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ваше имя" />
              </div>
              <div>
                <label>Пол</label>
                <select value={gender} onChange={(e) => setGender(e.target.value)}>
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>{g || 'Не указан'}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label>Почта</label>
            <input
              type="email"
              className="ym-disable-keys"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@mail.com"
              required
              autoFocus
            />
          </div>

          <div>
            <label>Пароль</label>
            <input
              type="password"
              className="ym-disable-keys"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Минимум 6 символов"
              required
              minLength={6}
            />
          </div>

          {error && <p className="error">{error}</p>}

          {tab === 'login' && (
            <div className={styles.authLinksRow}>
              <button type="button" className={styles.authLink} onClick={() => {}}>
                Напомнить пароль?
              </button>
            </div>
          )}

          <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
            {loading ? 'Загрузка...' : tab === 'login' ? 'Войти' : 'Зарегистрироваться'}
          </button>

          <div style={{ textAlign: 'center' }}>
            {tab === 'login' ? (
              <button type="button" className={styles.authLink} onClick={() => setTab('register')}>
                Ещё не знакомы?
              </button>
            ) : (
              <button type="button" className={styles.authLink} onClick={() => setTab('login')}>
                Уже есть аккаунт? Войти
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
