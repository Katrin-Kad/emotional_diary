import { useEffect, useState } from 'react';
import { preloadGhostReactions } from '../../components/Ghost/ghostAssets';
import NewEntryForm from './widgets/NewEntryForm/NewEntryForm';
import EntriesList from './widgets/EntriesList/EntriesList';
import EntryDetail from './widgets/EntryDetail/EntryDetail';
import { localDate } from '../../shared/helpers/date';
import { useAppSelector } from '../../shared/store/hooks';
import type { Entry } from '../../shared/api/entries/entriesApi';

export default function Diary() {
  const timezone = useAppSelector((state) => state.auth.timezone);
  const [date, setDate] = useState(() => localDate(timezone));
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);

  useEffect(preloadGhostReactions, []);

  if (selectedEntry) {
    return <EntryDetail entry={selectedEntry} onBack={() => setSelectedEntry(null)} />;
  }

  return (
    <>
      <NewEntryForm onEntryCreated={() => setDate(localDate(timezone))} />
      <EntriesList date={date} onDateChange={setDate} onSelect={setSelectedEntry} />
    </>
  );
}
