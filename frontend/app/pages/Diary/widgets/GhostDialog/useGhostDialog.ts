import { useCallback, useRef, useState } from 'react';
import { preloadGhostReaction } from '../../../../components/Ghost/ghostAssets';
import { useConfirmEntryMutation, useCreateEntryMutation, type Advice, type CreateEntryRequest, type CreateEntryResult } from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { getEmotion, type Emotion } from '../../../../shared/helpers/emotions';
import { ym } from '../../../../shared/helpers/ym';

import type { ResponseMode } from '../../../../shared/api/profile/profileApi';
type Point = { x: number; y: number };
export type Answer = { confirm: 'yes' | 'own'; emotion: Emotion } | { confirm: 'later' };
type PendingPrompt = {
  text: string;
  entry: CreateEntryResult;
};
export type EntryPrompt = PendingPrompt & {
  step: 'ask' | 'low' | 'pick';
  previous?: 'ask' | 'low';
  attempt?: { answer: Answer; point: Point; failed: boolean };
};
export type Dialog =
  | { step: 'think'; text: string }
  | (PendingPrompt & { step: 'care'; entry: Extract<CreateEntryResult, { alarm: true }> })
  | EntryPrompt
  | { step: 'later'; guess: Emotion | null }
  | { step: 'react'; entryId: number; advice: Advice | null; emotion: Emotion; empathy: string; placeholder: string; effect: { point: Point; startedAt: number } | null };

function makePrompt(entry: CreateEntryResult, text: string): EntryPrompt {
  return { step: !entry.guess || entry.needsChoice ? 'low' : 'ask', text, entry };
}

export function useGhostDialog(onCompleted: () => void, mode: ResponseMode) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = useCallback(() => setDialog(null), []);
  const [error, setError] = useState('');
  const [createEntry] = useCreateEntryMutation();
  const [confirmEntry] = useConfirmEntryMutation();
  const requestInFlight = useRef(false);
  const tag = useRef<string | null>(null);

  const waiting = dialog !== null && dialog.step !== 'react' && dialog.step !== 'later';
  const prompt = dialog && (dialog.step === 'ask' || dialog.step === 'low' || dialog.step === 'pick') ? dialog : null;

  async function submit(draft: CreateEntryRequest) {
    if (waiting || requestInFlight.current) return false;
    requestInFlight.current = true;
    tag.current = draft.tag;
    setError('');
    setDialog({ step: 'think', text: draft.text });
    try {
      const entry = await createEntry(draft).unwrap();
      setDialog(entry.alarm ? { step: 'care', text: draft.text, entry } : makePrompt(entry, draft.text));
      return true;
    } catch (failure) {
      setDialog(null);
      setError(getApiErrorMessage(failure));
      return false;
    } finally {
      requestInFlight.current = false;
    }
  }

  function continueAfterCare() {
    if (dialog?.step === 'care') setDialog(makePrompt(dialog.entry, dialog.text));
  }

  async function send(answer: Answer, point: Point) {
    if (!prompt || requestInFlight.current) return;
    requestInFlight.current = true;
    const attempt = { answer, point, failed: false };
    const careShown = prompt.entry.alarm;
    const animate = mode === 'full' && !careShown;
    setDialog({ ...prompt, attempt });
    if (animate && answer.confirm !== 'later') preloadGhostReaction(answer.emotion);
    try {
      const response = await confirmEntry({ id: prompt.entry.id, ...answer, ...(careShown ? { careShown } : {}) }).unwrap();
      const emotion = answer.confirm === 'later' ? prompt.entry.guess : answer.emotion;
      ym('reachGoal', 'entry_submitted', { emotion: emotion ?? undefined, tags: tag.current ? [tag.current] : [] });
      const noReaction = answer.confirm !== 'later' && !response.empathy && !response.placeholder && !response.advice;
      if (mode === 'off' || noReaction) {
        close();
      } else if (answer.confirm === 'later') {
        setDialog({ step: 'later', guess: prompt.entry.guess });
      } else {
        const { empathy, placeholder } = getEmotion(answer.emotion);
        setDialog({
          step: 'react',
          entryId: prompt.entry.id,
          advice: response.advice ?? null,
          emotion: answer.emotion,
          empathy: response.empathy ?? empathy,
          placeholder: response.placeholder ?? placeholder,
          effect: animate ? { point, startedAt: Date.now() } : null,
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

  return { dialog, error, waiting, mode, submit, send, continueAfterCare, showPicker, back, retry, close };
}
