import { IconArrowRight, IconSparkles } from '@tabler/icons-react';
import { Link } from 'react-router';
import Ghost from '../../../components/Ghost/Ghost';
import { Card } from '../../../components/ui';
import styles from '../Diary.module.css';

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
      <Card className={styles.sideCard}>
        <div className={styles.sideHeading}>
          <span className={styles.sparkles}><IconSparkles size={20} aria-hidden="true" /></span>
          <h2>Копилка хорошего</h2>
        </div>
        <p>Сюда попадают записи, которые ты сохраняешь. В тяжёлый день призрак может напомнить о них — только если попросишь.</p>
      </Card>
    </aside>
  );
}
