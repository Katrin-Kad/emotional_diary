import { VARIANT } from './variant';

export const YM_ID = 109271946;

declare global {
  interface Window {
    ym?: (id: number, action: string, ...args: unknown[]) => void;
  }
}

type YmAction = 'hit' | 'reachGoal';

export const ym = (action: YmAction, ...args: unknown[]): void => {
  if (typeof window === 'undefined' || typeof window.ym !== 'function' || !YM_ID) return;
  if (action === 'reachGoal') {
    const [goalId, params] = args as [string, Record<string, unknown> | undefined];
    window.ym(YM_ID, action, goalId, { ...params, variant: VARIANT });
  } else {
    window.ym(YM_ID, action, ...args);
  }
};
