import { useState } from 'react';
import { useGetEmotionStatsQuery } from '../../../../shared/api/stats/statsApi';
import type { Emotion } from '../../../../shared/helpers/emotions';
import styles from '../../Stats.module.css';

const EMOTIONS: Emotion[] = ['счастье', 'грусть', 'гнев', 'энтузиазм', 'страх', 'нейтральный', 'отвращение'];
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
          <button
            key={t}
            className={`${styles.filterChip} ${activeTag === t ? styles.filterChipActive : ''}`}
            onClick={() => setActiveTag(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {emotionStats && EMOTIONS.map((em) => (
        <div key={em} className={styles.statRow}>
          <span className={styles.statLabel}>{em}</span>
          <div className={styles.statBarWrap}>
            <div
              className={`${styles.statBar} bar-${em}`}
              style={{ width: `${((emotionStats[em] || 0) / maxEmotion) * 100}%` }}
            />
          </div>
          <span className={styles.statCount}>{emotionStats[em] || 0}</span>
        </div>
      ))}
    </div>
  );
}
