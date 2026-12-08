import { Card } from '../../../../../components/ui';
import { useGetGoodEntriesQuery } from '../../../../../shared/api/entries/entriesApi';
import styles from '../GoodJar.module.css';

export default function GoodJarSummary() {
  const { data } = useGetGoodEntriesQuery();

  return (
    <Card className={styles.summary}>
      <div className={styles.header}>
        <h2>Копилка хорошего</h2>
        {data && <span className={styles.count}>{data.count}</span>}
      </div>
      {data?.quote && <blockquote className={`${styles.quote} ym-hide-content`}>«{data.quote}»</blockquote>}
      <p className={styles.note}>Сюда попадают записи, которые ты сохраняешь. В тяжёлый день призрак может напомнить о них — только если попросишь.</p>
    </Card>
  );
}
