import { useState } from 'react';
import { Button, Card, EmotionChip } from '../../../../components/ui';
import { useConfirmEntryMutation, type Entry } from '../../../../shared/api/entries/entriesApi';
import { EMOTIONS } from '../../../../shared/helpers/emotions';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import styles from './EntryEmotionForm.module.css';
import cardStyles from '../EntryCard.module.css';

interface EntryEmotionFormProps {
  entry: Entry;
  onSaved: () => void;
}

export default function EntryEmotionForm({ entry, onSaved }: EntryEmotionFormProps) {
  const [picked, setPicked] = useState(entry.emotion);
  const [error, setError] = useState('');
  const [confirmEntry, confirmation] = useConfirmEntryMutation();

  async function saveEmotion() {
    if (!picked || confirmation.isLoading) return;
    setError('');
    try {
      await confirmEntry({ id: entry.id, emotion: picked, confirm: 'own' }).unwrap();
      onSaved();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    }
  }

  return (
    <>
      <Card className={cardStyles.record}>
        <h2>Уточнить эмоцию</h2>
        <div className={styles.refineChoices}>
          {EMOTIONS.map(({ id }) => (
            <EmotionChip key={id} emotion={id} selected={picked === id} onClick={() => setPicked(id)} />
          ))}
        </div>
        <Button className={styles.action} onClick={saveEmotion} disabled={!picked || confirmation.isLoading}>
          Сохранить эмоцию
        </Button>
      </Card>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
