import { useEffect, useRef, type MouseEvent } from 'react';
import { IconCheck } from '@tabler/icons-react';
import { Button, Bubble, Chip, EmotionChip } from '../../../../components/ui';
import { EMOTIONS } from '../../../../shared/helpers/emotions';
import DiaryFollowup from './DiaryFollowup/DiaryFollowup';
import type { Answer, Dialog } from './useGhostDialog';
import styles from './GhostDialog.module.css';

export default function GhostDialog({ dialog, send, showPicker, back, retry, continueAfterCare, close, breathing, startBreathing }: {
  dialog: Dialog;
  send: (answer: Answer, point: { x: number; y: number }) => void;
  showPicker: () => void;
  back: () => void;
  retry: () => void;
  continueAfterCare: () => void;
  close: () => void;
  breathing: boolean;
  startBreathing: (entryId: number) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const prompt = dialog.step === 'ask' || dialog.step === 'low' || dialog.step === 'pick' ? dialog : null;
  const failed = prompt?.attempt?.failed === true;
  const sending = Boolean(prompt?.attempt && !failed);
  const retryButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (failed) retryButton.current?.focus({ preventScroll: true });
    else heading.current?.focus({ preventScroll: true });
  }, [dialog.step, failed]);

  function answer(event: MouseEvent<HTMLButtonElement>, value: Answer) {
    if (event.detail > 0) {
      send(value, { x: event.clientX, y: event.clientY });
    } else {
      const rect = event.currentTarget.getBoundingClientRect();
      send(value, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    }
  }

  const guess = prompt?.entry.guess;
  const allEmotions = dialog.step === 'pick' || !guess;
  const options = allEmotions ? EMOTIONS.map(({ id }) => id) : prompt?.entry.top3.map(({ emotion }) => emotion) ?? [];
  const title = dialog.step === 'think' ? 'Читаю запись…'
    : dialog.step === 'care' ? 'Мне важно, как ты.'
    : dialog.step === 'later' ? 'Хорошо, вернёмся позже.'
    : dialog.step === 'react' ? dialog.empathy
    : dialog.step === 'ask' ? 'Похоже на'
    : dialog.step === 'pick' ? 'Какая эмоция ближе?'
    : 'Не уверен, что понял. Что ближе?';
  const quote = 'text' in dialog && dialog.step !== 'care'
    ? <p className={`${styles.quote} ym-hide-content`}>«{dialog.text}»</p> : null;

  return (
    <Bubble className={styles.bubble} data-dialog-step={dialog.step}>
      {dialog.step !== 'think' && quote}
      <h2 className={styles.title} ref={heading} tabIndex={-1}>
        {dialog.step === 'think' && <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>}
        {title}
        {dialog.step === 'ask' && guess && <EmotionChip emotion={guess} />}
      </h2>
      {dialog.step === 'think' && quote}
      {dialog.step === 'care' && (
        <>
          <p>Если сейчас очень тяжело, не оставайся с этим один на один. Позвони или напиши тому, кому доверяешь, — или сюда:</p>
          <ul className={styles.help}>
            {dialog.entry.help.map(({ label, number, href }) => (
              <li key={href}><span>{label}</span> <a href={href}>{number}</a></li>
            ))}
          </ul>
          <Button className={styles.close} variant="small" onClick={continueAfterCare}>Продолжить запись</Button>
        </>
      )}
      {dialog.step === 'ask' && <p className={styles.confirmation}>Я правильно понял?</p>}
      {prompt && (
        <>
          <fieldset className={styles.actions} disabled={Boolean(prompt.attempt)}>
            {dialog.step === 'ask' && guess ? (
              <>
                <Button className={styles.answer} onClick={(event) => answer(event, { confirm: 'yes', emotion: guess })}>
                  <IconCheck size={16} aria-hidden="true" /> Да
                </Button>
                <Button className={styles.answer} variant="secondary" onClick={showPicker}>Нет, другое</Button>
              </>
            ) : (
              <>
                {options.map((emotion) => (
                  <EmotionChip key={emotion} emotion={emotion}
                    inferred={dialog.step === 'pick' && prompt.previous === 'ask' && emotion === guess}
                    onClick={(event) => answer(event, { confirm: 'own', emotion })} />
                ))}
                {!allEmotions && <Chip onClick={showPicker}>Другое…</Chip>}
              </>
            )}
          </fieldset>
          <div className={styles.navigation}>
            {dialog.step === 'pick' && <button type="button" disabled={Boolean(prompt.attempt)} onClick={back}>Назад</button>}
            <button type="button" disabled={Boolean(prompt.attempt)} onClick={(event) => answer(event, { confirm: 'later' })}>
              Ответить позже
            </button>
          </div>
          {sending && <p role="status">Сохраняю…</p>}
          {failed && <>
            <p className={styles.error} role="alert">Не получилось сохранить, попробуй ещё раз</p>
            <button type="button" className={styles.retry} ref={retryButton} onClick={retry}>Повторить</button>
          </>}
        </>
      )}
      {dialog.step === 'later' && dialog.guess && (
        <p>Пока отметил как <EmotionChip emotion={dialog.guess} /> — поправить можно в самой записи.</p>
      )}
      {dialog.step === 'react' && (
        <DiaryFollowup key={dialog.entryId} advice={dialog.advice} entryId={dialog.entryId} emotion={dialog.emotion}
          breathing={breathing} onStartBreathing={() => startBreathing(dialog.entryId)} onClose={close} />
      )}
      {dialog.step === 'later' && (
        <Button className={styles.close} variant="small" onClick={close}>Понятно</Button>
      )}
    </Bubble>
  );
}
