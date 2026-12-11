import { useEffect, useState } from 'react';
import { useOutlet } from 'react-router';
import { preloadGhostPosters } from '../../../components/Ghost/ghostAssets';
import { useGetEntriesQuery, type CreateEntryRequest } from '../../../shared/api/entries/entriesApi';
import { useGetSettingsQuery } from '../../../shared/api/profile/profileApi';
import { localDate } from '../../../shared/helpers/date';
import { getEmotion } from '../../../shared/helpers/emotions';
import { useAppSelector } from '../../../shared/store/hooks';
import { useGhostDialog } from './GhostDialog/useGhostDialog';

export interface DiaryNavigationContext {
  today: string;
  timezone: string;
}

export function useDiary() {
  const timezone = useAppSelector((state) => state.auth.timezone);
  const [now, setNow] = useState(() => new Date());
  const today = localDate(timezone, now);
  const [date, setDate] = useState<string>();
  const [weekEnd, setWeekEnd] = useState<string>();
  const [draft, setDraft] = useState<CreateEntryRequest>({ text: '', tag: null });
  const { data: latest } = useGetEntriesQuery({ limit: 1, withEmotion: true });
  const { currentData: settings } = useGetSettingsQuery();
  const outlet = useOutlet({ today, timezone } satisfies DiaryNavigationContext);
  const hasChild = Boolean(outlet);

  const dialogFlow = useGhostDialog(() => {
    setDraft({ text: '', tag: null });
    setDate(undefined);
    setWeekEnd(undefined);
  }, settings?.response_mode ?? 'off');
  const { dialog, close, waiting } = dialogFlow;
  const lastEmotion = latest?.data[0]?.emotion;
  const savedPlaceholder = lastEmotion ? getEmotion(lastEmotion).placeholder : undefined;
  const placeholder = dialog?.step === 'react' ? dialog.placeholder : savedPlaceholder;

  useEffect(preloadGhostPosters, []);

  useEffect(() => {
    if (hasChild && !waiting) close();
  }, [hasChild, waiting, close]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  return {
    now, today, timezone, outlet, dialogFlow, placeholder,
    draft, setDraft, selectedDate: date ?? today, setDate, weekEnd: weekEnd ?? today, setWeekEnd,
  };
}
