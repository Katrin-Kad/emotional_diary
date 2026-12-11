import { IconKey, IconMail, IconUser } from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { Button, Card, Select } from '../../../../components/ui';
import { genderOptions, parseGender, useChangePasswordMutation, usePatchSettingsMutation, type Gender } from '../../../../shared/api/profile/profileApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import styles from '../Profile.module.css';
import layout from './AccountSettings.module.css';

export default function AccountSettings({ email, gender }: { email: string; gender: Gender }) {
  const [editor, setEditor] = useState<'password' | 'gender'>();
  const [saved, setSaved] = useState(false);
  const [suggestedGender, setSuggestedGender] = useState<Gender>(null);
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNext] = useState('');
  const [change, status] = useChangePasswordMutation();
  const [patch, patchStatus] = usePatchSettingsMutation();

  function close() {
    setEditor(undefined);
    setCurrent('');
    setNext('');
    status.reset();
    patchStatus.reset();
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    try {
      await change({ currentPassword, newPassword }).unwrap();
      close();
      setSaved(true);
    } catch { /* Отображаем ошибку мутации внутри формы. */ }
  }

  async function submitGender(event: FormEvent) {
    event.preventDefault();
    try {
      await patch({ gender: suggestedGender }).unwrap();
      close();
    } catch { /* Отображаем ошибку мутации внутри формы. */ }
  }

  return (
    <Card className={styles.panel}>
      <h2>Аккаунт</h2>
      <div className={layout.details}>
        <div className={layout.row}>
          <div className={layout.item}>
            <IconMail size={18} stroke={1.8} aria-hidden="true" />
            <div>
              <p>Почта</p>
              <p className={layout.secondary + ' ym-hide-content'}>{email}</p>
            </div>
          </div>
        </div>

        <div className={layout.row}>
          <div className={layout.item}>
            <IconKey size={18} stroke={1.8} aria-hidden="true" />
            <p>Пароль</p>
          </div>
          {editor !== 'password' && (
            <button type="button" className={layout.action} aria-label="Сменить пароль"
              disabled={patchStatus.isLoading} onClick={() => { close(); setEditor('password'); setSaved(false); }}>
              Сменить
            </button>
          )}
        </div>
        {editor === 'password' && (
          <form className={styles.form + ' ' + layout.editor} onSubmit={submitPassword}>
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
        )}
        {saved && <p className={layout.status} role="status">Пароль изменён.</p>}

        <div className={layout.row}>
          <div className={layout.item}>
            <IconUser size={18} stroke={1.8} aria-hidden="true" />
            <div>
              <p>Пол</p>
              <p className={layout.secondary + ' ym-hide-content'}>{gender ?? 'Не указан'}</p>
            </div>
          </div>
          {editor !== 'gender' && (
            <button type="button" className={layout.action} aria-label="Сменить пол"
              disabled={status.isLoading} onClick={() => { close(); setSuggestedGender(gender); setEditor('gender'); }}>
              Сменить
            </button>
          )}
        </div>
        {editor === 'gender' && (
          <form className={styles.form + ' ' + layout.editor} onSubmit={submitGender}>
            <Select className={layout.genderSelect} aria-label="Пол для обращения призрака"
              value={suggestedGender ?? ''} disabled={patchStatus.isLoading}
              onChange={(event) => setSuggestedGender(parseGender(event.target.value))}>
              <option value="">Не указан</option>
              {genderOptions.map((value) => <option key={value}>{value}</option>)}
            </Select>
            {patchStatus.isError && <p className={styles.error} role="alert">Не удалось сохранить обращение.</p>}
            <div className={styles.controls}>
              <Button type="submit" disabled={patchStatus.isLoading}>Сохранить</Button>
              <Button type="button" variant="secondary" disabled={patchStatus.isLoading} onClick={close}>Отмена</Button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
