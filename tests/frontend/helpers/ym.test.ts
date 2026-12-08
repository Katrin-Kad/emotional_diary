// Приватность Метрики. Проверяем параметры событий, очистку адресов и отключение карты кликов.
import { afterEach, expect, test, vi } from 'vitest';
import { VARIANT } from '../../../frontend/app/shared/helpers/variant';
import { initMetrica, ym, YM_ID } from '../../../frontend/app/shared/helpers/ym';

afterEach(() => vi.unstubAllGlobals());

test('forwards only approved goal parameters to Metrica', () => {
  // Поля записи и другие произвольные параметры отбрасываются перед отправкой события.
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
    [
      YM_ID,
      'reachGoal',
      'entry_submitted',
      { emotion: 'грусть', tags: ['друзья'], variant: VARIANT },
    ],
    [YM_ID, 'reachGoal', 'tab_diary', { variant: VARIANT }],
    [YM_ID, 'hit', '/diary', { referer: '' }],
  ]);
});

test('omits entry IDs and history filters from analytics URLs', () => {
  // Адрес страницы для аналитики сохраняет только общий маршрут.
  const metrica = vi.fn();
  vi.stubGlobal('ym', metrica);
  const oldUrl = window.location.href;
  const referrer = vi
    .spyOn(document, 'referrer', 'get')
    .mockReturnValue(window.location.origin + '/diary/entries/42?refine=1');
  try {
    window.history.replaceState(null, '', '/diary/entries/37?refine=1');
    initMetrica();
    expect(metrica).toHaveBeenCalledWith(
      YM_ID,
      'init',
      expect.objectContaining({
        url: window.location.origin + '/diary/entries',
        referrer: window.location.origin + '/diary/entries',
        clickmap: false,
      }),
    );
    ym('hit', '/diary/entries/37?refine=1');
    ym('hit', '/DIARY/ENTRIES/38/');
    ym('hit', '/diary/history?date=2026-12-08');
    expect(metrica.mock.calls.slice(-3)).toEqual([
      [YM_ID, 'hit', '/diary/entries', { referer: window.location.origin + '/diary/entries' }],
      [YM_ID, 'hit', '/diary/entries', { referer: window.location.origin + '/diary/entries' }],
      [YM_ID, 'hit', '/diary/history', { referer: window.location.origin + '/diary/entries' }],
    ]);
  } finally {
    window.history.replaceState(null, '', oldUrl);
    referrer.mockRestore();
    document.getElementById('affecta-metrica')?.remove();
  }
});
