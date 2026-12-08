import type { Emotion } from './emotions';
import { VARIANT } from './variant';

export const YM_ID = 109271946;
const SCRIPT_ID = 'affecta-metrica';

function publicPageAddress(address: string) {
  return address.split(/[?#]/, 1)[0].replace(/\/diary\/entries\/[^/?#]+\/?$/i, '/diary/entries');
}

declare global {
  interface Window {
    ym?: (id: number, action: string, ...args: unknown[]) => void;
  }
}

export function initMetrica(): void {
  if (document.getElementById(SCRIPT_ID)) return;

  const queue: unknown[][] = [];
  window.ym ??= Object.assign((...args: unknown[]) => { queue.push(args); }, { a: queue, l: Date.now() });

  window.ym(YM_ID, 'init', {
    defer: true,
    ssr: true,
    webvisor: false,
    clickmap: false,
    referrer: publicPageAddress(document.referrer),
    url: publicPageAddress(window.location.origin + window.location.pathname),
    accurateTrackBounce: true,
    trackLinks: true,
  });

  const abCookie = document.cookie.split('; ').find((cookie) => cookie.startsWith('ab='));
  const abVariant = abCookie?.split('=')[1] || 'unknown';
  window.ym(YM_ID, 'userParams', { ab_variant: abVariant });
  window.ym(YM_ID, 'params', { ab_variant: abVariant });

  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.src = `https://mc.yandex.ru/metrika/tag.js?id=${YM_ID}`;
  script.async = true;
  document.head.append(script);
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
    window.ym(YM_ID, action, publicPageAddress(target), { referer: publicPageAddress(document.referrer) });
  }
}
