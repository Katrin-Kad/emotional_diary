import { IconFile } from '@tabler/icons-react';
import { Link } from 'react-router';
import { Card } from '../../../../components/ui';
import styles from '../Profile.module.css';
import layout from './ProfileSections.module.css';

export function ExportPreview() {
  return (
    <Card className={styles.panel}>
      <h2>Мои данные</h2>
      <p className={styles.muted}>Выгрузка записей в PDF и CSV пока недоступна.</p>
    </Card>
  );
}

export function RemindersPreview() {
  return (
    <Card className={styles.panel}>
      <h2>Напоминания</h2>
      <p className={styles.muted}>Напоминания в браузере пока недоступны.</p>
    </Card>
  );
}

export function ResearchPreview() {
  return (
    <Card className={styles.panel}>
      <h2>Исследование</h2>
      <p className={styles.muted}>Участие в исследовании пока недоступно.</p>
    </Card>
  );
}

export function Documents() {
  return (
    <Card className={`${styles.panel} ${layout.documents}`}>
      <h2>Документы</h2>
      <Link to="/privacy"><IconFile size={16} aria-hidden="true" />Политика конфиденциальности</Link>
      <Link to="/consent"><IconFile size={16} aria-hidden="true" />Согласие на обработку персональных данных</Link>
      <Link to="/terms"><IconFile size={16} aria-hidden="true" />Пользовательское соглашение</Link>
    </Card>
  );
}
