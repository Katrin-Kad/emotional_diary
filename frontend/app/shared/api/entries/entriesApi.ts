import { baseApi } from '../baseApi';
import type { Emotion } from '../../helpers/emotions';

export interface Entry {
  id: number;
  text: string;
  emotion: Emotion | null;
  score: number | null;
  confirm: EntryConfirmation | null;
  recommendation: string | null;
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

export interface CreateEntryRequest {
  text: string;
  tag: string | null;
}

export interface CreateEntryResult {
  id: number;
  guess: Emotion | null;
  confidence: number | null;
  top3: { emotion: Emotion; score: number }[];
  alarm: boolean;
  needsChoice: boolean;
}

export type EntryConfirmation = 'yes' | 'own' | 'later';

type ConfirmEntryRequest = { id: number; confirm: EntryConfirmation; emotion?: Emotion };
type ConfirmEntryResult = { empathy: string | null; placeholder: string | null };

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
    createEntry: builder.mutation<CreateEntryResult, CreateEntryRequest>({
      query: (body) => ({ url: '/entries', method: 'POST', body }),
    }),
    confirmEntry: builder.mutation<ConfirmEntryResult, ConfirmEntryRequest>({
      query: ({ id, ...body }) => ({ url: `/entries/${id}/confirm`, method: 'PATCH', body }),
      invalidatesTags: (_result, error, { id }) => error ? [] : [
        { type: 'Entries', id: 'LIST' }, { type: 'Entries', id },
      ],
    }),
    deleteEntry: builder.mutation<{ message: string }, number>({
      query: (id) => ({ url: `/entries/${id}`, method: 'DELETE' }),
      invalidatesTags: [{ type: 'Entries', id: 'LIST' }],
    }),
  }),
});

export const { useGetEntriesQuery, useCreateEntryMutation, useConfirmEntryMutation, useDeleteEntryMutation } = entriesApi;
