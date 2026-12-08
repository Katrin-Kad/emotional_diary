// Поднимает дневник с настоящими маршрутами и отдельным Redux-хранилищем для каждого сценария.
import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { vi } from 'vitest';
import { baseApi } from '../../../../frontend/app/shared/api/baseApi';
import auth, { setSession } from '../../../../frontend/app/shared/store/auth/authSlice';
import Diary from '../../../../frontend/app/pages/Diary/Diary';
import DiaryEntry from '../../../../frontend/app/pages/DiaryEntry/DiaryEntry';
import DiaryHistory from '../../../../frontend/app/pages/DiaryHistory/DiaryHistory';
import { timezone } from './fakeDiaryApi';

function BrowserBack() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Назад браузера
    </button>
  );
}

export function openDiary(path = '/diary') {
  const store = configureStore({
    reducer: { auth, [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });
  store.dispatch(setSession({ timezone }));
  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <BrowserBack />
        <Routes>
          <Route path="/diary" element={<Diary />}>
            <Route path="history" element={<DiaryHistory />} />
            <Route path="entries/:entryId" element={<DiaryEntry />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return Object.assign(
    () => {
      view.unmount();
      store.dispatch(baseApi.util.resetApiState());
    },
    { store },
  );
}

export function cleanUpDiary() {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
}

export const fillDraft = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(
    screen.getByRole('textbox', { name: 'Текст записи' }),
    'Синтетический ответ',
  );
  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));
};
