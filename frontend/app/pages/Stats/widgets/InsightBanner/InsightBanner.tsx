import { useEffect, useState } from 'react';
import Ghost from '../../../../components/Ghost/Ghost';
import { useGetInsightQuery } from '../../../../shared/api/stats/statsApi';
import type { Emotion } from '../../../../shared/helpers/emotions';
import { isEmotionalUI } from '../../../../shared/helpers/variant';
import { getEmotion } from '../../../../shared/helpers/emotions';
import styles from './InsightBanner.module.css';

const periodLabel = (period: '3days' | '7days' | 'all') =>
  period === '3days' ? 'Последние 3 дня' :
  period === '7days' ? 'Последнюю неделю' :
  'За всё время';

const TAG_ACC: Record<string, string> = {
  учёба: 'учёбу',
  работа: 'работу',
  отношения: 'отношения',
  здоровье: 'здоровье',
  друзья: 'друзей',
  семья: 'семью',
  отдых: 'отдых',
};

export default function InsightBanner() {
  const { data: insight, isFetching } = useGetInsightQuery(undefined, { refetchOnMountOrArgChange: true });
  const [emotionTrigger, setEmotionTrigger] = useState<{ emotion: Emotion; id: number } | null>(null);

  useEffect(() => {
    if (insight?.emotion && isEmotionalUI) {
      setEmotionTrigger({ emotion: insight.emotion, id: Date.now() });
    }
  }, [insight]);

  const renderInsight = () => {
    if (isFetching) return 'Загрузка...';
    if (!insight || insight.period === 'none') {
      return <span>Пока записей маловато — но я уже жду твоих мыслей</span>;
    }
    const { tag, emotion, recommendation, period } = insight;
    const label = periodLabel(period);
    const display = getEmotion(emotion);
    if (tag) {
      return (
        <>
          {label} ты чаще писал про <strong>{TAG_ACC[tag] ?? tag}</strong> — и в совновном это была{' '}
          <strong style={{ color: display.ink }}>{display.label}</strong>. {recommendation}
        </>
      );
    }
    return (
      <>
        {label} чаще всего это была{' '}
        <strong style={{ color: display.ink }}>{display.label}</strong>. {recommendation}
      </>
    );
  };

  return (
    <div className={styles.insightRow}>
      <div className={styles.insightMascot}>
        <Ghost
          size={134}
          state={emotionTrigger ? 'react' : 'idle'}
          emotion={emotionTrigger?.emotion}
          reactionId={emotionTrigger?.id}
        />
      </div>
      <div className={styles.insightBubble}>
        <p className={`${styles.insightText} ym-hide-content`}>{renderInsight()}</p>
      </div>
    </div>
  );
}
