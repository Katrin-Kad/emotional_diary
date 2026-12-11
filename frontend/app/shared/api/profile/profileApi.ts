import { baseApi } from '../baseApi';

export type ResponseMode = 'full' | 'calm' | 'off';
export const genderOptions = ['Мужской', 'Женский', 'Другой'] as const;
export type Gender = (typeof genderOptions)[number] | null;

export function parseGender(value: string): Gender {
  return genderOptions.find((gender) => gender === value) ?? null;
}
export interface ProfileSettings {
  response_mode: ResponseMode;
  gender: Gender;
  maskedEmail: string;
  reminders: { enabled: boolean };
}

export type ExportPeriod = 'week' | 'month' | 'quarter' | 'all';
export type ExportFormat = 'pdf' | 'csv';
export interface DiaryExportJob {
  id: string;
  period: 'quarter' | 'all';
  format: ExportFormat;
  status: 'pending' | 'running' | 'ready' | 'failed';
  expiresAt: string;
}

const settingsTag = [{ type: 'Settings' }] as const;

export const profileApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSettings: builder.query<ProfileSettings, void>({
      query: () => '/me/settings',
      providesTags: settingsTag,
    }),
    patchSettings: builder.mutation<ProfileSettings, Partial<Omit<ProfileSettings, 'maskedEmail'>>>({
      query: (body) => ({ url: '/me/settings', method: 'PATCH', body }),
      invalidatesTags: (_result, error) => error ? [] : settingsTag,
    }),
    changePassword: builder.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/me/password', method: 'PATCH', body }),
    }),
    getDiaryExports: builder.query<DiaryExportJob[], void>({
      query: () => '/me/export',
      providesTags: ['DiaryExports'],
    }),
    deleteEntries: builder.mutation<void, void>({
      query: () => ({ url: '/me/entries', method: 'DELETE' }),
      invalidatesTags: (_result, error) => error ? [] : ['Entries', 'GoodJar', 'DiaryExports'],
    }),
    deleteAccount: builder.mutation<void, { password: string }>({
      query: (body) => ({ url: '/me/account', method: 'DELETE', body }),
    }),
  }),
});

export const {
  useGetSettingsQuery, usePatchSettingsMutation, useChangePasswordMutation,
  useGetDiaryExportsQuery, useDeleteEntriesMutation, useDeleteAccountMutation,
} = profileApi;
