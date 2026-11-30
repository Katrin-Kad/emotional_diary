import { baseApi } from '../baseApi';

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  gender: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface User {
  id: number;
  email: string;
  name: string | null;
  gender: string | null;
}

export interface LoginResult {
  message: string;
  name: string | null;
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
    checkSession: builder.query<void, void>({
      query: () => ({ url: '/entries', method: 'GET', params: { page: 1, limit: 1 } }),
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useLogoutMutation,
  useLazyCheckSessionQuery,
} = authApi;
