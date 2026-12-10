import { configureStore } from '@reduxjs/toolkit';
import { vi } from 'vitest';
import { baseApi } from '../../../frontend/app/shared/api/baseApi';
import type { EmotionStats, PeriodStats, StatsPeriod } from '../../../frontend/app/shared/api/stats/statsApi';
import { EMOTIONS, type Emotion } from '../../../frontend/app/shared/helpers/emotions';

function emotionCounts(emotion: Emotion, count: number): EmotionStats {
  return Object.fromEntries(EMOTIONS.map(({ id }) => [id, id === emotion ? count : 0])) as EmotionStats;
}

export function samplePeriod(period: StatsPeriod, tag?: string | null): PeriodStats {
  const count = { week: 2, month: 4, all: 8 }[period];
  const emotion = { week: 'грусть', month: 'счастье', all: 'страх' }[period] as Emotion;
  const byEmotion = emotionCounts(emotion, tag ? 1 : count);
  const recent = { date: '2026-11-09', entries: count };
  const top = { topEmotions: [emotion], moreEmotions: 1 };

  return {
    summary: { entries: count + 1, activeDays: count / 2, streak: count / 2 },
    byEmotion,
    byDay: period === 'week'
      ? [{ ...recent, emotions: byEmotion }]
      : period === 'month'
        ? [{ ...recent, ...top }]
        : [{ ...recent, ...top, date: '2026-10-15' }, { ...recent, ...top }],
    matrix: {
      counts: { работа: emotionCounts(emotion, count), отдых: emotionCounts(emotion, 1) },
      totals: { работа: count + 1, отдых: 2 },
      max: count,
    },
    insight: { period, emotion, tag: 'работа', recommendation: 'Тестовый инсайт ' + period },
  };
}

export function mockStatsApi() {
  const request = Request;
  const calls: string[] = [];
  let pendingErrors = 0;
  vi.stubGlobal('Request', class extends request {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init);
    }
  });
  vi.stubGlobal('fetch', async ({ url }: Request) => {
    const { pathname, searchParams, search } = new URL(url);
    if (pathname !== '/stats') return Response.json({}, { status: 404 });

    calls.push(search);
    if (pendingErrors > 0) {
      pendingErrors--;
      return Response.json({}, { status: 500 });
    }
    return Response.json(samplePeriod(searchParams.get('period') as StatsPeriod, searchParams.get('tag')));
  });
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });

  return { calls, store, failNext: () => { pendingErrors++; } };
}
