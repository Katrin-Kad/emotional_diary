import { useEffect, useState } from 'react';
import { Button, Chip } from '../../../../../components/ui';
import {
  useGetGoodEntriesQuery, useLazyGetGoodMemoryQuery, useSaveMoodMutation, type Advice, type MoodValue,
} from '../../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../../shared/helpers/errors';
import type { Emotion } from '../../../../../shared/helpers/emotions';
import AdviceCard from '../../AdviceCard/AdviceCard';
import SaveGoodButton from '../../GoodJar/SaveGoodButton/SaveGoodButton';
import jarStyles from '../../GoodJar/GoodJar.module.css';
import dialogStyles from '../GhostDialog.module.css';
import styles from './DiaryFollowup.module.css';

const MOODS = [
  { value: -1, label: 'Хуже' },
  { value: 0, label: 'Так же' },
  { value: 1, label: 'Легче' },
] as const;

export default function DiaryFollowup({ advice, entryId, emotion, breathing, onStartBreathing, onClose }: {
  advice: Advice | null;
  entryId: number;
  emotion: Emotion;
  breathing: boolean;
  onStartBreathing: () => void;
  onClose: () => void;
}) {
  const [startedAt] = useState(Date.now);
  const [opened, setOpened] = useState(advice?.opened ?? false);
  const [rated, setRated] = useState(Boolean(advice?.rating));
  const [visible, setVisible] = useState(rated);
  const [submitted, setSubmitted] = useState<MoodValue>();
  const [retryValue, setRetryValue] = useState<MoodValue>();
  const [saveMood, save] = useSaveMoodMutation();
  const canRemember = rated && (emotion === 'грусть' || emotion === 'страх' || emotion === 'гнев');
  const { data: jar } = useGetGoodEntriesQuery(undefined, { skip: !canRemember });
  const [loadMemory, memory] = useLazyGetGoodMemoryQuery();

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
        onOpened={() => setOpened(true)} onRated={() => { setRated(true); setVisible(true); }} />}
      {(emotion === 'счастье' || emotion === 'энтузиазм') && <SaveGoodButton entryId={entryId} />}
      {emotion === 'страх' && (
        <Chip className={jarStyles.action} aria-disabled={breathing} onClick={breathing ? undefined : onStartBreathing}>
          <span aria-live="polite">{breathing ? 'Вдох — 4 секунды, выдох — 6 секунд' : 'Подышать вместе'}</span>
        </Chip>
      )}
      {canRemember && Boolean(jar?.count) && !memory.data && (
        <button className={`${dialogStyles.retry} ${styles.memoryLink}`} type="button" disabled={memory.isFetching}
          onClick={() => { void loadMemory(entryId); }}>Вспомнить хороший момент</button>
      )}
      {memory.isError && <p className={dialogStyles.error} role="alert">{getApiErrorMessage(memory.error)}</p>}
      {memory.data?.quote && (
        <blockquote className={`${jarStyles.quote} ym-hide-content`}>Из твоей копилки: «{memory.data.quote}»</blockquote>
      )}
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
                <button className={`${dialogStyles.retry} ${styles.moodSkip}`} type="button"
                  disabled={save.isLoading} onClick={() => submit(null)}>Пропустить</button>
              </div>
              {retryValue !== undefined && <>
                <p className={dialogStyles.error} role="alert">Не получилось сохранить, попробуй ещё раз</p>
                <button className={dialogStyles.retry} type="button" onClick={() => submit(retryValue)}>Повторить</button>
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
