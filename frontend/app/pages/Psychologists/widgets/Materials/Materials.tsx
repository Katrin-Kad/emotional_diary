import { useState } from 'react';
import { IconCopy, IconDownload } from '@tabler/icons-react';
import { Button, buttonClass, Card } from '../../../../components/ui';
import styles from './Materials.module.css';

const clientUrl = 'https://affecta-app.ru/?from=psy';

const materials = [
  {
    title: 'Памятка для клиента',
    format: 'A4 · 1 страница · PDF',
    description: 'Что такое дневник эмоций, как начать и почему психолог не видит записи.',
    preview: 'affecta-pamyatka-dlya-klienta-preview.jpg',
    downloads: [{ label: 'Скачать PDF', file: 'affecta-pamyatka-dlya-klienta.pdf' }],
  },
  {
    title: 'Карточка с QR-кодом',
    format: 'A6 или 4 штуки на листе A4 · PDF',
    description: 'Положите в кабинете или отдайте после сессии — клиент откроет дневник с телефона.',
    preview: 'affecta-kartochka-qr-a6-preview.jpg',
    downloads: [
      { label: 'A6', file: 'affecta-kartochka-qr-a6.pdf' },
      { label: '4 на A4', file: 'affecta-kartochki-qr-a4-4sht.pdf' },
    ],
  },
];

export default function Materials() {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'unavailable'>('idle');

  async function copy() {
    try {
      await navigator.clipboard.writeText(clientUrl);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('unavailable');
    }
  }

  return (
    <section id="materials" className={styles.materials} aria-labelledby="psy-materials-heading">
      <div className={styles.header}>
        <h2 id="psy-materials-heading">Материалы для клиентов</h2>
        <p>Скачайте и распечатайте — без регистрации и форм.</p>
      </div>
      <div className={styles.cards}>
        {materials.map(({ title, format, description, preview, downloads }) => (
          <Card className={styles.material} key={title}>
            <img className={styles.thumb} src={`/materials/${preview}`} alt="" loading="lazy" />
            <div className={styles.details}>
              <h3>{title}</h3>
              <p className={styles.format}>{format}</p>
              <p>{description}</p>
              <div className={styles.downloads}>
                {downloads.map(({ label, file }, index) => (
                  <a key={file} className={buttonClass(index ? 'secondary' : 'primary')}
                    href={`/materials/${file}`} download>
                    <IconDownload size={15} aria-hidden="true" />{label}
                  </a>
                ))}
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Card className={styles.share}>
        <div className={styles.shareText}>
          <h3>Ссылка для клиента</h3>
          <p>Отправьте в мессенджере — работает так же, как QR</p>
        </div>
        <div>
          <div className={styles.shareActions}>
            <a className={styles.clientLink} href={clientUrl}>{clientUrl.replace('https://', '')}</a>
            <Button onClick={copy} className={styles.copy}>
              <IconCopy size={16} aria-hidden="true" />{copyStatus === 'copied' ? 'Скопировано' : 'Копировать'}
            </Button>
          </div>
          <span role="status" className={styles.notice}>
            {copyStatus === 'copied' ? 'Ссылка скопирована.' : copyStatus === 'unavailable' ? 'Выделите ссылку и скопируйте вручную.' : ''}
          </span>
        </div>
      </Card>
    </section>
  );
}
