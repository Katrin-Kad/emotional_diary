import { useEffect, useRef, useState } from 'react';
import { useOutlet } from 'react-router';
import Ghost from '../../components/Ghost/Ghost';
import { preloadGhostPosters } from '../../components/Ghost/ghostAssets';
import NewEntryForm from './widgets/NewEntryForm/NewEntryForm';
import EntriesList from './widgets/EntriesList/EntriesList';
import DiaryWeek from './widgets/DiaryWeek';
import DiaryAside from './widgets/DiaryAside';
import GhostDialog from './widgets/GhostDialog/GhostDialog';
import ReactionTint from './widgets/GhostDialog/ReactionTint';
import { useGhostDialog } from './widgets/GhostDialog/useGhostDialog';
import { displayTime, greeting } from './diaryDates';
import { localDate } from '../../shared/helpers/date';
import { useAppSelector } from '../../shared/store/hooks';
import { useGetEntriesQuery, type CreateEntryRequest } from '../../shared/api/entries/entriesApi';
import { getEmotion } from '../../shared/helpers/emotions';
import styles from './Diary.module.css';

const BREATH_DURATION_MS = 30_000;

export interface DiaryNavigationContext {
  today: string;
  timezone: string;
}

export default function Diary() {
  const timezone = useAppSelector((state) => state.auth.timezone);
  const [now, setNow] = useState(() => new Date());
  const today = localDate(timezone, now);
  const [date, setDate] = useState<string>();
  const [weekEnd, setWeekEnd] = useState<string>();
  const { data: latest } = useGetEntriesQuery({ limit: 1, withEmotion: true });
  const selectedDate = date === undefined ? today : date;
  const [draft, setDraft] = useState<CreateEntryRequest>({ text: '', tag: null });
  const [exercise, setExercise] = useState<{ entryId: number; active: boolean }>();
  const greetingElement = useRef<HTMLElement>(null);
  const outlet = useOutlet({ today, timezone } satisfies DiaryNavigationContext);
  const hasChild = Boolean(outlet);
  const flow = useGhostDialog(() => {
    setDraft({ text: '', tag: null });
    showToday();
  });
  const { dialog, close } = flow;
  const step = dialog?.step;
  const effect = dialog?.step === 'react' ? dialog.effect : null;
  const currentExercise = dialog?.step === 'react' && dialog.entryId === exercise?.entryId ? exercise : undefined;
  const breathing = currentExercise?.active ?? false;
  const ghostState = breathing && effect ? 'breath' : step === 'think' ? 'think'
    : effect && !currentExercise ? 'react' : 'idle';
  const lastEmotion = latest?.data[0]?.emotion;
  const placeholder = dialog?.step === 'react' ? dialog.placeholder
    : lastEmotion ? getEmotion(lastEmotion).placeholder : undefined;

  useEffect(preloadGhostPosters, []);

  useEffect(() => {
    if (hasChild && !flow.waiting) close();
  }, [hasChild, flow.waiting, close]);

  useEffect(() => {
    if (!currentExercise?.active) return;
    const timer = setTimeout(() => setExercise({ ...currentExercise, active: false }), BREATH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [currentExercise]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (step === 'think' && window.matchMedia?.('(max-width: 620px)').matches) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      greetingElement.current?.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  }, [step]);

  function showToday() {
    setDate(undefined);
    setWeekEnd(undefined);
  }

  function closeDialog() {
    flow.close();
    document.getElementById('diary-entry-text')?.focus({ preventScroll: true });
  }

  if (outlet) return outlet;

  return (
    <div className={styles.diary} data-dialog={step}>
      {effect && dialog?.step === 'react' && (
        <ReactionTint key={effect.startedAt} emotion={dialog.emotion} x={effect.point.x} y={effect.point.y} startedAt={effect.startedAt} />
      )}
      <section className={styles.greeting} aria-label="Призрак" ref={greetingElement}>
        <div className={styles.greetingGhost}>
          <Ghost size={116} state={ghostState}
            emotion={dialog?.step === 'react' ? dialog.emotion : undefined} reactionId={effect?.startedAt} />
        </div>
        {dialog ? (
          <GhostDialog dialog={dialog} send={flow.send} showPicker={flow.showPicker} back={flow.back}
            retry={flow.retry} continueAfterCare={flow.continueAfterCare} close={closeDialog}
            breathing={breathing} startBreathing={(entryId) => setExercise({ entryId, active: true })} />
        ) : <div>
          <h1 id="diary-greeting">{greeting(now, timezone)}</h1>
          <p>Как прошёл день? Запиши пару слов — Аффекта определит эмоцию.</p>
        </div>}
      </section>
      <DiaryWeek end={weekEnd ?? today} today={today} selected={selectedDate} onMove={setWeekEnd} onSelect={setDate} />
      <div className={styles.form}>
        <NewEntryForm time={displayTime(now, timezone)} placeholder={placeholder} draft={draft} waiting={flow.waiting}
          error={flow.error} onDraftChange={setDraft} onSubmit={flow.submit} />
      </div>
      <div className={styles.entries}>
        <EntriesList key={selectedDate} date={selectedDate} today={today} timezone={timezone} locked={flow.waiting} />
      </div>
      <DiaryAside />
    </div>
  );
}
