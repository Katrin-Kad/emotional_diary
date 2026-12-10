import { IconBook, IconEye, IconFlame } from '@tabler/icons-react';
import { Card } from '../../../../components/ui';
import type { StatsSummary } from '../../../../shared/api/stats/statsApi';
import { countWord, entryWord } from '../statsDisplay';
import styles from './SummaryCards.module.css';

export default function SummaryCards({ summary }: { summary: StatsSummary }) {
  const cards = [
    { name: 'Записи', value: summary.entries, label: entryWord(summary.entries), Icon: IconBook },
    { name: 'Активные дни', value: summary.activeDays, label: countWord(summary.activeDays, 'активный день', 'активных дня', 'активных дней'), Icon: IconEye },
    { name: 'Дни подряд', value: summary.streak, label: countWord(summary.streak, 'день подряд', 'дня подряд', 'дней подряд'), Icon: IconFlame },
  ];
  return (
    <section className={styles.tiles} aria-label="Сводка за период">
      {cards.map(({ name, value, label, Icon }) => (
        <Card className={styles.tile} key={name} aria-label={name}>
          <Icon size={20} aria-hidden="true" />
          <strong>{value}</strong>
          <span>{label}</span>
        </Card>
      ))}
    </section>
  );
}
