import { afterEach, expect, test, vi } from 'vitest';
import { VARIANT } from './variant';
import { ym, YM_ID } from './ym';

afterEach(() => vi.unstubAllGlobals());

test('forwards only approved goal parameters to Metrica', () => {
  const metrica = vi.fn();
  vi.stubGlobal('ym', metrica);
  const params = {
    emotion: 'грусть' as const,
    tags: ['друзья'],
    text: 'Тестовый текст записи',
    recommendation: 'Тестовый совет',
  };

  ym('reachGoal', 'entry_submitted', params);
  ym('reachGoal', 'tab_diary');
  ym('hit', '/diary');

  expect(metrica.mock.calls).toEqual([
    [YM_ID, 'reachGoal', 'entry_submitted', { emotion: 'грусть', tags: ['друзья'], variant: VARIANT }],
    [YM_ID, 'reachGoal', 'tab_diary', { variant: VARIANT }],
    [YM_ID, 'hit', '/diary'],
  ]);
});
