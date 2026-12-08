import { useGetStatsSummaryQuery } from '../../../../shared/api/stats/statsApi';
import styles from './SummaryCards.module.css';

export default function SummaryCards() {
  const { data: summary } = useGetStatsSummaryQuery(undefined, { refetchOnMountOrArgChange: true });

  if (!summary) return null;

  return (
    <div className={styles.summaryRow}>
      <div className={styles.summaryCard}>
        <div className={styles.num}>{summary.totalEntries}</div>
        <div className={styles.lbl}>записей всего</div>
      </div>
      <div className={styles.summaryCard}>
        <div className={styles.num}>{summary.activeDays}</div>
        <div className={styles.lbl}>активных дней</div>
      </div>
      <div className={styles.summaryCard}>
        <div className={styles.num}>{summary.streak}</div>
        <div className={styles.lbl}>дня подряд</div>
      </div>
    </div>
  );
}
