import { IconArrowRight, IconClock } from '@tabler/icons-react';
import { Link } from 'react-router';
import Ghost from '../../../../components/Ghost/Ghost';
import GuestTry from '../../../../components/GuestTry/GuestTry';
import { buttonClass, Card, EmotionChip } from '../../../../components/ui';
import { getEmotion, type Emotion } from '../../../../shared/helpers/emotions';
import type { CSSProperties } from 'react';
import styles from './LandingContent.module.css';

const steps = [
  { title: 'Пишешь как есть', text: 'Пара предложений о том, что произошло. Без шаблонов и анкет.' },
  { title: 'Видишь эмоцию', text: 'Аффекта определяет эмоцию. Если она ошиблась, можно выбрать другую.' },
  { title: 'Находишь паттерны', text: 'Аналитика показывает, какие темы чаще всего связаны с какими чувствами.' },
];

const explanations = [
  {
    label: 'Назвать чувство', title: 'Зачем подбирать слово для эмоции?',
    text: 'Исследования аффективной маркировки (Мэтью Либерман и коллеги) показывают: когда человек описывает чувство словами, его интенсивность снижается.',
  },
  {
    label: 'Писать регулярно', title: 'Чем дневник лучше заметок в телефоне?',
    text: 'Работы Джеймса Пеннебейкера об экспрессивном письме связывают описание переживаний с улучшением самочувствия. Аффекта добавляет к этому теги и аналитику.',
  },
];

const articles: { category: string; title: string; minutes: number; emotion: Emotion }[] = [
  { category: 'Эмоциональный интеллект', title: 'Как развить эмоциональный интеллект: 5 упражнений на каждый день', minutes: 7, emotion: 'нейтральный' },
  { category: 'Тревога', title: 'Тревога перед экзаменом: почему она возникает и что с ней делать', minutes: 6, emotion: 'страх' },
  { category: 'Злость', title: 'Злость — это нормально. Как выражать её, никого не раня', minutes: 5, emotion: 'гнев' },
];

export default function LandingContent() {
  return (
    <div className={styles.landing}>
      <section className={styles.hero} aria-labelledby="landing-heading">
        <div className={styles.heroText}>
          <p className={styles.kicker}>Бесплатный дневник эмоций</p>
          <h1 id="landing-heading">Пойми, что<br />ты чувствуешь</h1>
          <p className={styles.intro}>Пиши своими словами — Аффекта определит эмоцию и покажет, какие темы на неё влияют.</p>
          <div className={styles.actions}>
            <Link className={buttonClass('primary')} to="/signup">Начать бесплатно</Link>
            <a className={buttonClass('secondary')} href="#demo">Попробовать без регистрации</a>
          </div>
        </div>
        <div className={styles.heroArt} aria-hidden="true">
          <div className={styles.heroGhost}><Ghost size={170} state="idle" /></div>
          <Card className={`${styles.sample} ${styles.sad}`}>
            <div className={styles.sampleTags}><EmotionChip emotion="грусть" /><span>Учёба</span></div>
            <p>Завалила промежуточный тест, хотя готовилась всю неделю.</p>
          </Card>
          <Card className={`${styles.sample} ${styles.happy}`}>
            <div className={styles.sampleTags}><EmotionChip emotion="счастье" /><span>Друзья</span></div>
            <p>Внезапно встретились с подругой, гуляли до ночи.</p>
          </Card>
        </div>
      </section>

      <section className={styles.section} id="how">
        <h2>Как это работает</h2>
        <ol className={styles.triple}>
          {steps.map(({ title, text }, index) => (
            <li key={title}>
              <Card className={styles.step}>
                <span className={styles.number} aria-hidden="true">{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <div className={styles.demo}>
        <GuestTry id="demo" title="Попробуй прямо сейчас"
          description="Опиши, что произошло, — Аффекта подскажет, что ты чувствуешь."
          placeholder="Например: завтра собеседование, весь день не могу сосредоточиться" />
      </div>

      <section className={styles.section}>
        <h2>Почему это работает</h2>
        <div className={styles.pair}>
          {explanations.map(({ label, title, text }) => (
            <Card className={styles.explanation} key={label}>
              <p>{label}</p>
              <h3>{title}</h3>
              <p>{text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className={`${styles.section} ${styles.articles}`}>
        <div className={styles.sectionHeader}>
          <h2>Статьи об эмоциях</h2>
          <Link to="/articles">Все статьи <IconArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className={styles.triple}>
          {articles.map(({ category, title, minutes, emotion }) => {
            const { color, ink } = getEmotion(emotion);
            return (
              <Card key={title} className={styles.article}>
                <div className={styles.thumbnail} style={{ '--art-color': color, '--art-ink': ink } as CSSProperties}>
                  <span>{category}</span>
                </div>
                <div className={styles.articleDetails}>
                  <h3>{title}</h3>
                  <p><IconClock size={15} aria-hidden="true" />{minutes} мин</p>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
