import { baseApi } from '../baseApi';
import type { Emotion } from '../../helpers/emotions';

export type StatsPeriod = 'week' | 'month' | 'all';
export type EmotionStats = Record<Emotion, number>;

export interface StatsSummary {
  entries: number;
  activeDays: number;
  streak: number;
}

export interface Insight {
  period: StatsPeriod;
  emotion: Emotion | null;
  tag: string | null;
  recommendation: string | null;
}

export type StatsDay = { date: string; entries: number } & (
  { emotions: EmotionStats } | { topEmotions: Emotion[]; moreEmotions: number }
);

export interface StatsMatrix {
  counts: Record<string, EmotionStats>;
  totals: Record<string, number>;
  max: number;
}

export interface PeriodStats {
  summary: StatsSummary;
  byEmotion: EmotionStats;
  byDay: StatsDay[];
  matrix: StatsMatrix;
  insight: Insight;
}

export interface DiaryDay {
  date: string;
  emotions: Emotion[];
  today: boolean;
}

const diaryChanges = [{ type: 'Entries', id: 'LIST' }] as const;

export const statsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPeriodStats: builder.query<PeriodStats, { period: StatsPeriod; tag?: string }>({
      query: (params) => ({ url: '/stats', params }),
      providesTags: diaryChanges,
    }),
    getDiaryWeek: builder.query<DiaryDay[], string>({
      query: (end) => ({ url: '/stats/week', params: { end } }),
      providesTags: diaryChanges,
    }),
  }),
});

export const { useGetPeriodStatsQuery, useGetDiaryWeekQuery } = statsApi;
