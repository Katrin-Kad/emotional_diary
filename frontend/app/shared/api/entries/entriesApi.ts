import { baseApi } from '../baseApi';
import type { Emotion } from '../../helpers/emotions';

export type AdviceRating = 'up' | 'down';
export type MoodValue = -1 | 0 | 1 | null;
export type Advice = { id: string; text: string; opened: boolean; rating: AdviceRating | null };

export interface Entry {
  id: number;
  text: string;
  emotion: Emotion | null;
  score: number | null;
  confirm: EntryConfirmation | null;
  recommendation: string | null;
  advice: Advice | null;
  savedGood: boolean;
  tags: string[];
  createdAt: string;
}

export interface EntriesPage {
  timezone: string;
  data: Entry[];
  pagination: { page: number; limit: number; total: number };
}

export interface GetEntriesArgs {
  page?: number;
  limit?: number;
  date?: string;
  withEmotion?: boolean;
}

const HISTORY_PAGE_SIZE = 20;

export interface CreateEntryRequest {
  text: string;
  tag: string | null;
  guestDraftId?: string;
}

type HelpContact = { label: string; number: string; href: string };

export type CreateEntryResult = {
  id: number;
  guess: Emotion | null;
  confidence: number | null;
  top3: { emotion: Emotion; score: number }[];
  needsChoice: boolean;
} & ({ alarm: false } | { alarm: true; help: HelpContact[] });

export type EntryConfirmation = 'yes' | 'own' | 'later';

type ConfirmEntryRequest = { id: number; confirm: EntryConfirmation; emotion?: Emotion; careShown?: boolean };
type ConfirmEntryResult = { empathy: string | null; placeholder: string | null; advice: Advice | null };
type AdviceAction = { id: string; entryId: number };

export const entriesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getEntries: builder.query<EntriesPage, GetEntriesArgs>({
      query: ({ page = 1, limit = 10, date, withEmotion }) => ({
        url: '/entries',
        params: { page, limit, ...(date ? { date } : {}), ...(withEmotion ? { withEmotion } : {}) },
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Entries' as const, id })),
              { type: 'Entries' as const, id: 'LIST' },
            ]
          : [{ type: 'Entries' as const, id: 'LIST' }],
    }),
    getEntry: builder.query<Entry & { status: 'pending' | 'done' }, number>({
      query: (id) => `/entries/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Entries', id }],
    }),
    getEntryHistory: builder.infiniteQuery<EntriesPage, string | null, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: ({ pagination }) => pagination.page * pagination.limit < pagination.total
          ? pagination.page + 1 : undefined,
      },
      query: ({ queryArg: date, pageParam: page }) => ({
        url: '/entries',
        params: { page, limit: HISTORY_PAGE_SIZE, ...(date ? { date } : {}) },
      }),
      providesTags: (result) => [
        { type: 'Entries', id: 'LIST' },
        ...(result?.pages.flatMap(({ data }) => data.map(({ id }) => ({ type: 'Entries' as const, id }))) ?? []),
      ],
    }),
    createEntry: builder.mutation<CreateEntryResult, CreateEntryRequest>({
      query: (body) => ({ url: '/entries', method: 'POST', body }),
    }),
    confirmEntry: builder.mutation<ConfirmEntryResult, ConfirmEntryRequest>({
      query: ({ id, ...body }) => ({ url: `/entries/${id}/confirm`, method: 'PATCH', body }),
      invalidatesTags: (_result, error, { id }) => error ? [] : [
        { type: 'Entries', id: 'LIST' }, { type: 'Entries', id },
      ],
    }),
    saveMood: builder.mutation<{ value: MoodValue }, { id: number; value: MoodValue }>({
      query: ({ id, value }) => ({ url: `/entries/${id}/mood`, method: 'POST', body: { value } }),
    }),
    getGoodEntries: builder.query<{ count: number; quote: string | null }, void>({
      query: () => '/entries/good',
      providesTags: ['GoodJar'],
    }),
    saveGoodEntry: builder.mutation<{ savedGood: true }, number>({
      query: (id) => ({ url: `/entries/${id}/good`, method: 'POST' }),
      invalidatesTags: (_result, error, id) => error ? [] : ['GoodJar', { type: 'Entries', id }],
    }),
    getGoodMemory: builder.query<{ quote: string | null }, number>({
      query: (id) => `/entries/${id}/good-memory`,
    }),
    deleteEntry: builder.mutation<{ message: string }, number>({
      query: (id) => ({ url: `/entries/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, error, id) => error ? [] : ['GoodJar', { type: 'Entries', id }, { type: 'Entries', id: 'LIST' }],
    }),
    openAdvice: builder.mutation<Advice, AdviceAction>({
      query: ({ id, entryId }) => ({ url: `/advice/${encodeURIComponent(id)}/open`, method: 'POST', body: { entryId } }),
      invalidatesTags: (_result, error, { entryId }) => error ? [] : [{ type: 'Entries', id: entryId }],
    }),
    rateAdvice: builder.mutation<Advice, AdviceAction & { rating: AdviceRating }>({
      query: ({ id, ...body }) => ({ url: `/advice/${encodeURIComponent(id)}/rate`, method: 'POST', body }),
      invalidatesTags: (_result, error, { entryId }) => error ? [] : [{ type: 'Entries', id: entryId }],
    }),
  }),
});

export const {
  useGetEntriesQuery, useGetEntryQuery, useGetEntryHistoryInfiniteQuery, useCreateEntryMutation,
  useConfirmEntryMutation, useSaveMoodMutation, useDeleteEntryMutation,
  useGetGoodEntriesQuery, useSaveGoodEntryMutation, useLazyGetGoodMemoryQuery,
  useOpenAdviceMutation, useRateAdviceMutation,
} = entriesApi;
