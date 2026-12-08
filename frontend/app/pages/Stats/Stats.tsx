import InsightBanner from './widgets/InsightBanner/InsightBanner';
import SummaryCards from './widgets/SummaryCards/SummaryCards';
import EmotionsBreakdown from './widgets/EmotionsBreakdown/EmotionsBreakdown';
import TrendsAndTags from './widgets/TrendsAndTags/TrendsAndTags';
import styles from './widgets/Stats.module.css';

export default function Stats() {
  return (
    <div className={styles.analyticsPage}>
      <InsightBanner />
      <SummaryCards />
      <EmotionsBreakdown />
      <TrendsAndTags />
    </div>
  );
}
