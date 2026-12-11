import { baseApi } from '../baseApi';
import type { Gender } from '../profile/profileApi';
import type { EntriesPage } from '../entries/entriesApi';

export interface RegisterRequest {
  email: string;
  password: string;
  gender?: Gender;
  timezone?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  timezone?: string;
}

export interface User {
  id: number;
  email: string;
}

export interface LoginResult {
  message: string;
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    register: builder.mutation<User, RegisterRequest>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),
    login: builder.mutation<LoginResult, LoginRequest>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),
    logout: builder.mutation<{ message: string }, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    checkSession: builder.query<Pick<EntriesPage, 'timezone'>, void>({
      query: () => ({ url: '/entries', method: 'GET', params: { page: 1, limit: 1 } }),
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useLogoutMutation,
  useCheckSessionQuery,
} = authApi;
