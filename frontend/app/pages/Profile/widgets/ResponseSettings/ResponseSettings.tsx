import { Card, RadioCard } from '../../../../components/ui';
import { usePatchSettingsMutation, type ResponseMode } from '../../../../shared/api/profile/profileApi';
import styles from '../Profile.module.css';
import layout from './ResponseSettings.module.css';

const modes = [
  { id: 'full', label: 'Полная', text: 'Цвет, движение призрака, совет' },
  { id: 'calm', label: 'Спокойная', text: 'Без цвета и движения, совет по кнопке' },
  { id: 'off', label: 'Выключена', text: 'Только вопрос об эмоции' },
] as const;

export default function ResponseSettings({ mode }: { mode: ResponseMode }) {
  const [save, { isLoading, isError }] = usePatchSettingsMutation();
  return (
    <Card className={styles.panel}>
      <h2>Реакция на эмоции</h2>
      <p className={styles.muted}>Как Аффекта отвечает после записи. Вопрос «Похоже на…?» остаётся в любом режиме.</p>
      <div className={layout.choices} role="group" aria-label="Режим реакции">
        {modes.map(({ id, label, text }) => (
          <RadioCard key={id} name="response-mode" value={id} checked={mode === id} disabled={isLoading}
            label={label} description={text} onChange={() => { void save({ response_mode: id }); }} />
        ))}
      </div>
      {isError && <p className={styles.error} role="alert">Не удалось сохранить режим.</p>}
    </Card>
  );
}
