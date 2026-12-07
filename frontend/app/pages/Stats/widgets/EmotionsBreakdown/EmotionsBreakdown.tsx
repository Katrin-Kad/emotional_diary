import { useState } from 'react';
import { useGetEmotionStatsQuery } from '../../../../shared/api/stats/statsApi';
import { Chip } from '../../../../components/ui';
import { EMOTIONS } from '../../../../shared/helpers/emotions';
import styles from '../../Stats.module.css';

const TAG_FILTERS = ['Все', 'Учёба', 'Работа', 'Семья', 'Отношения', 'Здоровье', 'Друзья', 'Отдых', 'Другое'];

const toQueryTag = (activeTag: string): string | null => {
  if (activeTag === 'Все') return null;
  if (activeTag === 'Другое') return 'другое';
  return activeTag.toLowerCase();
};

export default function EmotionsBreakdown() {
  const [activeTag, setActiveTag] = useState('Все');
  const { data: emotionStats } = useGetEmotionStatsQuery(
    { tag: toQueryTag(activeTag) },
    { refetchOnMountOrArgChange: true },
  );

  const maxEmotion = emotionStats ? Math.max(1, ...Object.values(emotionStats)) : 1;

  return (
    <div className={`${styles.sectionCard} ${styles.emotionsCard}`}>
      <div className={styles.sectionCardTitle}>Эмоции за все время</div>
      <div className={styles.tagFilterRow}>
        {TAG_FILTERS.map((t) => (
          <Chip key={t} pressed={activeTag === t} onClick={() => setActiveTag(t)}>{t}</Chip>
        ))}
      </div>
      {emotionStats && EMOTIONS.map(({ id, label, color }) => (
        <div key={id} className={styles.statRow}>
          <span className={styles.statLabel}>{label}</span>
          <div className={styles.statBarWrap}>
            <div
              className={styles.statBar}
              style={{ backgroundColor: color, width: `${((emotionStats[id] || 0) / maxEmotion) * 100}%` }}
            />
          </div>
          <span className={styles.statCount}>{emotionStats[id] || 0}</span>
        </div>
      ))}
    </div>
  );
}
