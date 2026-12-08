import {
  IconWind, IconWalk, IconRun, IconHeart, IconList, IconBrain,
  IconPencil, IconCheckbox, IconMessage, IconUsers, IconHandStop,
  IconNotebook, IconStar, IconEye, IconMusic,
} from '@tabler/icons-react';
import { Card } from '../../../../components/ui';
import type { Strategy } from '../../../../shared/api/strategies/strategiesApi';
import styles from './EntryStrategies.module.css';
import cardStyles from '../EntryCard.module.css';

type TablerIconComponent = typeof IconStar;

const ICON_MAP: Record<string, TablerIconComponent> = {
  'ti-wind': IconWind, 'ti-walk': IconWalk, 'ti-run': IconRun,
  'ti-heart': IconHeart, 'ti-list': IconList, 'ti-brain': IconBrain,
  'ti-pencil': IconPencil, 'ti-checkbox': IconCheckbox,
  'ti-message': IconMessage, 'ti-users': IconUsers, 'ti-hand': IconHandStop,
  'ti-notebook': IconNotebook, 'ti-star': IconStar, 'ti-eye': IconEye, 'ti-music': IconMusic,
};

export default function EntryStrategies({ strategies }: { strategies: Strategy[] }) {
  if (strategies.length === 0) return null;

  return (
    <section className={styles.strategies} aria-labelledby="entry-strategies">
      <h2 id="entry-strategies">Попробуй сегодня</h2>
      {strategies.map((strategy, index) => {
        const Icon = ICON_MAP[strategy.icon] || IconStar;
        return (
          <Card className={styles.strategy} key={index}>
            <span className={styles.strategyIcon}><Icon size={20} aria-hidden="true" /></span>
            <div className={styles.strategyInfo}>
              <p>{strategy.name}</p>
              <span className={cardStyles.timestamp}>{strategy.type} · {strategy.duration} мин</span>
            </div>
            {strategy.recommended && <span className={styles.recommended}>рекомендуем</span>}
          </Card>
        );
      })}
    </section>
  );
}
