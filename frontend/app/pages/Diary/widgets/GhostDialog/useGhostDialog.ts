import { useRef, useState } from 'react';
import { preloadGhostReaction } from '../../../../components/Ghost/ghostAssets';
import { useConfirmEntryMutation, useCreateEntryMutation, type Advice, type CreateEntryRequest, type CreateEntryResult } from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { getEmotion, type Emotion } from '../../../../shared/helpers/emotions';
import { ym } from '../../../../shared/helpers/ym';

type ReactionMode = 'full' | 'calm' | 'off';
type Point = { x: number; y: number };
export type Answer = { confirm: 'yes' | 'own'; emotion: Emotion } | { confirm: 'later' };
export type EntryPrompt = {
  step: 'ask' | 'low' | 'pick';
  previous?: 'ask' | 'low';
  text: string;
  entry: CreateEntryResult;
  attempt?: { answer: Answer; point: Point; failed: boolean };
};
export type Dialog =
  | { step: 'think'; text: string }
  | EntryPrompt
  | { step: 'later'; guess: Emotion | null }
  | { step: 'react'; entryId: number; advice: Advice | null; emotion: Emotion; empathy: string; placeholder: string; effect: { point: Point; startedAt: number } | null };

export function useGhostDialog(onCompleted: () => void, mode: ReactionMode = 'full') {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState('');
  const [createEntry] = useCreateEntryMutation();
  const [confirmEntry] = useConfirmEntryMutation();
  const requestInFlight = useRef(false);
  const tag = useRef<string | null>(null);

  const waiting = dialog !== null && dialog.step !== 'react' && dialog.step !== 'later';
  const prompt = dialog && (dialog.step === 'ask' || dialog.step === 'low' || dialog.step === 'pick') ? dialog : null;

  async function submit(draft: CreateEntryRequest) {
    if (waiting || requestInFlight.current) return;
    requestInFlight.current = true;
    tag.current = draft.tag;
    setError('');
    setDialog({ step: 'think', text: draft.text });
    try {
      const entry = await createEntry(draft).unwrap();
      setDialog({ step: !entry.guess || entry.needsChoice ? 'low' : 'ask', text: draft.text, entry });
    } catch (failure) {
      setDialog(null);
      setError(getApiErrorMessage(failure));
    } finally {
      requestInFlight.current = false;
    }
  }

  async function send(answer: Answer, point: Point) {
    if (!prompt || requestInFlight.current) return;
    requestInFlight.current = true;
    const attempt = { answer, point, failed: false };
    setDialog({ ...prompt, attempt });
    if (mode === 'full' && answer.confirm !== 'later') preloadGhostReaction(answer.emotion);
    try {
      const response = await confirmEntry({ id: prompt.entry.id, ...answer }).unwrap();
      const emotion = answer.confirm === 'later' ? prompt.entry.guess : answer.emotion;
      ym('reachGoal', 'entry_submitted', { emotion: emotion ?? undefined, tags: tag.current ? [tag.current] : [] });
      if (answer.confirm === 'later') {
        setDialog({ step: 'later', guess: prompt.entry.guess });
      } else {
        const { empathy, placeholder } = getEmotion(answer.emotion);
        setDialog({
          step: 'react',
          entryId: prompt.entry.id,
          advice: response.advice ?? null,
          emotion: answer.emotion,
          empathy: mode === 'off' ? 'Записал.' : response.empathy ?? empathy,
          placeholder: response.placeholder ?? placeholder,
          effect: mode === 'full' ? { point, startedAt: Date.now() } : null,
        });
      }
      onCompleted();
    } catch {
      setDialog({ ...prompt, attempt: { ...attempt, failed: true } });
    } finally {
      requestInFlight.current = false;
    }
  }

  function showPicker() {
    if (prompt && prompt.step !== 'pick' && !prompt.attempt) {
      setDialog({ ...prompt, step: 'pick', previous: prompt.step });
    }
  }

  function back() {
    if (prompt?.step === 'pick' && prompt.previous && !prompt.attempt) {
      setDialog({ ...prompt, step: prompt.previous });
    }
  }

  function retry() {
    if (prompt?.attempt?.failed) void send(prompt.attempt.answer, prompt.attempt.point);
  }

  return { dialog, error, waiting, submit, send, showPicker, back, retry, close: () => setDialog(null) };
}
