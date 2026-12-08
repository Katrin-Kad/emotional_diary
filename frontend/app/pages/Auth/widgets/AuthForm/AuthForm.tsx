import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useLoginMutation, useRegisterMutation } from '../../../../shared/api/auth/authApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { Button } from '../../../../components/ui';
import styles from './AuthForm.module.css';

const GENDERS = ['', 'Мужской', 'Женский', 'Другой'];

interface AuthFormProps {
  isSignup: boolean;
  next: string | null;
  nextSearch: string;
}

export default function AuthForm({ isSignup, next, nextSearch }: AuthFormProps) {
  const [login, { isLoading: loggingIn }] = useLoginMutation();
  const [register, { isLoading: registering }] = useRegisterMutation();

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
      if (!isSignup) {
        await login({ email, password, timezone }).unwrap();
      } else {
        await register({ email, password, name, gender, timezone }).unwrap();
      }
      // Reload so the new session and A/B cookie are read before showing the diary.
      window.location.replace(next ?? '/diary');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <form onSubmit={submit} className={styles.formGroup}>
      {isSignup && (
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

      {!isSignup && (
        <div className={styles.authLinksRow}>
          <button type="button" className={styles.authLink} onClick={() => {}}>
            Напомнить пароль?
          </button>
        </div>
      )}

      <Button className={styles.submit} type="submit" disabled={loading}>
        {loading ? 'Загрузка...' : !isSignup ? 'Войти' : 'Зарегистрироваться'}
      </Button>

      <div style={{ textAlign: 'center' }}>
        {!isSignup ? (
          <Link className={styles.authLink} to={{ pathname: '/signup', search: nextSearch }}>
            Ещё не знакомы?
          </Link>
        ) : (
          <Link className={styles.authLink} to={{ pathname: '/login', search: nextSearch }}>
            Уже есть аккаунт? Войти
          </Link>
        )}
      </div>
    </form>
  );
}
