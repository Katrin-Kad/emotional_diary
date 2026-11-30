import { baseApi } from '../baseApi';

export interface Strategy {
  name: string;
  duration: number;
  icon: string;
  description: string;
  type: string;
  recommended: boolean;
}

export interface StrategiesResponse {
  sphere: string | null;
  empathy: string;
  strategies: Strategy[];
}

export interface GetStrategiesArgs {
  emotion: string;
  tag?: string | null;
}

export const strategiesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStrategies: builder.query<StrategiesResponse, GetStrategiesArgs>({
      query: ({ emotion, tag }) => ({
        url: '/strategies',
        params: { emotion, ...(tag ? { tag } : {}) },
      }),
    }),
  }),
});

export const { useGetStrategiesQuery } = strategiesApi;
