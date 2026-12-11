import { useState, type FormEvent } from 'react';
import { Button, Card } from '../../../../components/ui';
import { useChangePasswordMutation, usePatchSettingsMutation, type Gender } from '../../../../shared/api/profile/profileApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import styles from '../Profile.module.css';

const genders = ['Мужской', 'Женский', 'Другой'] as const;

export default function AccountSettings({ email, gender }: { email: string; gender: Gender }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNext] = useState('');
  const [change, status] = useChangePasswordMutation();
  const [patch, patchStatus] = usePatchSettingsMutation();

  function close() {
    setOpen(false);
    setCurrent('');
    setNext('');
    status.reset();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await change({ currentPassword, newPassword }).unwrap();
      close();
      setSaved(true);
    } catch { /* Отображаем ошибку мутации внутри формы. */ }
  }

  return (
    <Card className={styles.panel}>
      <h2>Аккаунт</h2>
      <p className="ym-hide-content">Почта <strong>{email}</strong></p>
      <label className={styles.field}>
        Пол для обращения призрака
        <select value={gender ?? ''} disabled={patchStatus.isLoading} onChange={(event) => {
          const value = genders.find((item) => item === event.target.value) ?? null;
          void patch({ gender: value });
        }}>
          <option value="">Не указан</option>
          {genders.map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      {patchStatus.isError && <p className={styles.error} role="alert">Не удалось сохранить обращение.</p>}
      {open ? (
        <form className={styles.form} onSubmit={submit}>
          <label className={styles.field}>Старый пароль
            <input className="ym-disable-keys" autoComplete="current-password" type="password" value={currentPassword}
              required onChange={(event) => setCurrent(event.target.value)} />
          </label>
          <label className={styles.field}>Новый пароль
            <input className="ym-disable-keys" autoComplete="new-password" type="password" value={newPassword}
              required minLength={6} onChange={(event) => setNext(event.target.value)} />
          </label>
          {status.isError && <p className={styles.error} role="alert">{getApiErrorMessage(status.error)}</p>}
          <div className={styles.controls}>
            <Button type="submit" disabled={status.isLoading}>Сохранить пароль</Button>
            <Button type="button" variant="secondary" disabled={status.isLoading} onClick={close}>Отмена</Button>
          </div>
        </form>
      ) : (
        <div className={styles.controls}>
          <span>Пароль</span>
          <Button type="button" variant="secondary" onClick={() => { setOpen(true); setSaved(false); }}>Сменить пароль</Button>
        </div>
      )}
      {saved && <p role="status">Пароль изменён.</p>}
    </Card>
  );
}
