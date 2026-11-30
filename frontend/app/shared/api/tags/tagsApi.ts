import { baseApi } from '../baseApi';

export const tagsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTags: builder.query<string[], void>({
      query: () => '/tags',
    }),
  }),
});

export const { useGetTagsQuery } = tagsApi;
