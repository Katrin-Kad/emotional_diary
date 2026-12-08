import {
  IconArrowLeft, IconWind, IconWalk, IconRun, IconHeart, IconList, IconBrain,
  IconPencil, IconCheckbox, IconMessage, IconUsers, IconHandStop,
  IconNotebook, IconStar, IconEye, IconMusic,
} from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Card, EmotionChip, buttonClass } from '../../../../components/ui';
import { useGetStrategiesQuery } from '../../../../shared/api/strategies/strategiesApi';
import { EMOTIONS, getEmotion } from '../../../../shared/helpers/emotions';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { localDate } from '../../../../shared/helpers/date';
import { useAppSelector } from '../../../../shared/store/hooks';
import { useConfirmEntryMutation, useDeleteEntryMutation, type Entry } from '../../../../shared/api/entries/entriesApi';
import { displayHistoryDay, displayTime } from '../../diaryDates';
import AdviceCard from '../AdviceCard/AdviceCard';
import SaveGoodButton from '../GoodJar/SaveGoodButton';
import styles from './EntryDetail.module.css';

type TablerIconComponent = typeof IconStar;

const ICON_MAP: Record<string, TablerIconComponent> = {
  'ti-wind': IconWind, 'ti-walk': IconWalk, 'ti-run': IconRun,
  'ti-heart': IconHeart, 'ti-list': IconList, 'ti-brain': IconBrain,
  'ti-pencil': IconPencil, 'ti-checkbox': IconCheckbox,
  'ti-message': IconMessage, 'ti-users': IconUsers, 'ti-hand': IconHandStop,
  'ti-notebook': IconNotebook, 'ti-star': IconStar, 'ti-eye': IconEye, 'ti-music': IconMusic,
};

const SPHERE_LABEL: Record<string, string> = {
  самореализация: 'сфера самореализации',
  связи: 'сфера связей',
  ресурс: 'сфера ресурса',
};

interface EntryDetailProps {
  entry: Entry;
  refine: boolean;
  backTo: string;
  backLabel: string;
  backState?: { backTo: string };
  onBack: () => void;
}

export default function EntryDetail({ entry, refine, backTo, backLabel, backState, onBack }: EntryDetailProps) {
  const timezone = useAppSelector((state) => state.auth.timezone);
  const primaryTag = entry.tags[0] ?? null;
  const [picked, setPicked] = useState(entry.emotion);
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);
  const [error, setError] = useState('');
  const [confirmEntry, confirmation] = useConfirmEntryMutation();
  const [deleteEntry, deletion] = useDeleteEntryMutation();
  const cancelDeletionButton = useRef<HTMLButtonElement>(null);
  const showDeletionButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const createdAt = new Date(entry.createdAt);
  const date = displayHistoryDay(localDate(timezone, createdAt), localDate(timezone));

  const { data: stratData } = useGetStrategiesQuery(
    !refine && entry.emotion ? { emotion: entry.emotion, tag: primaryTag } : skipToken,
  );
  const sphere = stratData?.sphere;
  const strategies = stratData?.strategies ?? [];
  const empathy = stratData?.empathy || (entry.emotion ? getEmotion(entry.emotion).empathy : null);

  useEffect(() => {
    if (confirmingDeletion) cancelDeletionButton.current?.focus();
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      showDeletionButton.current?.focus();
    }
  }, [confirmingDeletion]);

  async function saveEmotion() {
    if (!picked || confirmation.isLoading) return;
    setError('');
    try {
      await confirmEntry({ id: entry.id, emotion: picked, confirm: 'own' }).unwrap();
      onBack();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    }
  }

  async function removeEntry() {
    if (!confirmingDeletion || deletion.isLoading) return;
    setError('');
    try {
      await deleteEntry(entry.id).unwrap();
      onBack();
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
    <div className={styles.content}>
      <Link to={backTo} replace className={styles.backLink} onClick={(event) => {
        if (backState && event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
          event.preventDefault();
          onBack();
        }
      }}>
        <IconArrowLeft size={17} aria-hidden="true" /> {backLabel}
      </Link>
      <h1 className={styles.title}>Запись от {date}</h1>
      <Card className={styles.record}>
        <time className={styles.timestamp} dateTime={entry.createdAt}>{displayTime(createdAt, timezone)}</time>
        <p className={`${styles.entryText} ym-hide-content`}>{entry.text}</p>
        <div className={styles.metadata}>
          {entry.emotion ? <EmotionChip emotion={entry.emotion} /> : <span>Эмоция не выбрана</span>}
          {entry.tags.map((tag) => <span className={styles.tag} key={tag}>{tag}</span>)}
          {sphere && <span className={styles.sphere}>{SPHERE_LABEL[sphere] || sphere}</span>}
        </div>
        {!refine && <SaveGoodButton entryId={entry.id} savedGood={entry.savedGood} />}
      </Card>

      {refine ? (
        <Card className={styles.record}>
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
      ) : (
        <>
          <Link className={styles.backLink} to="?refine=1" replace state={backState}><IconPencil size={16} aria-hidden="true" /> Уточнить эмоцию</Link>
          {entry.advice && <AdviceCard key={entry.advice.id} advice={entry.advice} entryId={entry.id} />}
          {!entry.advice && entry.recommendation && (
            <Card className={styles.record}>
              <h2>Совет</h2>
              {empathy && <p className={styles.timestamp}>{empathy}</p>}
              <p>{entry.recommendation}</p>
            </Card>
          )}
          {strategies.length > 0 && (
            <section className={styles.strategies} aria-labelledby="entry-strategies">
              <h2 id="entry-strategies">Попробуй сегодня</h2>
              {strategies.map((strategy, index) => {
                const Icon = ICON_MAP[strategy.icon] || IconStar;
                return (
                  <Card className={styles.strategy} key={index}>
                    <span className={styles.strategyIcon}><Icon size={20} aria-hidden="true" /></span>
                    <div className={styles.strategyInfo}>
                      <p>{strategy.name}</p>
                      <span className={styles.timestamp}>{strategy.type} · {strategy.duration} мин</span>
                    </div>
                    {strategy.recommended && <span className={styles.recommended}>рекомендуем</span>}
                  </Card>
                );
              })}
            </section>
          )}
          {confirmingDeletion ? (
            <Card className={styles.record} role="group" aria-labelledby="delete-entry-question"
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
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
