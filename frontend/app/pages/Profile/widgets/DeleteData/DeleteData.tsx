import { useState, type FormEvent } from 'react';
import { Button, Card } from '../../../../components/ui';
import { useDeleteAccountMutation, useDeleteEntriesMutation } from '../../../../shared/api/profile/profileApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import shared from '../Profile.module.css';
import styles from './DeleteData.module.css';

export default function DeleteData({ onAccountDeleted }: { onAccountDeleted: () => Promise<void> }) {
  const [pending, setPending] = useState<'entries' | 'account'>();
  const [password, setPassword] = useState('');
  const [removed, setRemoved] = useState(false);
  const [deleteEntries, entries] = useDeleteEntriesMutation();
  const [deleteAccount, account] = useDeleteAccountMutation();

  function reset() {
    setPending(undefined);
    setPassword('');
    entries.reset();
    account.reset();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      if (pending === 'account') {
        await deleteAccount({ password }).unwrap();
        await onAccountDeleted();
      } else if (pending === 'entries') {
        await deleteEntries().unwrap();
        reset();
        setRemoved(true);
      }
    } catch { /* Ошибка отображается внутри подтверждения. */ }
  }

  const result = pending === 'account' ? account : entries;
  return (
    <Card className={`${shared.panel} ${styles.panel}`}>
      <h2>Удаление</h2>
      <p className={shared.muted}>Записи удаляются насовсем, восстановить их нельзя.</p>
      {pending ? (
        <form className={shared.form} onSubmit={submit}>
          <p>{pending === 'account' ? 'Удалить аккаунт и все его записи?' : 'Удалить все записи?'}</p>
          {pending === 'account' && (
            <label className={shared.field}>Пароль для удаления аккаунта
              <input required type="password" autoComplete="current-password" className="ym-disable-keys"
                value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
          )}
          {result.isError && <p className={shared.error} role="alert">{getApiErrorMessage(result.error)}</p>}
          <div className={shared.controls}>
            <Button type="submit" className={styles.danger} variant="secondary" disabled={result.isLoading}>
              {pending === 'account' ? 'Подтвердить удаление аккаунта' : 'Подтвердить удаление записей'}
            </Button>
            <Button type="button" variant="secondary" onClick={reset} disabled={result.isLoading}>Отмена</Button>
          </div>
        </form>
      ) : (
        <div className={shared.controls}>
          <Button type="button" variant="secondary" className={styles.danger}
            onClick={() => { setRemoved(false); setPending('entries'); }}>Удалить все записи</Button>
          <Button type="button" variant="secondary" className={styles.danger}
            onClick={() => { setRemoved(false); setPending('account'); }}>Удалить аккаунт</Button>
        </div>
      )}
      {removed && <p role="status">Все записи удалены.</p>}
    </Card>
  );
}
