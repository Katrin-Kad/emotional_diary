import { getEmotion } from '../../../../shared/helpers/emotions';
import { useState } from 'react';
import { useGetTagStatsQuery, useGetTrendsQuery } from '../../../../shared/api/stats/statsApi';
import { localDate, monthAgo } from '../../../../shared/helpers/date';
import { useAppSelector } from '../../../../shared/store/hooks';
import styles from './TrendsAndTags.module.css';
import shared from '../Stats.module.css';

const TRENDS_PER_PAGE = 5;

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function TrendsAndTags() {
  const [trendPage, setTrendPage] = useState(0);
  const timezone = useAppSelector((state) => state.auth.timezone);

  const { data: trends = [] } = useGetTrendsQuery(
    { from: monthAgo(timezone), to: localDate(timezone) },
    { refetchOnMountOrArgChange: true },
  );
  const { data: tagStats } = useGetTagStatsQuery(undefined, { refetchOnMountOrArgChange: true });

  const tagEntries = tagStats ? Object.entries(tagStats).sort(([, a], [, b]) => b - a) : [];
  const maxTag = tagEntries.length ? Math.max(1, ...tagEntries.map(([, v]) => v)) : 1;

  const trendPages = Math.ceil(trends.length / TRENDS_PER_PAGE);
  const visibleTrends = trends.slice(trendPage * TRENDS_PER_PAGE, (trendPage + 1) * TRENDS_PER_PAGE);

  return (
    <div className={styles.analyticsGrid}>
      <div className={shared.sectionCard}>
        <div className={styles.trendHeader}>
          <span className={`${shared.sectionCardTitle} ${styles.trendTitle}`}>Тренд эмоций</span>
          {trendPages > 1 && (
            <div className={styles.trendPagination}>
              <button
                className={styles.pageBtn}
                onClick={() => setTrendPage((p) => Math.max(0, p - 1))}
                disabled={trendPage === 0}
              >‹</button>
              <button
                className={styles.pageBtn}
                onClick={() => setTrendPage((p) => Math.min(trendPages - 1, p + 1))}
                disabled={trendPage >= trendPages - 1}
              >›</button>
            </div>
          )}
        </div>
        {visibleTrends.length === 0 ? (
          <p className="empty" style={{ padding: '8px 0' }}>Нет данных за период</p>
        ) : (
          <div className={styles.trendList}>
            {visibleTrends.map((t, i) => (
              <div key={i} className={styles.trendItem}>
                <span className={styles.trendDate}>{formatDate(t.date)}</span>
                <div className={styles.trendEmotions}>
                  {t.emotions.map((id) => {
                    const { label, ink } = getEmotion(id);
                    return <span key={id} className={styles.trendEmotionText} style={{ color: ink }}>{label}</span>;
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={shared.sectionCard}>
        <div className={shared.sectionCardTitle}>Популярные теги</div>
        {tagEntries.map(([tag, count]) => (
          <div key={tag} className={shared.statRow}>
            <span className={shared.statLabel}>{tag}</span>
            <div className={shared.statBarWrap}>
              <div className={`${shared.statBar} bar-tag`} style={{ width: `${(count / maxTag) * 100}%` }} />
            </div>
            <span className={shared.statCount}>{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
