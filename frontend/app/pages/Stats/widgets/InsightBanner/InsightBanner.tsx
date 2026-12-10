import Ghost from '../../../../components/Ghost/Ghost';
import { Bubble, EmotionChip } from '../../../../components/ui';
import type { Insight, StatsMatrix } from '../../../../shared/api/stats/statsApi';
import { capitalize, entryWord } from '../statsDisplay';
import styles from './InsightBanner.module.css';

export default function InsightBanner({ insight, matrix }: { insight: Insight; matrix: StatsMatrix }) {
  const { tag, emotion, recommendation } = insight;
  const count = tag && emotion ? matrix.counts[tag]?.[emotion] ?? 0 : 0;
  return (
    <section className={styles.insight + ' ym-hide-content'} aria-label="Инсайт за период">
      <div className={styles.ghost}><Ghost size={96} state="idle" /></div>
      <Bubble className={styles.bubble}>
        {emotion ? (
          <>
            <div className={styles.labels}>
              {tag && <><span className={styles.tag}>{capitalize(tag)}</span><span aria-hidden="true">+</span></>}
              <EmotionChip emotion={emotion} />
            </div>
            {count > 0 && tag && <p>{count} {entryWord(count)} из {matrix.totals[tag]} с этим тегом.</p>}
            {recommendation && <p>{recommendation}</p>}
          </>
        ) : <p>Пока записей маловато — но я уже жду твоих мыслей</p>}
      </Bubble>
    </section>
  );
}
