import { skipToken } from '@reduxjs/toolkit/query';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { Card } from '../../components/ui';
import { useGetEntryQuery } from '../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../shared/helpers/errors';
import EntryDetail from './widgets/EntryDetail/EntryDetail';
import styles from './widgets/EntryDetail/EntryDetail.module.css';

export default function DiaryEntryRoute() {
  const { entryId = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const origin = location.state?.backTo;
  const fromList = typeof origin === 'string' && /^\/diary(?:\/history(?:\?.*)?)?$/.test(origin);
  const backTo = fromList ? origin : '/diary';
  const backLabel = backTo === '/diary' ? 'К дневнику' : 'К списку записей';
  const backState = fromList ? { backTo } : undefined;
  const refine = search.get('refine') === '1';
  const id = /^[1-9]\d*$/.test(entryId) && Number(entryId) <= 2_147_483_647 ? Number(entryId) : skipToken;
  const { currentData, error, isFetching } = useGetEntryQuery(id);

  function onBack() {
    if (fromList) void navigate(-1);
    else void navigate(backTo, { replace: true });
  }

  if (isFetching && !currentData) return <p role="status">Загрузка…</p>;
  if (!currentData || currentData.status === 'pending') {
    return (
      <Card className={styles.content}>
        <p role="alert">{error ? getApiErrorMessage(error) : 'Запись не найдена.'}</p>
        <button type="button" className={styles.backLink} onClick={onBack}>{backLabel}</button>
      </Card>
    );
  }

  return <EntryDetail key={`${currentData.id}:${refine}`} entry={currentData} refine={refine}
    backTo={backTo} backLabel={backLabel} backState={backState} onBack={onBack} />;
}
