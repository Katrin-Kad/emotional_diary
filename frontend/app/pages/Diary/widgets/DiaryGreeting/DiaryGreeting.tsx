import { useEffect, useRef, useState } from 'react';
import Ghost from '../../../../components/Ghost/Ghost';
import { greeting } from '../../../../shared/helpers/diaryDates';
import GhostDialog from '../GhostDialog/GhostDialog';
import ReactionTint from '../GhostDialog/ReactionTint/ReactionTint';
import type { useGhostDialog } from '../GhostDialog/useGhostDialog';
import styles from './DiaryGreeting.module.css';

const BREATH_DURATION_MS = 30_000;

export default function DiaryGreeting({ now, timezone, flow }: {
  now: Date;
  timezone: string;
  flow: ReturnType<typeof useGhostDialog>;
}) {
  const [exercise, setExercise] = useState<{ entryId: number; active: boolean }>();
  const greetingElement = useRef<HTMLElement>(null);
  const { dialog } = flow;
  const reaction = dialog?.step === 'react' ? dialog : null;
  const effect = reaction?.effect;
  const currentExercise = reaction && reaction.entryId === exercise?.entryId ? exercise : undefined;
  const breathing = currentExercise?.active ?? false;
  const ghostState = breathing && effect ? 'breath'
    : dialog?.step === 'think' ? 'think'
    : effect && !currentExercise ? 'react' : 'idle';

  useEffect(() => {
    if (!currentExercise?.active) return;
    const timer = setTimeout(() => setExercise({ ...currentExercise, active: false }), BREATH_DURATION_MS);
    return () => clearTimeout(timer);
  }, [currentExercise]);

  const step = dialog?.step;
  useEffect(() => {
    if (step === 'think' && window.matchMedia?.('(max-width: 620px)').matches) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      greetingElement.current?.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  }, [step]);

  function closeDialog() {
    flow.close();
    document.getElementById('diary-entry-text')?.focus({ preventScroll: true });
  }

  return (
    <>
      {effect && reaction && (
        <ReactionTint key={effect.startedAt} emotion={reaction.emotion}
          x={effect.point.x} y={effect.point.y} startedAt={effect.startedAt} />
      )}
      <section className={styles.greeting} data-dialog={step} aria-label="Призрак" ref={greetingElement}>
        <div className={styles.greetingGhost}>
          <Ghost size={116} state={ghostState} emotion={reaction?.emotion} reactionId={effect?.startedAt} still={flow.mode !== 'full'} />
        </div>
        {dialog ? (
          <GhostDialog dialog={dialog} send={flow.send} showPicker={flow.showPicker} back={flow.back}
            retry={flow.retry} continueAfterCare={flow.continueAfterCare} close={closeDialog}
            breathing={breathing} startBreathing={(entryId) => setExercise({ entryId, active: true })} />
        ) : (
          <div>
            <h1 id="diary-greeting">{greeting(now, timezone)}</h1>
            <p>Как прошёл день? Запиши пару слов — Аффекта определит эмоцию.</p>
          </div>
        )}
      </section>
    </>
  );
}
