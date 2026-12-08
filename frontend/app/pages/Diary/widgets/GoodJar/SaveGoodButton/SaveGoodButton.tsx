import { IconCheck, IconHeart } from '@tabler/icons-react';
import { Chip } from '../../../../../components/ui';
import { useSaveGoodEntryMutation } from '../../../../../shared/api/entries/entriesApi';
import styles from '../GoodJar.module.css';

export default function SaveGoodButton({ entryId, savedGood = false }: { entryId: number; savedGood?: boolean }) {
  const [save, mutation] = useSaveGoodEntryMutation();
  const saved = savedGood || mutation.isSuccess;

  return (
    <>
      <Chip className={styles.action} pressed={saved} disabled={saved || mutation.isLoading}
        onClick={() => { void save(entryId); }}>
        {saved ? <IconCheck className={styles.saved} size={15} aria-hidden="true" />
          : <IconHeart className={styles.heart} size={15} aria-hidden="true" />}
        {saved ? 'В копилке хорошего' : 'В копилку хорошего'}
      </Chip>
      {mutation.isError && <p className="error" role="alert">Не получилось сохранить, попробуй ещё раз</p>}
    </>
  );
}
