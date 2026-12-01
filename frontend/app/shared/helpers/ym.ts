import type { Emotion } from './emotions';
import { VARIANT } from './variant';

export const YM_ID = 109271946;

declare global {
  interface Window {
    ym?: (id: number, action: string, ...args: unknown[]) => void;
  }
}

type GoalParams = {
  emotion?: Emotion;
  tags?: readonly string[];
};

export function ym(action: 'hit', pathname: string): void;
export function ym(action: 'reachGoal', goalId: string, params?: GoalParams): void;
export function ym(action: 'hit' | 'reachGoal', target: string, params?: GoalParams): void {
  if (typeof window === 'undefined' || typeof window.ym !== 'function') return;
  if (action === 'reachGoal') {
    const goalParams: GoalParams & { variant: typeof VARIANT } = { variant: VARIANT };
    if (params?.emotion !== undefined) goalParams.emotion = params.emotion;
    if (params?.tags !== undefined) goalParams.tags = params.tags;
    window.ym(YM_ID, action, target, goalParams);
  } else {
    window.ym(YM_ID, action, target);
  }
}
