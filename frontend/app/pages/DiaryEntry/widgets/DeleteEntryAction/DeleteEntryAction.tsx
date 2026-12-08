import { useEffect, useRef, useState } from 'react';
import { Button, Card, buttonClass } from '../../../../components/ui';
import { useDeleteEntryMutation, type Entry } from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import styles from './DeleteEntryAction.module.css';
import cardStyles from '../EntryCard.module.css';

interface DeleteEntryActionProps {
  entryId: Entry['id'];
  onDeleted: () => void;
}

export default function DeleteEntryAction({ entryId, onDeleted }: DeleteEntryActionProps) {
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);
  const [error, setError] = useState('');
  const [deleteEntry, deletion] = useDeleteEntryMutation();
  const cancelDeletionButton = useRef<HTMLButtonElement>(null);
  const showDeletionButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (confirmingDeletion) cancelDeletionButton.current?.focus();
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      showDeletionButton.current?.focus();
    }
  }, [confirmingDeletion]);

  async function removeEntry() {
    if (!confirmingDeletion || deletion.isLoading) return;
    setError('');
    try {
      await deleteEntry(entryId).unwrap();
      onDeleted();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    }
  }

  function cancelDeletion() {
    restoreFocus.current = true;
    setError('');
    setConfirmingDeletion(false);
  }

  return (
    <>
      {confirmingDeletion ? (
        <Card className={cardStyles.record} role="group" aria-labelledby="delete-entry-question"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !deletion.isLoading) cancelDeletion();
          }}>
          <h2 id="delete-entry-question">Удалить запись?</h2>
          <div className={styles.controls}>
            <Button variant="secondary" onClick={removeEntry} disabled={deletion.isLoading}>Да</Button>
            <button ref={cancelDeletionButton} type="button" className={buttonClass('secondary')}
              onClick={cancelDeletion} disabled={deletion.isLoading}>Отмена</button>
          </div>
        </Card>
      ) : (
        <button ref={showDeletionButton} type="button" className={`${buttonClass('secondary')} ${styles.action} ${styles.delete}`}
          onClick={() => setConfirmingDeletion(true)}>Удалить запись</button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
