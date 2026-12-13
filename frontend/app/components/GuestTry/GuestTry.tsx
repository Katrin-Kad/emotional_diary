import { useId, useState, type FormEvent } from 'react';
import { IconHeart, IconLock } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import { nextPageSearch } from '../../shared/helpers/authRedirect';
import { guestDiaryPath, storeGuestDraft } from '../../shared/helpers/guestDraft';
import type { Emotion } from '../../shared/helpers/emotions';
import Ghost from '../Ghost/Ghost';
import { Button, Card, EmotionChip } from '../ui';
import styles from './GuestTry.module.css';

type Result = { emotion: Emotion; advice: string | null };
type State =
  | { step: 'idle' | 'loading' | 'limit' }
  | { step: 'error'; message: string }
  | { step: 'result'; result: Result };

interface GuestTryProps {
  id?: string;
  title: string;
  description: string;
  placeholder: string;
}

export default function GuestTry({ id, title, description, placeholder }: GuestTryProps) {
  const titleId = useId();
  const descriptionId = useId();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [state, setState] = useState<State>({ step: 'idle' });
  const [storageError, setStorageError] = useState(false);
  const loading = state.step === 'loading';

  async function tryEmotion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !text.trim()) return;
    setStorageError(false);
    setState({ step: 'loading' });
    try {
      const response = await fetch(new Request('/try', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      }));
      if (response.status === 429) {
        setState({ step: 'limit' });
        return;
      }
      if (!response.ok) throw new Error('Try request failed');
      setState({ step: 'result', result: await response.json() as Result });
    } catch {
      setState({ step: 'error', message: 'Не получилось подсказать эмоцию. Попробуй ещё раз.' });
    }
  }

  function keep() {
    if (!text.trim()) return;
    if (!storeGuestDraft(text)) {
      setStorageError(true);
      return;
    }
    void navigate({ pathname: '/signup', search: nextPageSearch(guestDiaryPath) });
  }

  return (
    <section id={id} className={styles.section} aria-labelledby={titleId}>
      <Card className={styles.card}>
        <form className={styles.form} onSubmit={tryEmotion}>
          <div className={styles.heading}>
            <h2 id={titleId}>{title}</h2>
            <p id={descriptionId}>{description}</p>
          </div>
          <textarea className={`${styles.text} ym-disable-keys ym-hide-content`} aria-label={title} aria-describedby={descriptionId}
            rows={3} placeholder={placeholder} value={text} required maxLength={5000} readOnly={loading}
            onChange={(event) => {
              setText(event.target.value);
              if (state.step !== 'limit') setState({ step: 'idle' });
              setStorageError(false);
            }} />
          {state.step !== 'result' && state.step !== 'limit' && state.step !== 'loading' && (
            <Button className={styles.action} type="submit" disabled={!text.trim()}>
              <IconHeart size={18} aria-hidden="true" />Подсказать эмоцию
            </Button>
          )}
          <div aria-live="polite">
            {state.step === 'loading' && (
              <div role="status" className={styles.resultRow}><Ghost size={44} state="think" />Определяем эмоцию…</div>
            )}
            {state.step === 'error' && <p role="alert" className="error">{state.message}</p>}
            {state.step === 'limit' && (
              <Card className={styles.result}>
                <p>Пробные разборы на этот час закончились. Если хочется продолжить, можно создать аккаунт и сохранить этот текст.</p>
                <div className={styles.buttons}>
                  <Button onClick={keep} disabled={!text.trim()}>Создать аккаунт</Button>
                  <Button variant="secondary" type="submit" disabled={!text.trim()}>Повторить</Button>
                </div>
              </Card>
            )}
            {state.step === 'result' && (
              <Card className={styles.result}>
                <div className={styles.resultRow}>
                  <Ghost size={52} state="idle" />
                  <div className={styles.emotion}>
                    <p>Похоже, ты чувствуешь</p>
                    <EmotionChip emotion={state.result.emotion} />
                  </div>
                </div>
                {state.result.advice && <p>{state.result.advice}</p>}
                <div className={styles.keep}>
                  <strong>Сохрани запись и следи за паттернами</strong>
                  <p>Бесплатно. Текст не придётся писать заново.</p>
                </div>
                <div className={styles.buttons}>
                  <Button onClick={keep}>Сохранить запись</Button>
                  <Button variant="secondary" onClick={() => setState({ step: 'idle' })}>Попробовать ещё</Button>
                </div>
              </Card>
            )}
          </div>
          {storageError && <p role="alert" className="error">Этот браузер не смог сохранить черновик. Текст можно скопировать из поля.</p>}
          <p className={styles.privacy}>
            <IconLock size={15} aria-hidden="true" />
            Текст отправляется на анализ. В дневнике он появится, только если ты сохранишь запись после входа.
          </p>
        </form>
      </Card>
    </section>
  );
}
