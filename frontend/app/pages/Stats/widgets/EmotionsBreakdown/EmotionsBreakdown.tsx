import { Card, Chip } from '../../../../components/ui';
import type { EmotionStats } from '../../../../shared/api/stats/statsApi';
import { capitalize, emotionGradient, orderedStatsTags, rankedEmotions } from '../statsDisplay';
import shared from '../Stats.module.css';
import styles from './EmotionsBreakdown.module.css';

export default function EmotionsBreakdown({ counts, tag, tags, onTagChange, error }: {
  counts?: EmotionStats;
  tag: string;
  tags: string[];
  onTagChange: (tag: string) => void;
  error: boolean;
}) {
  const max = counts ? Math.max(...Object.values(counts)) : 0;
  return (
    <Card className={shared.card} role="region" aria-label="Эмоции за период">
      <h2 className={shared.title}>Эмоции за период</h2>
      <div className={styles.filters} aria-label="Фильтр по тегу" role="group">
        <Chip pressed={!tag} onClick={() => onTagChange('')}>Все теги</Chip>
        {orderedStatsTags(tags).map((name) => (
          <Chip key={name} pressed={tag === name} onClick={() => onTagChange(name)}>{capitalize(name)}</Chip>
        ))}
      </div>
      {error ? <p role="alert" className={shared.muted}>Не получилось загрузить эмоции по тегу.</p> :
        !counts ? <p role="status" className={shared.muted}>Загрузка…</p> :
        !max ? <p className={shared.muted}>За этот период нет записей с эмоциями.</p> : (
          <ul className={styles.emotions}>
            {rankedEmotions(counts).map(({ id, label }) => (
              <li className={styles.emotion} key={id}>
                <span className={styles.marker} style={{ backgroundImage: emotionGradient(id) }} aria-hidden="true" />
                <span>{label}</span>
                <span className={styles.track} aria-hidden="true">
                  <span style={{ width: counts[id] / max * 100 + '%', backgroundImage: emotionGradient(id) }} />
                </span>
                <strong>{counts[id]}</strong>
              </li>
            ))}
          </ul>
        )}
    </Card>
  );
}
