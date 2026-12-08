import { useEffect, useState } from 'react';
import { Button, Chip } from '../../../../components/ui';
import { useSaveMoodMutation, type Advice, type MoodValue } from '../../../../shared/api/entries/entriesApi';
import AdviceCard from '../AdviceCard/AdviceCard';
import styles from './GhostDialog.module.css';

const MOODS = [
  { value: -1, label: 'Хуже' },
  { value: 0, label: 'Так же' },
  { value: 1, label: 'Легче' },
] as const;

export default function DiaryFollowup({ advice, entryId, onClose }: {
  advice: Advice | null;
  entryId: number;
  onClose: () => void;
}) {
  const [startedAt] = useState(Date.now);
  const [opened, setOpened] = useState(advice?.opened ?? false);
  const [visible, setVisible] = useState(Boolean(advice?.rating));
  const [submitted, setSubmitted] = useState<MoodValue>();
  const [retryValue, setRetryValue] = useState<MoodValue>();
  const [saveMood, save] = useSaveMoodMutation();

  useEffect(() => {
    if (visible) return;
    const delay = opened ? 4200 : 2400;
    const timer = setTimeout(() => setVisible(true), Math.max(0, delay - (Date.now() - startedAt)));
    return () => clearTimeout(timer);
  }, [opened, startedAt, visible]);

  async function submit(value: MoodValue) {
    if (save.isLoading) return;
    setRetryValue(undefined);
    try {
      const result = await saveMood({ id: entryId, value }).unwrap();
      setSubmitted(result.value);
    } catch {
      setRetryValue(value);
    }
  }

  return (
    <>
      {advice && <AdviceCard advice={advice} entryId={entryId}
        onOpened={() => setOpened(true)} onRated={() => setVisible(true)} />}
      {visible && (
        <section className={submitted === undefined ? styles.mood : `${styles.mood} ${styles.moodResult}`}
          aria-label="Как ты сейчас?">
          {submitted === undefined ? (
            <>
              <h3>Как ты сейчас?</h3>
              <div className={styles.moodChoices}>
                {MOODS.map(({ value, label }) => (
                  <Chip key={value} onClick={() => submit(value)} disabled={save.isLoading}>{label}</Chip>
                ))}
                <button className={`${styles.retry} ${styles.moodSkip}`} type="button"
                  disabled={save.isLoading} onClick={() => submit(null)}>Пропустить</button>
              </div>
              {retryValue !== undefined && <>
                <p className={styles.error} role="alert">Не получилось сохранить, попробуй ещё раз</p>
                <button className={styles.retry} type="button" onClick={() => submit(retryValue)}>Повторить</button>
              </>}
            </>
          ) : (
            <>
              <p role="status">{submitted === null ? 'Хорошо. Запись сохранена.' : 'Спасибо, это помогает понять, что правда помогает.'}</p>
              <Button variant="small" onClick={onClose}>Закрыть</Button>
            </>
          )}
        </section>
      )}
    </>
  );
}
