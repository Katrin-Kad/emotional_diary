import type { FormEvent } from 'react';
import { IconLock, IconSend } from '@tabler/icons-react';
import { Button, Card, Chip, TextField } from '../../../../components/ui';
import { useGetTagsQuery } from '../../../../shared/api/tags/tagsApi';
import type { CreateEntryRequest } from '../../../../shared/api/entries/entriesApi';
import styles from './NewEntryForm.module.css';

const DEFAULT_PLACEHOLDER = 'Что сегодня произошло? Опиши ситуацию и мысли любыми словами.';
const TAG_ORDER = ['учёба', 'работа', 'семья', 'отношения', 'друзья', 'здоровье', 'отдых'];

interface NewEntryFormProps {
  time: string;
  placeholder?: string;
  draft: CreateEntryRequest;
  waiting: boolean;
  error: string;
  onDraftChange: (draft: CreateEntryRequest) => void;
  onSubmit: (draft: CreateEntryRequest) => void;
}

export default function NewEntryForm({ time, placeholder, draft, waiting, error, onDraftChange, onSubmit }: NewEntryFormProps) {
  const { data: tags = [], isError: tagsFailed } = useGetTagsQuery();
  const { text, tag } = draft;
  const orderedTags = TAG_ORDER.filter((name) => tags.includes(name));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!waiting && text.trim()) onSubmit({ text: text.trim(), tag });
  }

  return (
    <Card className={styles.card}>
      <form className={styles.form} onSubmit={submit} aria-labelledby="diary-new-entry">
        <div className={styles.header}>
          <h2 id="diary-new-entry">Новая запись</h2>
          <time dateTime={time}>{time}</time>
        </div>
        <div className={styles.entryField}>
          <TextField as="textarea" id="diary-entry-text" label="Текст записи"
            value={waiting ? '' : text} onChange={(event) => onDraftChange({ ...draft, text: event.target.value })}
            placeholder={waiting ? 'Сначала ответь призраку — и можно писать дальше' : placeholder ?? DEFAULT_PLACEHOLDER}
            disabled={waiting} required rows={3} />
        </div>
        <fieldset className={styles.tagField} disabled={waiting}>
          <legend>Тег — по желанию</legend>
          <div className={styles.tags}>
            {orderedTags.map((name) => (
              <Chip key={name} pressed={tag === name}
                onClick={() => onDraftChange({ ...draft, tag: tag === name ? null : name })}>{name}</Chip>
            ))}
          </div>
          {tagsFailed && <p className="error">Не получилось загрузить теги.</p>}
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className={styles.footer}>
          <span><IconLock size={16} aria-hidden="true" />Записи видишь только ты</span>
          <Button type="submit" disabled={waiting || !text.trim()}>
            <IconSend size={17} aria-hidden="true" />
            Сохранить запись
          </Button>
        </div>
      </form>
    </Card>
  );
}
