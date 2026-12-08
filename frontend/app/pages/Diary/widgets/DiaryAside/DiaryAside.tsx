import { IconArrowRight } from '@tabler/icons-react';
import { Link } from 'react-router';
import Ghost from '../../../../components/Ghost/Ghost';
import { Card } from '../../../../components/ui';
import GoodJarSummary from '../GoodJar/GoodJarSummary/GoodJarSummary';
import styles from './DiaryAside.module.css';

export default function DiaryAside() {
  return (
    <aside className={styles.aside} aria-label="Дополнительно">
      <Card className={styles.sideCard}>
        <div className={styles.sideHeading}>
          <Ghost size={58} state="idle" />
          <h2>Паттерн недели</h2>
        </div>
        <Link to="/analytics">Открыть аналитику <IconArrowRight size={16} aria-hidden="true" /></Link>
      </Card>
      <GoodJarSummary />
    </aside>
  );
}
