import { IconDownload } from '@tabler/icons-react';
import { useState } from 'react';
import { Button, Card, Chip, Segmented } from '../../../../components/ui';
import {
  profileApi, useGetDiaryExportsQuery,
  type ExportFormat, type ExportPeriod,
} from '../../../../shared/api/profile/profileApi';
import styles from '../Profile.module.css';
import layout from './DiaryExport.module.css';

const periods: Record<ExportPeriod, string> = {
  week: 'Неделя',
  month: 'Месяц',
  quarter: '3 месяца',
  all: 'Всё время',
};
const periodOptions: ExportPeriod[] = ['week', 'month', 'quarter', 'all'];
const formatOptions = [
  { value: 'pdf', label: 'PDF — для чтения' },
  { value: 'csv', label: 'CSV — таблица' },
];
const deadline = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

function downloadFile(file: Blob, format: ExportFormat) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `affecta-diary.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DiaryExport() {
  const [period, setPeriod] = useState<ExportPeriod>('month');
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const { data: cachedJobs = [] } = profileApi.endpoints.getDiaryExports.useQueryState();
  const waiting = cachedJobs.some(({ status }) => status === 'pending' || status === 'running');
  const { data: jobs = [], isError, refetch } = useGetDiaryExportsQuery(undefined, {
    pollingInterval: waiting ? 2000 : cachedJobs.length ? 30000 : 0,
    refetchOnMountOrArgChange: true,
  });

  async function prepareExport() {
    setFailed(false);
    setSubmitting(true);
    try {
      const response = await fetch(new Request('/me/export', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period, format }),
      }));
      if (!response.ok) throw new Error('Export request failed');
      if (response.status === 202) {
        await refetch().unwrap();
      } else {
        downloadFile(await response.blob(), format);
      }
    } catch {
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className={`${styles.panel} ${layout.panel}`}>
      <h2>Мои данные</h2>
      <p className={`${styles.muted} ${layout.description}`}>Выгрузи записи, чтобы сохранить их или показать психологу. Файл видишь только ты.</p>
      <div className={styles.controls} role="group" aria-label="Период выгрузки">
        {periodOptions.map((option) => (
          <Chip className={layout.period} key={option} pressed={period === option} onClick={() => setPeriod(option)}>
            {periods[option]}
          </Chip>
        ))}
      </div>
      <Segmented label="Формат выгрузки" className={layout.formats} options={formatOptions}
        value={format} onChange={(value) => setFormat(value === 'csv' ? 'csv' : 'pdf')} />
      <Button className={layout.prepare} onClick={prepareExport} disabled={submitting}>
        <IconDownload size={18} aria-hidden="true" />
        {submitting ? 'Подготавливаем файл…' : 'Подготовить файл'}
      </Button>
      {failed && <p className={styles.error} role="alert">Не удалось подготовить файл. Попробуй ещё раз.</p>}
      {isError && (
        <div className={styles.controls}>
          <p className={styles.error} role="alert">Не удалось загрузить список файлов.</p>
          <Button variant="small" onClick={refetch}>Повторить</Button>
        </div>
      )}
      {!!jobs.length && (
        <ul className={layout.jobs} aria-live="polite">
          {jobs.map((job) => {
            const label = `${periods[job.period]} · ${job.format.toUpperCase()}`;
            return (
              <li key={job.id} className={layout.job}>
                <span>{label}</span>
                {job.status === 'ready' ? (
                  <div className={layout.download}>
                    <a href={`/me/export/${job.id}`} aria-label={`Скачать ${label}`}>Скачать</a>
                    <time className={styles.muted} dateTime={job.expiresAt}>
                      Доступен до {deadline.format(new Date(job.expiresAt))}
                    </time>
                  </div>
                ) : (
                  <span className={styles.muted}>
                    {job.status === 'failed' ? 'Не удалось подготовить файл' : 'Готовим файл…'}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
