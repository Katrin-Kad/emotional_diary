import { useState } from 'react';
import { IconBook } from '@tabler/icons-react';
import { Chip } from '../../../../components/ui';
import {
  useOpenAdviceMutation, useRateAdviceMutation, type Advice, type AdviceRating,
} from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import styles from './AdviceCard.module.css';

export default function AdviceCard({ advice, entryId, onOpened, onRated }: {
  advice: Advice;
  entryId: number;
  onOpened?: () => void;
  onRated?: () => void;
}) {
  const [current, setCurrent] = useState(advice);
  const [justRated, setJustRated] = useState(false);
  const [error, setError] = useState('');
  const [openAdvice, open] = useOpenAdviceMutation();
  const [rateAdvice, rate] = useRateAdviceMutation();
  const action = { id: advice.id, entryId };

  async function reveal() {
    setError('');
    try {
      setCurrent(await openAdvice(action).unwrap());
      onOpened?.();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    }
  }

  async function vote(rating: AdviceRating) {
    setError('');
    try {
      setCurrent(await rateAdvice({ ...action, rating }).unwrap());
      setJustRated(true);
      onRated?.();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    }
  }

  return (
    <section className={current.opened ? styles.advice : styles.preview} aria-label="Совет">
      {!current.opened ? (
        <button type="button" className={styles.reveal} disabled={open.isLoading} onClick={reveal}>
          <IconBook size={16} aria-hidden="true" /> Есть совет на такой случай
        </button>
      ) : (
        <>
          <h3><IconBook size={16} aria-hidden="true" /> Совет</h3>
          <p>{current.text}</p>
          {current.rating ? (
            <p className={styles.feedback} role="status">
              {justRated
                ? current.rating === 'up' ? 'Спасибо! Такие советы буду показывать чаще.' : 'Понял. В следующий раз предложу другой.'
                : current.rating === 'up' ? 'Отмечено: полезно' : 'Отмечено: не очень'}
            </p>
          ) : (
            <div className={styles.rating} role="group" aria-label="Полезно?">
              <span>Полезно?</span>
              <Chip onClick={() => vote('up')} disabled={rate.isLoading}>Да</Chip>
              <Chip onClick={() => vote('down')} disabled={rate.isLoading}>Не очень</Chip>
            </div>
          )}
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
