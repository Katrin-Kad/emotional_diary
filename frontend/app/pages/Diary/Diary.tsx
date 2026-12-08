import { displayTime } from '../../shared/helpers/diaryDates';
import DiaryAside from './widgets/DiaryAside/DiaryAside';
import DiaryGreeting from './widgets/DiaryGreeting/DiaryGreeting';
import DiaryWeek from './widgets/DiaryWeek/DiaryWeek';
import EntriesList from './widgets/EntriesList/EntriesList';
import NewEntryForm from './widgets/NewEntryForm/NewEntryForm';
import { useDiary } from './widgets/useDiary';
import styles from './widgets/DiaryLayout.module.css';

export default function Diary() {
  const diary = useDiary();
  if (diary.outlet) return diary.outlet;

  const { today, timezone, selectedDate, dialogFlow } = diary;

  return (
    <div className={styles.diary} data-dialog={dialogFlow.dialog?.step}>
      <DiaryGreeting now={diary.now} timezone={timezone} flow={dialogFlow} />
      <DiaryWeek end={diary.weekEnd} today={today} selected={selectedDate}
        onMove={diary.setWeekEnd} onSelect={diary.setDate} />
      <div className={styles.form}>
        <NewEntryForm time={displayTime(diary.now, timezone)} placeholder={diary.placeholder}
          draft={diary.draft} waiting={dialogFlow.waiting} error={dialogFlow.error}
          onDraftChange={diary.setDraft} onSubmit={dialogFlow.submit} />
      </div>
      <div className={styles.entries}>
        <EntriesList key={selectedDate} date={selectedDate} today={today} timezone={timezone} locked={dialogFlow.waiting} />
      </div>
      <DiaryAside />
    </div>
  );
}
