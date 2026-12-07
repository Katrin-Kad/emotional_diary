import { useState, type FormEvent } from 'react';
import { IconLock, IconSend } from '@tabler/icons-react';
import { Button, Card, Chip, TextField } from '../../../../components/ui';
import { useGetTagsQuery } from '../../../../shared/api/tags/tagsApi';
import { useConfirmEntryMutation, useCreateEntryMutation, type CreateEntryResult } from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { getEmotion, type Emotion } from '../../../../shared/helpers/emotions';
import { ym } from '../../../../shared/helpers/ym';
import styles from './NewEntryForm.module.css';

const DEFAULT_PLACEHOLDER = 'Что сегодня произошло? Опиши ситуацию и мысли любыми словами.';
const TAG_ORDER = ['учёба', 'работа', 'семья', 'отношения', 'друзья', 'здоровье', 'отдых'];

interface NewEntryFormProps {
  time: string;
  lastEmotion: Emotion | null;
  onEntryCreated: () => void;
}

export default function NewEntryForm({ time, lastEmotion, onEntryCreated }: NewEntryFormProps) {
  const { data: tags = [], isError: tagsFailed } = useGetTagsQuery();
  const [createEntry, createStatus] = useCreateEntryMutation();
  const [confirmEntry, confirmStatus] = useConfirmEntryMutation();
  const [text, setText] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [pending, setPending] = useState<CreateEntryResult | null>(null);
  const [error, setError] = useState('');
  const isSaving = createStatus.isLoading || confirmStatus.isLoading;
  const orderedTags = TAG_ORDER.filter((name) => tags.includes(name));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || !text.trim()) return;
    setError('');
    try {
      const entry = pending ?? await createEntry({ text: text.trim(), tag }).unwrap();
      setPending(entry);
      await confirmEntry({ id: entry.id, confirm: 'later' }).unwrap();
      ym('reachGoal', 'entry_submitted', { emotion: entry.guess ?? undefined, tags: tag ? [tag] : [] });
      setText('');
      setTag(null);
      setPending(null);
      onEntryCreated();
    } catch (failure) {
      setError(getApiErrorMessage(failure));
    }
  }

  return (
    <Card className={styles.card}>
      <form className={styles.form} onSubmit={submit} aria-labelledby="diary-new-entry">
        <div className={styles.header}>
          <h2 id="diary-new-entry">Новая запись</h2>
          <time dateTime={time}>{time}</time>
        </div>
        <div className={styles.entryField}>
          <TextField as="textarea" label="Текст записи" value={text} onChange={(event) => setText(event.target.value)}
            placeholder={lastEmotion ? getEmotion(lastEmotion).placeholder : DEFAULT_PLACEHOLDER}
            readOnly={pending !== null || isSaving} required rows={3} />
        </div>
        <fieldset className={styles.tagField} disabled={pending !== null || isSaving}>
          <legend>Тег — по желанию</legend>
          <div className={styles.tags}>
            {orderedTags.map((name) => (
              <Chip key={name} pressed={tag === name} onClick={() => setTag(tag === name ? null : name)}>{name}</Chip>
            ))}
          </div>
          {tagsFailed && <p className="error">Не получилось загрузить теги.</p>}
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className={styles.footer}>
          <span><IconLock size={16} aria-hidden="true" />Записи видишь только ты</span>
          <Button type="submit" disabled={isSaving || !text.trim()}>
            <IconSend size={17} aria-hidden="true" />
            {isSaving ? 'Сохраняю…' : pending ? 'Повторить сохранение' : 'Сохранить запись'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
