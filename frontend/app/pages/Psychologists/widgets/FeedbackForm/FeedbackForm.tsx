import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button, Card, TextField } from '../../../../components/ui';
import styles from './FeedbackForm.module.css';

type FeedbackState =
  | { step: 'idle' | 'sending' | 'sent' }
  | { step: 'error'; text: string };

export default function FeedbackForm() {
  const [state, setState] = useState<FeedbackState>({ step: 'idle' });
  const inFlight = useRef(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    inFlight.current = true;
    setState({ step: 'sending' });

    try {
      const response = await fetch(new Request('/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.get('name'),
          email: values.get('email'),
          message: values.get('message'),
          website: values.get('website'),
          consent: values.has('consent'),
        }),
      }));
      if (response.status === 429) {
        setState({ step: 'error', text: 'Достигнут лимит сообщений на этот час. Попробуйте позже.' });
      } else if (response.status === 400) {
        setState({ step: 'error', text: 'Проверьте поля и подтвердите согласие.' });
      } else if (response.ok) {
        form.reset();
        setState({ step: 'sent' });
      } else {
        throw new Error('Feedback request failed');
      }
    } catch {
      setState({ step: 'error', text: 'Не удалось отправить сообщение. Попробуйте ещё раз.' });
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <section className={styles.section} aria-labelledby="psy-feedback-heading">
      <Card className={styles.card}>
        <h2 id="psy-feedback-heading">Вопросы и предложения</h2>
        <p>Хотите другой формат материалов, идею для дневника или просто спросить — напишите. Ответим на почту.</p>
        <form className={`${styles.form} ym-hide-content`} onSubmit={send} aria-labelledby="psy-feedback-heading">
          <fieldset disabled={state.step === 'sending'}>
            <TextField name="name" label="Как к вам обращаться" autoComplete="name" maxLength={120} />
            <TextField name="email" label="Почта" type="email" autoComplete="email" placeholder="name@mail.ru" maxLength={254} required />
            <TextField as="textarea" name="message" label="Сообщение"
              placeholder="Например: было бы удобно, если бы в отчёте…" rows={4} maxLength={3000} required />
            <div hidden>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <label className={styles.consent}>
              <input type="checkbox" name="consent" required />
              <span>Даю <Link to="/consent" target="_blank" rel="noopener">согласие на обработку персональных данных</Link></span>
            </label>
            <Button className={styles.send} type="submit">
              {state.step === 'sending' ? 'Отправляем…' : 'Отправить'}
            </Button>
          </fieldset>
          {state.step === 'sent' && <p role="status">Спасибо! Сообщение отправлено.</p>}
          {state.step === 'error' && <p role="alert" className="error">{state.text}</p>}
        </form>
      </Card>
    </section>
  );
}
