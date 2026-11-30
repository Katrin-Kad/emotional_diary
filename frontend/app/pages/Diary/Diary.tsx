import { useState } from 'react';
import NewEntryForm from './widgets/NewEntryForm/NewEntryForm';
import EntriesList from './widgets/EntriesList/EntriesList';
import EntryDetail from './widgets/EntryDetail/EntryDetail';
import { today } from '../../shared/helpers/date';
import type { Entry } from '../../shared/api/entries/entriesApi';

export default function Diary() {
  const [date, setDate] = useState(today());
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);

  if (selectedEntry) {
    return <EntryDetail entry={selectedEntry} onBack={() => setSelectedEntry(null)} />;
  }

  return (
    <>
      <NewEntryForm onEntryCreated={() => setDate(today())} />
      <EntriesList date={date} onDateChange={setDate} onSelect={setSelectedEntry} />
    </>
  );
}
