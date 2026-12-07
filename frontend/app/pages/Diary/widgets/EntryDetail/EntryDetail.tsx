import {
  IconArrowLeft,
  IconWind, IconWalk, IconRun, IconHeart, IconList, IconBrain,
  IconPencil, IconCheckbox, IconMessage, IconUsers, IconHandStop,
  IconNotebook, IconStar, IconEye, IconMusic,
  IconSun, IconCloudRain, IconAlertTriangle, IconBolt,
  IconFlame, IconLeaf, IconMoodConfuzed,
} from '@tabler/icons-react';
import { useGetStrategiesQuery } from '../../../../shared/api/strategies/strategiesApi';
import { getEmotion, type Emotion } from '../../../../shared/helpers/emotions';
import { localDate } from '../../../../shared/helpers/date';
import { useAppSelector } from '../../../../shared/store/hooks';
import type { Entry } from '../../../../shared/api/entries/entriesApi';
import styles from './EntryDetail.module.css';

type TablerIconComponent = typeof IconStar;

const ICON_MAP: Record<string, TablerIconComponent> = {
  'ti-wind': IconWind, 'ti-walk': IconWalk, 'ti-run': IconRun,
  'ti-heart': IconHeart, 'ti-list': IconList, 'ti-brain': IconBrain,
  'ti-pencil': IconPencil, 'ti-checkbox': IconCheckbox,
  'ti-message': IconMessage, 'ti-users': IconUsers, 'ti-hand': IconHandStop,
  'ti-notebook': IconNotebook, 'ti-star': IconStar, 'ti-eye': IconEye,
  'ti-music': IconMusic,
};

const EMOTION_ICONS: Record<Emotion, TablerIconComponent> = {
  счастье: IconSun, грусть: IconCloudRain, страх: IconAlertTriangle,
  энтузиазм: IconBolt, гнев: IconFlame, нейтральный: IconLeaf,
  отвращение: IconMoodConfuzed,
};

const TYPE_STYLE: Record<string, { bg: string; color: string }> = {
  телесная: { bg: '#e8faf4', color: '#22a06b' },
  когнитивная: { bg: '#e8f0fe', color: '#3b72d9' },
  социальная: { bg: '#f0ebfe', color: '#7c5cbf' },
  рефлексия: { bg: '#fff0e6', color: '#d97b22' },
};

const SPHERE_LABEL: Record<string, string> = {
  самореализация: 'сфера самореализации',
  связи: 'сфера связей',
  ресурс: 'сфера ресурса',
};

const formatHeaderDate = (createdAt: string, timeZone: string) => {
  const d = new Date(createdAt);
  return 'Запись от ' + d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone });
};

const formatTimestamp = (createdAt: string, timeZone: string) => {
  const d = new Date(createdAt);
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone });
  if (localDate(timeZone, d) === localDate(timeZone)) return `сегодня, ${time}`;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone }) + `, ${time}`;
};

interface EntryDetailProps {
  entry: Entry;
  onBack: () => void;
}

export default function EntryDetail({ entry, onBack }: EntryDetailProps) {
  const timezone = useAppSelector((state) => state.auth.timezone);
  const primaryTag = entry.tags?.[0] || null;
  const EmotionIcon = EMOTION_ICONS[entry.emotion] || IconMoodConfuzed;
  const emotion = getEmotion(entry.emotion);
  const emotionColor = emotion.color;

  const { data: stratData, isLoading } = useGetStrategiesQuery({ emotion: entry.emotion, tag: primaryTag });
  const sphere = stratData?.sphere ?? null;
  const empathy = stratData?.empathy ?? null;
  const strategies = stratData?.strategies ?? [];

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <div className={styles.topBar}>
          <button className={styles.backBtn} onClick={onBack}>
            <IconArrowLeft size={20} />
          </button>
          <span className={styles.headerTitle}>{formatHeaderDate(entry.createdAt, timezone)}</span>
        </div>
        <div className={styles.card}>
          <div className={styles.timestamp}>{formatTimestamp(entry.createdAt, timezone)}</div>
          <p className={`${styles.entryText} ym-hide-content`}>{entry.text}</p>
          {entry.tags?.length > 0 && (
            <div className={styles.tagsRow}>
              {entry.tags.map((t) => (
                <span key={t} className={styles.tagChip}>{t}</span>
              ))}
            </div>
          )}
        </div>

        <div className={styles.card}>
          <div className={styles.emotionRow}>
            <div className={styles.emotionDot} style={{ background: emotionColor }} />
            <span className={styles.emotionName}>{emotion.label}</span>
            {sphere && (
              <span className={styles.sphereBadge}>{SPHERE_LABEL[sphere] || sphere}</span>
            )}
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.mascotRow}>
            <div className={styles.emotionCircle} style={{ background: `color-mix(in srgb, ${emotionColor} 20%, transparent)` }}>
              <EmotionIcon size={28} color={emotionColor} />
            </div>
            <div className={`${styles.mascotText} ym-hide-content`}>
              <div className={styles.empathy}>{empathy || emotion.empathy}</div>
              <div className={styles.recommendation}>{entry.recommendation}</div>
            </div>
          </div>
        </div>

        {!isLoading && strategies.length > 0 && (
          <div className={`${styles.strategiesSection} ym-hide-content`}>
            <div className={styles.strategiesTitle}>ПОПРОБУЙ СЕГОДНЯ</div>
            {strategies.map((s, i) => {
              const StrategyIcon = ICON_MAP[s.icon] || IconStar;
              const typeStyle = TYPE_STYLE[s.type] || { bg: 'rgba(255,255,255,0.1)', color: '#fff' };
              return (
                <div key={i} className={styles.strategyCard}>
                  <div className={styles.strategyIcon} style={{ background: typeStyle.bg }}>
                    <StrategyIcon size={22} color={typeStyle.color} />
                  </div>
                  <div className={styles.strategyInfo}>
                    <div className={styles.strategyName}>{s.name}</div>
                    <div className={styles.strategyMeta}>
                      {s.type} · {s.duration} мин
                    </div>
                  </div>
                  {s.recommended && (
                    <span className={styles.recommendedBadge}>рекомендуем</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
