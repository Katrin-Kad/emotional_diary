import { baseApi } from '../baseApi';
import type { Emotion } from '../../helpers/emotions';

export interface Entry {
  id: number;
  text: string;
  emotion: Emotion;
  score: number | null;
  recommendation: string;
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
}

export interface CreateEntryRequest {
  text: string;
  tags: string[];
}

export interface CreateEntryResult {
  entryId: number;
  emotion: Emotion;
  score: number;
  recommendation: string;
}

export const entriesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getEntries: builder.query<EntriesPage, GetEntriesArgs>({
      query: ({ page = 1, limit = 10, date }) => ({
        url: '/entries',
        params: { page, limit, ...(date ? { date } : {}) },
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
      invalidatesTags: [{ type: 'Entries', id: 'LIST' }],
    }),
    deleteEntry: builder.mutation<{ message: string }, number>({
      query: (id) => ({ url: `/entries/${id}`, method: 'DELETE' }),
      invalidatesTags: [{ type: 'Entries', id: 'LIST' }],
    }),
  }),
});

export const { useGetEntriesQuery, useCreateEntryMutation, useDeleteEntryMutation } = entriesApi;
