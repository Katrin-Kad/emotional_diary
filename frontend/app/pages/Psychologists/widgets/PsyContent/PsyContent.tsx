import { IconShield } from '@tabler/icons-react';
import Ghost from '../../../../components/Ghost/Ghost';
import { buttonClass, Card } from '../../../../components/ui';
import FeedbackForm from '../FeedbackForm/FeedbackForm';
import Materials from '../Materials/Materials';
import styles from './PsyContent.module.css';

const steps = [
  { title: 'Клиент пишет', text: 'Пара строк о ситуации, когда ему удобно. Аффекта определяет эмоцию.' },
  { title: 'Клиент выгружает отчёт', text: 'PDF за нужный период: итоги, частые сочетания и записи по дням.' },
  { title: 'Вы обсуждаете на сессии', text: 'Отчёт приносит клиент. У вас нет доступа к его дневнику.' },
];

export default function PsyContent() {
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="psy-heading">
        <div className={styles.intro}>
          <p className={styles.kicker}>Для психологов и психотерапевтов</p>
          <h1 id="psy-heading">Ваш клиент ведёт дневник между сессиями. Делится им — только сам</h1>
          <p className={styles.description}>
            Рекомендуйте клиентам дневник «Аффекта»: они записывают ситуации, видят свои эмоции и паттерны, а перед сессией при желании выгружают отчёт.
          </p>
          <a className={buttonClass('primary')} href="#materials">Скачать материалы для клиентов</a>
        </div>

        <div className={styles.art}>
          <div className={styles.illustration} aria-hidden="true">
            <Ghost size={170} state="idle" />
          </div>
          <Card className={styles.preview}>
            <img src="/materials/affecta-otchet-preview.jpg" alt="Пример PDF-отчёта за ноябрь. 24 записи за 18 дней и 5 паттернов. Частые сочетания: учёба и печаль, работа и страх." />
          </Card>
        </div>

        <div className={styles.how}>
          <h2>Как это работает</h2>
          <ol className={styles.steps}>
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
        </div>
      </section>

      <Card className={styles.privacy}>
        <div className={styles.shield}><IconShield size={25} aria-hidden="true" /></div>
        <div>
          <h2>Мы не передаём данные клиентов третьим лицам — в том числе вам</h2>
          <p>Так клиент пишет честнее: он знает, что дневник видит только он, а делиться или нет — решает сам.</p>
        </div>
      </Card>

      <Materials />
      <FeedbackForm />
    </div>
  );
}
