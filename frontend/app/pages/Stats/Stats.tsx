import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useGetPeriodStatsQuery } from '../../shared/api/stats/statsApi';
import EmotionsBreakdown from './widgets/EmotionsBreakdown/EmotionsBreakdown';
import InsightBanner from './widgets/InsightBanner/InsightBanner';
import MonthCalendar from './widgets/MonthCalendar/MonthCalendar';
import StatsHeading from './widgets/StatsHeading/StatsHeading';
import SummaryCards from './widgets/SummaryCards/SummaryCards';
import TagEmotionMatrix from './widgets/TagEmotionMatrix/TagEmotionMatrix';
import WeekChart from './widgets/WeekChart/WeekChart';
import styles from './widgets/Stats.module.css';

export default function Stats() {
  const [params, setParams] = useSearchParams();
  const [tag, setTag] = useState('');
  const selected = params.get('period');
  const period = selected === 'month' || selected === 'all' ? selected : 'week';
  const { currentData: data, isError, refetch } = useGetPeriodStatsQuery({ period });
  const { currentData: filtered, isError: filterError } = useGetPeriodStatsQuery({ period, tag }, { skip: !tag });

  return (
    <div className={styles.page}>
      <StatsHeading period={period} days={data?.byDay} onChange={(value) => {
        setParams((previous) => {
          const next = new URLSearchParams(previous);
          next.set('period', value);
          return next;
        });
      }} />
      {isError ? (
        <p role="alert">Не получилось загрузить аналитику. <button type="button" onClick={refetch}>Повторить</button></p>
      ) : !data ? (
        <p role="status">Загрузка аналитики…</p>
      ) : (
        <>
          <div className={styles.overview}>
            <InsightBanner insight={data.insight} matrix={data.matrix} />
            <SummaryCards summary={data.summary} />
          </div>
          <div className={styles.details}>
            <div className={styles.timeline}>
              {period === 'week' ? <WeekChart days={data.byDay} /> : (
                <MonthCalendar key={period} days={data.byDay} currentMonth={period === 'month'} />
              )}
              <EmotionsBreakdown counts={tag ? filtered?.byEmotion : data.byEmotion} tag={tag}
                tags={Object.keys(data.matrix.totals)} onTagChange={setTag} error={Boolean(tag && filterError)} />
            </div>
            <TagEmotionMatrix key={period} matrix={data.matrix} />
          </div>
        </>
      )}
    </div>
  );
}
