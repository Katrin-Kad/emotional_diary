import { baseApi } from '../baseApi';
import type { Emotion } from '../../helpers/emotions';

export interface StatsSummary {
  totalEntries: number;
  activeDays: number;
  streak: number;
}

export type Insight =
  | { period: 'none'; emotion: null; tag: null; recommendation: null }
  | { period: '3days' | '7days' | 'all'; emotion: Emotion; tag: string | null; recommendation: string };

export type EmotionStats = Record<Emotion, number>;
export type TagStats = Record<string, number>;

export interface TrendPoint {
  date: string;
  emotions: Emotion[];
}

export interface DiaryDay extends TrendPoint {
  today: boolean;
}

export interface GetEmotionStatsArgs {
  date?: string;
  tag?: string | null;
}

export interface GetTagStatsArgs {
  date?: string;
}

export interface GetTrendsArgs {
  from?: string;
  to?: string;
}

const diaryChanges = [{ type: 'Entries', id: 'LIST' }] as const;

export const statsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStatsSummary: builder.query<StatsSummary, void>({
      query: () => '/stats/summary',
      providesTags: diaryChanges,
    }),
    getInsight: builder.query<Insight, void>({
      query: () => '/stats/insight',
      providesTags: diaryChanges,
    }),
    getEmotionStats: builder.query<EmotionStats, GetEmotionStatsArgs | void>({
      query: (args) => ({
        url: '/stats/emotions',
        params: { ...(args?.date ? { date: args.date } : {}), ...(args?.tag ? { tag: args.tag } : {}) },
      }),
      providesTags: diaryChanges,
    }),
    getTagStats: builder.query<TagStats, GetTagStatsArgs | void>({
      query: (args) => ({
        url: '/stats/tags',
        params: args?.date ? { date: args.date } : {},
      }),
      providesTags: diaryChanges,
    }),
    getTrends: builder.query<TrendPoint[], GetTrendsArgs>({
      query: ({ from, to }) => ({
        url: '/stats/trends',
        params: { ...(from ? { from } : {}), ...(to ? { to } : {}) },
      }),
      providesTags: diaryChanges,
    }),
    getDiaryWeek: builder.query<DiaryDay[], string>({
      query: (end) => ({ url: '/stats/week', params: { end } }),
      providesTags: diaryChanges,
    }),
  }),
});

export const {
  useGetStatsSummaryQuery,
  useGetInsightQuery,
  useGetEmotionStatsQuery,
  useGetTagStatsQuery,
  useGetTrendsQuery,
  useGetDiaryWeekQuery,
} = statsApi;
