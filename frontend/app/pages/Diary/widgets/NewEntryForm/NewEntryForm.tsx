import { useEffect, useState, type FormEvent } from 'react';
import Ghost from '../../../../components/Ghost/Ghost';
import { useGetTagsQuery } from '../../../../shared/api/tags/tagsApi';
import { useCreateEntryMutation } from '../../../../shared/api/entries/entriesApi';
import { useLazyGetUiReactionQuery } from '../../../../shared/api/uiReaction/uiReactionApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { applyTheme } from '../../../../shared/helpers/theme';
import { ym } from '../../../../shared/helpers/ym';
import { isEmotionalUI } from '../../../../shared/helpers/variant';
import type { Emotion } from '../../../../shared/helpers/emotions';
import styles from './NewEntryForm.module.css';

const DEFAULT_PLACEHOLDER = 'Что произошло сегодня? Опишите ситуацию и мысли...';

interface SubmitResult {
  emotion: Emotion;
  recommendation: string;
}

interface NewEntryFormProps {
  onEntryCreated: () => void;
}

export default function NewEntryForm({ onEntryCreated }: NewEntryFormProps) {
  const { data: allTags = [] } = useGetTagsQuery();
  const [createEntry, { isLoading }] = useCreateEntryMutation();
  const [fetchUiReaction] = useLazyGetUiReactionQuery();

  const [text, setText] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [error, setError] = useState('');
  const [emotionTrigger, setEmotionTrigger] = useState<{ emotion: Emotion; id: number } | null>(null);
  const [placeholder, setPlaceholder] = useState(DEFAULT_PLACEHOLDER);

  useEffect(() => {
    if (!isEmotionalUI) return;
    const lastEmotion = localStorage.getItem('lastEmotion');
    if (!lastEmotion) return;
    fetchUiReaction(lastEmotion)
      .unwrap()
      .then((r) => { if (r.placeholder) setPlaceholder(r.placeholder); })
      .catch(() => {});
  }, [fetchUiReaction]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError('');
    setResult(null);
    setEmotionTrigger(null);
    try {
      const data = await createEntry({ text: text.trim(), tags: selectedTags }).unwrap();
      setResult({ emotion: data.emotion, recommendation: data.recommendation });
      if (isEmotionalUI) {
        applyTheme(data.emotion);
        setEmotionTrigger({ emotion: data.emotion, id: Date.now() });
      }
      ym('reachGoal', 'entry_submitted', { emotion: data.emotion, tags: selectedTags });
      localStorage.setItem('lastEmotion', data.emotion);
      if (isEmotionalUI) {
        fetchUiReaction(data.emotion)
          .unwrap()
          .then((r) => { if (r.placeholder) setPlaceholder(r.placeholder); })
          .catch(() => {});
      }
      setText('');
      setSelectedTags([]);
      onEntryCreated();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className={styles.diaryTop}>
      <div className={styles.mascotCol}>
        <Ghost
          size={156}
          state={isLoading && isEmotionalUI ? 'think' : emotionTrigger ? 'react' : 'idle'}
          emotion={emotionTrigger?.emotion}
          reactionId={emotionTrigger?.id}
        />
      </div>

      <div className={styles.entryCol}>
        <div className={`card ${styles.entryCard}`} style={{ padding: 0 }}>
          <div className={styles.entryCardInner}>
            <div className={styles.sectionTitle}>Новая запись</div>
            <form onSubmit={submit} className={styles.formGroup} style={{ gap: 10 }}>
              <textarea
                className="ym-disable-keys"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={placeholder}
                required
                style={{ minHeight: 80 }}
              />
              <div className={styles.tagsRow}>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`${styles.tagChip} ${selectedTags.includes(tag) ? styles.tagChipSelected : ''}`}
                    onClick={() => toggleTag(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
              {error && <p className="error">{error}</p>}
              <button className="btn btn-primary btn-center" type="submit" disabled={isLoading || !text.trim()}>
                {isLoading ? 'Анализирую...' : 'Добавить'}
              </button>
            </form>
          </div>

          {result && (
            <div
              className={`entry-emotion-band band-${result.emotion}`}
              style={{ margin: '14px 0 0' }}
            >
              <span className={`emotion-badge badge-${result.emotion}`}>{result.emotion}</span>
              <span className="entry-recommendation ym-hide-content">{result.recommendation}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
