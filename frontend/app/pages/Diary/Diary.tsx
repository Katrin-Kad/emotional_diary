import { useEffect, useState } from 'react';
import Ghost from '../../components/Ghost/Ghost';
import { preloadGhostReactions } from '../../components/Ghost/ghostAssets';
import NewEntryForm from './widgets/NewEntryForm/NewEntryForm';
import EntriesList from './widgets/EntriesList/EntriesList';
import EntryDetail from './widgets/EntryDetail/EntryDetail';
import DiaryWeek from './widgets/DiaryWeek';
import DiaryAside from './widgets/DiaryAside';
import { displayTime, greeting } from './diaryDates';
import { localDate } from '../../shared/helpers/date';
import { useAppSelector } from '../../shared/store/hooks';
import { useGetEntriesQuery, type Entry } from '../../shared/api/entries/entriesApi';
import styles from './Diary.module.css';

export default function Diary() {
  const timezone = useAppSelector((state) => state.auth.timezone);
  const [now, setNow] = useState(() => new Date());
  const today = localDate(timezone, now);
  const [date, setDate] = useState<string | null | undefined>();
  const [weekEnd, setWeekEnd] = useState<string>();
  const [selection, setSelection] = useState<{ entry: Entry; refine: boolean } | null>(null);
  const { data: latest } = useGetEntriesQuery({ limit: 1, withEmotion: true });
  const selectedDate = date === undefined ? today : date;

  useEffect(preloadGhostReactions, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  function showToday() {
    setDate(undefined);
    setWeekEnd(undefined);
  }

  if (selection) {
    return <EntryDetail entry={selection.entry} refine={selection.refine} onBack={() => setSelection(null)} />;
  }

  return (
    <div className={styles.diary}>
      <section className={styles.greeting} aria-labelledby="diary-greeting">
        <div className={styles.greetingGhost}><Ghost size={116} state="idle" /></div>
        <div>
          <h1 id="diary-greeting">{greeting(now, timezone)}</h1>
          <p>Как прошёл день? Запиши пару слов — Аффекта определит эмоцию.</p>
        </div>
      </section>
      <DiaryWeek end={weekEnd ?? today} today={today} selected={selectedDate} onMove={setWeekEnd} onSelect={setDate} />
      <div className={styles.form}>
        <NewEntryForm time={displayTime(now, timezone)} lastEmotion={latest?.data[0]?.emotion ?? null} onEntryCreated={showToday} />
      </div>
      <div className={styles.entries}>
        <EntriesList key={selectedDate ?? 'all'} date={selectedDate} today={today}
          timezone={timezone} onShowAll={() => setDate(null)} onShowToday={showToday}
          onSelect={(entry, refine) => setSelection({ entry, refine })} />
      </div>
      <DiaryAside />
    </div>
  );
}
