import { baseApi } from '../baseApi';

export interface UiReaction {
  color: string;
  animation: string | null;
  placeholder?: string;
}

export const uiReactionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUiReaction: builder.query<UiReaction, string>({
      query: (emotion) => ({ url: '/ui-reaction', params: { emotion } }),
    }),
  }),
});

export const { useLazyGetUiReactionQuery } = uiReactionApi;
