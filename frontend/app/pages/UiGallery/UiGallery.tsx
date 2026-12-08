import { useState } from 'react';
import { Bubble, Button, Card, Chip, EmotionChip, RadioCard, Segmented, TextField, Toggle } from '../../components/ui';
import { EMOTIONS, getEmotion, type Emotion } from '../../shared/helpers/emotions';
import styles from './widgets/UiGallery.module.css';

const modes = [
  { value: 'full', label: 'Полный' },
  { value: 'calm', label: 'Спокойный' },
  { value: 'off', label: 'Без отклика' },
];

export default function UiGallery() {
  const [tag, setTag] = useState(false);
  const [mode, setMode] = useState('full');
  const [radio, setRadio] = useState('calm');
  const [reminders, setReminders] = useState(false);
  const [emotion, setEmotion] = useState<Emotion>('грусть');

  return (
    <main className={styles.page}>
      <h1>Компоненты Аффекты</h1>
      <div className={styles.grid}>
        <Card className={styles.group}>
          <h2>Кнопки</h2>
          <div className={styles.row}>
            <Button>Сохранить</Button>
            <Button variant="secondary">Отмена</Button>
            <Button variant="small">Совет</Button>
          </div>
          <h2>Теги</h2>
          <div className={styles.row}>
            <Chip pressed={tag} onClick={() => setTag(!tag)}>Работа</Chip>
            <Chip disabled>Здоровье</Chip>
          </div>
        </Card>
        <Card className={styles.group}>
          <h2>Поле ввода</h2>
          <TextField as="textarea" label="Новая запись" placeholder={getEmotion(emotion).placeholder} />
          <h2>Переключатели</h2>
          <Segmented label="Режим отклика" options={modes} value={mode} onChange={setMode} />
          <Toggle label="Напоминания" checked={reminders} onChange={setReminders} />
        </Card>
        <Card className={styles.group}>
          <h2>Карточки выбора</h2>
          {modes.map(({ value, label }) => (
            <RadioCard key={value} name="gallery-mode" value={value} label={label}
              checked={radio === value} onChange={() => setRadio(value)} />
          ))}
        </Card>
        <Card className={styles.group}>
          <h2>Эмоции</h2>
          <div className={styles.row}>
            {EMOTIONS.map(({ id }) => (
              <EmotionChip key={id} emotion={id} selected={id === emotion} onClick={() => setEmotion(id)} />
            ))}
            <EmotionChip emotion={emotion} inferred />
          </div>
          <h2>Облачко призрака</h2>
          <Bubble>{getEmotion(emotion).empathy}</Bubble>
        </Card>
      </div>
    </main>
  );
}
