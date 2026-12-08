// Дневник. Проверяем сохранение, ответы призраку, заботу, советы, копилку, историю, уточнение и удаление.
import { configureStore } from '@reduxjs/toolkit';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { baseApi } from '../../../frontend/app/shared/api/baseApi';
import type { Advice, AdviceRating, CreateEntryResult, Entry, MoodValue } from '../../../frontend/app/shared/api/entries/entriesApi';
import { statsApi } from '../../../frontend/app/shared/api/stats/statsApi';
import { getEmotion } from '../../../frontend/app/shared/helpers/emotions';
import { localDate } from '../../../frontend/app/shared/helpers/date';
import auth, { setSession } from '../../../frontend/app/shared/store/auth/authSlice';
import Diary from '../../../frontend/app/pages/Diary/Diary';
import DiaryEntryRoute from '../../../frontend/app/pages/Diary/DiaryEntryRoute';
import DiaryHistory from '../../../frontend/app/pages/Diary/DiaryHistory';
import { shiftDay } from '../../../frontend/app/pages/Diary/diaryDates';

const timezone = 'Europe/Moscow';
const today = localDate(timezone);
const originalRequest = Request;

function installApi(initialEntries: Entry[] = [], {
  failFirstConfirmation = false,
  failFirstMood = false,
  failFirstDeletion = false,
  guess = 'грусть',
  needsChoice = false,
  beforeCreated,
  beforeConfirmed,
  advice = null,
  help,
}: {
  failFirstConfirmation?: boolean;
  failFirstMood?: boolean;
  failFirstDeletion?: boolean;
  guess?: CreateEntryResult['guess'];
  needsChoice?: boolean;
  beforeCreated?: Promise<void>;
  beforeConfirmed?: Promise<void>;
  advice?: Advice | null;
  help?: Extract<CreateEntryResult, { alarm: true }>['help'];
} = {}) {
  const entries = [...initialEntries];
  const saved = initialEntries.filter((entry) => entry.savedGood);
  const writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
  let pending: Entry | undefined;

  vi.stubGlobal('Request', class extends originalRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init);
    }
  });
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === '/tags') return Response.json(['учёба', 'работа', 'семья']);
    if (url.pathname === '/stats/week') {
      const end = url.searchParams.get('end') ?? today;
      return Response.json(Array.from({ length: 7 }, (_, index) => {
        const date = shiftDay(end, index - 6);
        const emotions = entries.filter((entry) => localDate(timezone, new Date(entry.createdAt)) === date)
          .map(({ emotion }) => emotion).filter(Boolean);
        return { date, emotions: [...new Set(emotions)], today: date === today };
      }));
    }
    if (request.method === 'GET' && url.pathname === '/entries') {
      const date = url.searchParams.get('date');
      const limit = Number(url.searchParams.get('limit'));
      const page = Number(url.searchParams.get('page'));
      const withEmotion = url.searchParams.get('withEmotion') === 'true';
      const filtered = entries.filter((entry) =>
        (!date || localDate(timezone, new Date(entry.createdAt)) === date) && (!withEmotion || entry.emotion),
      );
      return Response.json({ timezone, data: filtered.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: filtered.length } });
    }
    if (request.method === 'GET' && url.pathname === '/entries/good') {
      return Response.json({ count: saved.length, quote: saved[0]?.text ?? null });
    }
    if (request.method === 'GET' && url.pathname === '/entries/8/good-memory') {
      return Response.json({ quote: saved[0]?.text ?? null });
    }
    if (request.method === 'POST' && url.pathname.endsWith('/good')) {
      writes.push({ method: request.method, path: url.pathname, body: {} });
      const entry = entries.find(({ id }) => url.pathname === `/entries/${id}/good`);
      if (!entry) return Response.json({}, { status: 404 });
      if (!entry.savedGood) {
        entry.savedGood = true;
        saved.unshift(entry);
      }
      return Response.json({ savedGood: true });
    }
    if (url.pathname === '/stats/emotions') {
      const date = url.searchParams.get('date');
      const matching = entries.filter((entry) => !date || localDate(timezone, new Date(entry.createdAt)) === date);
      return Response.json(Object.fromEntries(['грусть', 'счастье', 'страх'].map((emotion) => [
        emotion, matching.filter((entry) => entry.emotion === emotion).length,
      ])));
    }
    if (url.pathname === '/strategies') {
      return Response.json({ sphere: 'ресурс', empathy: '', strategies: [
        { name: 'Тестовая стратегия', type: 'телесная', duration: 5, icon: 'ti-wind', recommended: true },
      ] });
    }
    if (/^\/entries\/\d+$/.test(url.pathname)) {
      const index = entries.findIndex(({ id }) => url.pathname === `/entries/${id}`);
      if (index < 0) return Response.json({ error: 'Entry not found' }, { status: 404 });
      if (request.method === 'GET') return Response.json({ ...entries[index], status: 'done' });
      if (request.method === 'DELETE') {
        writes.push({ method: request.method, path: url.pathname, body: {} });
        if (failFirstDeletion) {
          failFirstDeletion = false;
          return Response.json({ error: 'Ошибка соединения' }, { status: 503 });
        }
        const [deleted] = entries.splice(index, 1);
        const savedIndex = saved.indexOf(deleted);
        if (savedIndex >= 0) saved.splice(savedIndex, 1);
        return Response.json({ message: 'Deleted' });
      }
    }
    const body = await request.json() as {
      text?: string; tag?: string; emotion?: Entry['emotion']; confirm?: Entry['confirm'];
      entryId?: number; rating?: AdviceRating; value?: MoodValue;
    };
    writes.push({ method: request.method, path: url.pathname, body });
    if (request.method === 'POST' && url.pathname === '/entries') {
      await beforeCreated;
      pending = makeEntry(8, body.text ?? '', guess, null, new Date(), body.tag ? [body.tag] : []);
      const top3 = guess ? [{ emotion: 'грусть', score: 0.45 }, { emotion: 'страх', score: 0.35 }, { emotion: 'гнев', score: 0.2 }] : [];
      return Response.json({ id: 8, guess, confidence: guess ? needsChoice ? 0.45 : 0.9 : null, top3, alarm: Boolean(help), ...(help ? { help } : {}), needsChoice }, { status: 201 });
    }
    if (request.method === 'PATCH' && url.pathname.endsWith('/confirm')) {
      await beforeConfirmed;
      if (failFirstConfirmation) {
        failFirstConfirmation = false;
        return Response.json({ error: 'Ошибка соединения' }, { status: 503 });
      }
      if (pending) {
        pending.emotion = body.emotion ?? pending.emotion;
        pending.confirm = body.confirm ?? null;
        pending.advice = body.confirm === 'later' ? null : advice;
        entries.unshift(pending);
        pending = undefined;
      } else {
        const entry = entries.find(({ id }) => url.pathname === `/entries/${id}/confirm`);
        if (entry) {
          entry.emotion = body.emotion ?? null;
          entry.confirm = body.confirm ?? null;
        }
      }
      const emotion = body.emotion ? getEmotion(body.emotion) : null;
      return Response.json({ empathy: emotion?.empathy ?? null, placeholder: emotion?.placeholder ?? null,
        advice: body.confirm === 'later' ? null : advice });
    }
    if (request.method === 'POST' && url.pathname === '/entries/8/mood') {
      if (failFirstMood) {
        failFirstMood = false;
        return Response.json({}, { status: 503 });
      }
      return Response.json({ value: body.value });
    }
    if (request.method === 'POST' && url.pathname.startsWith('/advice/')) {
      const entry = entries.find(({ id }) => id === body.entryId);
      if (!entry?.advice) return Response.json({}, { status: 404 });
      entry.advice = { ...entry.advice, opened: true, rating: body.rating ?? entry.advice.rating };
      return Response.json(entry.advice);
    }
    throw new Error(`Unexpected request ${request.method} ${url.pathname}`);
  });
  return writes;
}

function makeEntry(id: number, text: string, emotion: Entry['emotion'], confirm: Entry['confirm'], time: Date, tags: string[] = []): Entry {
  return { id, text, emotion, confirm, score: 0.9, recommendation: null, advice: null, savedGood: false, tags, createdAt: time.toISOString() };
}

function BrowserBack() {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate(-1)}>Назад браузера</button>;
}

function openDiary(path = '/diary') {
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
            <Route path="entries/:entryId" element={<DiaryEntryRoute />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return Object.assign(() => {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
  }, { store });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// Сохранение записи, подтверждение эмоции и маскировка текста.
test('asks before confirming the guess, preserves the placeholder and masks the quote and record', async () => {
  const writes = installApi();
  const user = userEvent.setup();
  const close = openDiary();
  expect(await screen.findByText('Сегодня пока пусто. Как прошёл день?')).toBeTruthy();
  const field = screen.getByRole('textbox', { name: 'Текст записи' });
  expect(field.classList.contains('ym-disable-keys')).toBe(true);
  expect(field.getAttribute('placeholder')).toMatch(/Что сегодня произошло/);
  const work = await screen.findByRole('button', { name: 'работа' });
  const family = screen.getByRole('button', { name: 'семья' });
  await user.click(work);
  await user.click(family);
  expect(work.getAttribute('aria-pressed')).toBe('false');
  await user.click(family);
  expect(family.getAttribute('aria-pressed')).toBe('false');
  await user.click(work);
  await user.type(field, 'Синтетическая запись');
  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));

  expect((await screen.findByText('«Синтетическая запись»')).classList.contains('ym-hide-content')).toBe(true);
  expect((field as HTMLTextAreaElement).disabled).toBe(true);
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(screen.queryByText('Синтетическая запись')).toBeNull();
  await user.click(await screen.findByRole('button', { name: 'Да' }));

  expect((await screen.findByText('Синтетическая запись')).classList.contains('ym-hide-content')).toBe(true);
  expect(await screen.findByText('Понимаю. Грусти тоже нужно место.')).toBeTruthy();
  expect(writes).toEqual([
    { method: 'POST', path: '/entries', body: { text: 'Синтетическая запись', tag: 'работа' } },
    { method: 'PATCH', path: '/entries/8/confirm', body: { confirm: 'yes', emotion: 'грусть' } },
  ]);
  const updatedPlaceholder = 'Грусти тоже нужно место. Что ещё на душе?';
  await screen.findByPlaceholderText(updatedPlaceholder);
  close();
  const closeReloaded = openDiary();
  expect(await screen.findByPlaceholderText(updatedPlaceholder)).toBeTruthy();
  closeReloaded();
});

test('retries confirmation with the same id when the second request fails', async () => {
  const writes = installApi([], { failFirstConfirmation: true });
  const user = userEvent.setup();
  const close = openDiary();
  await user.type(screen.getByRole('textbox', { name: 'Текст записи' }), 'Повтор сохранения');
  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Не получилось сохранить, попробуй ещё раз');
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(screen.queryByText('Повтор сохранения')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(await screen.findByText('Повтор сохранения')).toBeTruthy();
  expect(writes.map(({ method, path }) => [method, path])).toEqual([
    ['POST', '/entries'], ['PATCH', '/entries/8/confirm'], ['PATCH', '/entries/8/confirm'],
  ]);
  expect(writes[1].body).toEqual(writes[2].body);
  close();
});

const fillDraft = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByRole('textbox', { name: 'Текст записи' }), 'Синтетический ответ');
  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));
};

// Помощь появляется только по сигналу сервера для текущей записи.
test('shows care before asking about emotion and keeps the response calm through a retry', async () => {
  const writes = installApi([], {
    failFirstConfirmation: true,
    help: [
      { label: 'Тестовый контакт', number: '000', href: 'tel:000' },
      { label: 'Второй тестовый контакт', number: '001', href: 'tel:001' },
    ],
  });
  const user = userEvent.setup();
  openDiary();
  await fillDraft(user);

  const heading = await screen.findByRole('heading', { name: 'Мне важно, как ты.' });
  expect(document.activeElement).toBe(heading);
  const bubble = within(screen.getByRole('region', { name: 'Призрак' }));
  expect(bubble.getByRole('link', { name: '000' })).toHaveProperty('href', 'tel:000');
  expect(bubble.getByRole('link', { name: '001' })).toHaveProperty('href', 'tel:001');
  expect(bubble.queryByRole('button', { name: 'Да' })).toBeNull();
  expect(bubble.queryByText('«Синтетический ответ»')).toBeNull();
  expect((screen.getByRole('textbox', { name: 'Текст записи' }) as HTMLTextAreaElement).disabled).toBe(true);
  await user.click(bubble.getByRole('button', { name: 'Продолжить запись' }));

  await user.click(bubble.getByRole('button', { name: 'Да' }));
  expect(await bubble.findByRole('alert')).toBeTruthy();
  await user.click(bubble.getByRole('button', { name: 'Повторить' }));
  expect(await bubble.findByText('Понимаю. Грусти тоже нужно место.')).toBeTruthy();
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(document.querySelector('[data-ghost-state="react"]')).toBeNull();
  expect(writes.slice(-2).map(({ body }) => body)).toEqual([
    { confirm: 'yes', emotion: 'грусть', careShown: true },
    { confirm: 'yes', emotion: 'грусть', careShown: true },
  ]);
});

test('does not show help based on a diary history of difficult emotions', async () => {
  installApi(Array.from({ length: 5 }, (_, index) =>
    makeEntry(index + 10, 'Синтетическая запись для проверки дневника', 'грусть', 'yes', new Date())));
  openDiary();
  const user = userEvent.setup();
  await fillDraft(user);
  expect(await screen.findByRole('button', { name: 'Да' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Мне важно, как ты.' })).toBeNull();
  expect(screen.queryByText('Последние две недели в записях чаще тяжело')).toBeNull();
});

// Совет и вопрос о настроении после успешного подтверждения.
test('opens advice after confirmation and shows its saved rating in the diary after reopening', async () => {
  const writes = installApi([], {
    failFirstMood: true,
    advice: { id: 'test:1', text: 'Тестовый совет для проверки интерфейса', opened: false, rating: null },
  });
  const user = userEvent.setup();
  const close = openDiary();
  await fillDraft(user);
  expect(screen.queryByRole('button', { name: 'Есть совет на такой случай' })).toBeNull();
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  await user.click(await screen.findByRole('button', { name: 'Есть совет на такой случай' }));
  expect(await screen.findByText('Тестовый совет для проверки интерфейса')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Как ты сейчас?' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Не очень' }));
  expect(await screen.findByText('Понял. В следующий раз предложу другой.')).toBeTruthy();
  expect(writes.slice(-2)).toEqual([
    { method: 'POST', path: '/advice/test%3A1/open', body: { entryId: 8 } },
    { method: 'POST', path: '/advice/test%3A1/rate', body: { entryId: 8, rating: 'down' } },
  ]);
  const question = await screen.findByRole('region', { name: 'Как ты сейчас?' });
  await user.click(within(question).getByRole('button', { name: 'Легче' }));
  expect(await within(question).findByRole('alert')).toHaveProperty('textContent', 'Не получилось сохранить, попробуй ещё раз');
  await user.click(within(question).getByRole('button', { name: 'Повторить' }));
  expect(await within(question).findByRole('status')).toHaveProperty('textContent', 'Спасибо, это помогает понять, что правда помогает.');
  expect(writes.slice(-2)).toEqual([
    { method: 'POST', path: '/entries/8/mood', body: { value: 1 } },
    { method: 'POST', path: '/entries/8/mood', body: { value: 1 } },
  ]);
  await user.click(within(question).getByRole('button', { name: 'Закрыть' }));
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Текст записи' }));
  close();
  const closeReloaded = openDiary();
  await user.click(await screen.findByRole('button', { name: 'Совет' }));
  expect(await screen.findByText('Отмечено: не очень')).toBeTruthy();
  closeReloaded();
});

test('offers an optional mood question after a short wait without advice', async () => {
  const writes = installApi();
  const user = userEvent.setup();
  openDiary();
  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  expect(screen.queryByRole('heading', { name: 'Как ты сейчас?' })).toBeNull();
  const question = await screen.findByRole('region', { name: 'Как ты сейчас?' }, { timeout: 5000 });
  await user.click(within(question).getByRole('button', { name: 'Пропустить' }));
  expect(await within(question).findByRole('status')).toHaveProperty('textContent', 'Хорошо. Запись сохранена.');
  expect(writes.at(-1)).toEqual({ method: 'POST', path: '/entries/8/mood', body: { value: null } });
  await user.click(within(question).getByRole('button', { name: 'Закрыть' }));
  expect(screen.queryByRole('region', { name: 'Как ты сейчас?' })).toBeNull();
}, 10000);

// Копилка, воспоминание после оценки совета и дыхание по запросу.
test('saves a happy entry in the jar and shows the saved state in the entry details', async () => {
  const writes = installApi([], { guess: 'счастье' });
  const user = userEvent.setup();
  openDiary();
  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  const ghost = within(screen.getByRole('region', { name: 'Призрак' }));
  await user.click(await ghost.findByRole('button', { name: 'В копилку хорошего' }));
  expect((await ghost.findByRole('button', { name: 'В копилке хорошего' }) as HTMLButtonElement).disabled).toBe(true);
  const aside = within(screen.getByRole('complementary', { name: 'Дополнительно' }));
  expect((await aside.findByText('«Синтетический ответ»')).classList.contains('ym-hide-content')).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Открыть запись' }));
  expect(await screen.findByRole('button', { name: 'В копилке хорошего' })).toBeTruthy();
  expect(writes.filter(({ path }) => path.endsWith('/good'))).toHaveLength(1);
});

test.each([true, false])('allows a memory only after rating and only with a saved quote (%s)', async (hasQuote) => {
  const savedEntry = { ...makeEntry(2, 'Хороший тестовый момент', 'счастье', 'own', new Date()), savedGood: true };
  installApi(hasQuote ? [savedEntry] : [], {
    advice: { id: 'test:memory', text: 'Тестовый совет', opened: false, rating: null },
  });
  const user = userEvent.setup();
  openDiary();
  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  const ghost = within(screen.getByRole('region', { name: 'Призрак' }));
  const linkName = 'Вспомнить хороший момент';
  expect(ghost.queryByRole('button', { name: linkName })).toBeNull();
  await user.click(await ghost.findByRole('button', { name: 'Есть совет на такой случай' }));
  expect(ghost.queryByRole('button', { name: linkName })).toBeNull();
  await user.click(await ghost.findByRole('button', { name: 'Не очень' }));
  await ghost.findByText('Понял. В следующий раз предложу другой.');
  if (hasQuote) {
    await user.click(await ghost.findByRole('button', { name: linkName }));
    const memory = await ghost.findByText('Из твоей копилки: «Хороший тестовый момент»');
    expect(memory.classList.contains('ym-hide-content')).toBe(true);
    expect(ghost.queryByRole('button', { name: linkName })).toBeNull();
  } else {
    expect(ghost.queryByRole('button', { name: linkName })).toBeNull();
  }
});

test('starts breathing only on request during the response to fear', async () => {
  installApi([], { guess: 'страх' });
  const user = userEvent.setup();
  openDiary();
  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  const start = await screen.findByRole('button', { name: 'Подышать вместе' });
  expect(document.querySelector('[data-ghost-state="breath"]')).toBeNull();
  await user.click(start);
  expect(document.querySelector('[data-ghost-state="breath"]')).toBeTruthy();
  expect(screen.getByText('Вдох — 4 секунды, выдох — 6 секунд')).toBeTruthy();
});

// Отображение дат по часовому поясу дневника на границе года.
test('shows dates in history and the year only across the local year boundary', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T22:00:00Z'));
  installApi([
    makeEntry(3, 'Запись за выбранный день', 'страх', 'yes', new Date('2026-01-01T22:00:00Z')),
    makeEntry(2, 'После местной полуночи', 'страх', 'yes', new Date('2025-12-31T21:05:00Z')),
    makeEntry(1, 'Перед местной полуночью', 'страх', 'yes', new Date('2025-12-31T20:55:00Z')),
  ]);
  const user = userEvent.setup();
  openDiary();
  const day = within(await screen.findByRole('region', { name: 'Сегодня' }));
  expect(await day.findByText('01:00')).toBeTruthy();
  expect(day.queryByText('2 января, 01:00')).toBeNull();
  await user.click(day.getByRole('link', { name: 'Все записи' }));
  const history = within(await screen.findByRole('region', { name: 'Все записи' }));
  expect(await history.findByText('2 января, 01:00')).toBeTruthy();
  expect(history.getByText('1 января, 00:05')).toBeTruthy();
  expect(history.getByText('31 декабря 2025, 23:55')).toBeTruthy();
});

// Переходы диалога, пока сервер создаёт запись или сохраняет выбранную эмоцию.
test('keeps the form locked and delays the effect until the server confirms the chosen emotion', async () => {
  let releaseCreate = () => {};
  let releaseConfirm = () => {};
  const beforeCreated = new Promise<void>((resolve) => { releaseCreate = resolve; });
  const beforeConfirmed = new Promise<void>((resolve) => { releaseConfirm = resolve; });
  const writes = installApi([], { beforeCreated, beforeConfirmed });
  const user = userEvent.setup();
  const close = openDiary();
  await fillDraft(user);
  expect(await screen.findByText('Читаю запись…')).toBeTruthy();
  expect(document.querySelector('[data-ghost-state="think"]')).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Сохранить запись' }) as HTMLButtonElement).disabled).toBe(true);
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  releaseCreate();
  await user.click(await screen.findByRole('button', { name: 'Нет, другое' }));
  await screen.findByText('Какая эмоция ближе?');
  await user.click(screen.getByRole('button', { name: 'Назад' }));
  await user.click(await screen.findByRole('button', { name: 'Нет, другое' }));
  await user.click(screen.getByRole('button', { name: 'Счастье' }));
  expect(await screen.findByText('Сохраняю…')).toBeTruthy();
  expect(document.querySelector('[data-ghost-state="react"]')).toBeNull();
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(screen.queryByText('Синтетический ответ')).toBeNull();
  releaseConfirm();
  expect(await screen.findByText('Как здорово! Пусть такого будет больше.')).toBeTruthy();
  expect(document.querySelector('[data-ghost-state="react"]')).toBeTruthy();
  expect(writes[1].body).toEqual({ confirm: 'own', emotion: 'счастье' });
  const tint = document.querySelector('[data-diary-tint]');
  expect(tint).toBeTruthy();
  const start = tint?.getAttribute('style');
  await user.type(screen.getByRole('textbox', { name: 'Текст записи' }), 'Новый черновик');
  expect(document.querySelector('[data-diary-tint]')).toBe(tint);
  expect(tint?.getAttribute('style')).toBe(start);
  close();
});

test('uses the server alternatives when confidence is low and offers all emotions separately', async () => {
  const writes = installApi([], { needsChoice: true });
  const user = userEvent.setup();
  const close = openDiary();
  await fillDraft(user);
  await screen.findByText('Не уверен, что понял. Что ближе?');
  expect(screen.queryByRole('button', { name: 'Счастье' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Другое…' }));
  expect(screen.getByRole('button', { name: 'Счастье' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Назад' }));
  await user.click(screen.getByRole('button', { name: 'Страх' }));
  expect(await screen.findByText('Похоже, тревожно. Давай по шагам.')).toBeTruthy();
  expect(writes[1].body).toEqual({ confirm: 'own', emotion: 'страх' });
  close();
});

test.each(['грусть', null] as const)('can answer later with guess %s and no effect', async (guess) => {
  const writes = installApi([], { guess });
  const user = userEvent.setup();
  const close = openDiary();
  await fillDraft(user);
  if (!guess) {
    await screen.findByText('Не уверен, что понял. Что ближе?');
    expect(screen.getByRole('button', { name: 'Отвращение' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Нейтрально' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Другое…' })).toBeNull();
  }
  await user.click(await screen.findByRole('button', { name: 'Ответить позже' }));
  expect(await screen.findByText('Хорошо, вернёмся позже.')).toBeTruthy();
  expect(await screen.findByText('Синтетический ответ')).toBeTruthy();
  expect(writes[1].body).toEqual({ confirm: 'later' });
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(document.querySelector('[data-ghost-state="react"]')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Понятно' }));
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Текст записи' }));
  close();
});

// Дни, порции истории и возврат из карточки без потери фильтра.
test('selects a day and refines an entry that was saved without a guess', async () => {
  const earlier = shiftDay(today, -1);
  const writes = installApi([
    makeEntry(2, 'Без догадки', null, 'later', new Date()),
    makeEntry(1, 'Запись за вчера', 'страх', 'yes', new Date(`${earlier}T12:00:00Z`)),
  ]);
  const user = userEvent.setup();
  const close = openDiary();
  await screen.findByText('Без догадки');
  expect(await screen.findByPlaceholderText('Что сейчас кажется самым тревожным?')).toBeTruthy();
  await user.click(await screen.findByRole('button', { name: /Страх/ }));
  expect(await screen.findByText('Запись за вчера')).toBeTruthy();
  const week = screen.getByRole('list', { name: 'Неделя' });
  const currentDay = within(week).getAllByRole('button').find((button) => button.getAttribute('aria-current') === 'date');
  expect(currentDay).toBeTruthy();
  await user.click(currentDay!);
  await user.click(await screen.findByRole('button', { name: 'уточнить' }));
  await user.click(await screen.findByRole('button', { name: 'Счастье' }));
  await user.click(screen.getByRole('button', { name: 'Сохранить эмоцию' }));
  await waitFor(() => expect(writes).toEqual([
    { method: 'PATCH', path: '/entries/2/confirm', body: { emotion: 'счастье', confirm: 'own' } },
  ]));
  expect(await screen.findByText('Подтверждено')).toBeTruthy();
  close();
});


test('loads history in batches of 20 and keeps its day filter after entry details', async () => {
  const prior = shiftDay(today, -1);
  const twoDaysAgo = shiftDay(today, -2);
  installApi([
    makeEntry(30, 'Сегодняшняя запись', 'счастье', 'yes', new Date(`${today}T12:00:00Z`)),
    ...Array.from({ length: 22 }, (_, index) =>
      makeEntry(index + 1, `Запись за вчера № ${index + 1}`, 'страх', 'yes', new Date(`${prior}T12:00:00Z`))),
    makeEntry(29, 'Запись за позавчера', 'грусть', 'yes', new Date(`${twoDaysAgo}T12:00:00Z`)),
  ]);
  const user = userEvent.setup();
  openDiary('/diary/history');
  const history = within(await screen.findByRole('region', { name: 'Все записи' }));
  expect(await history.findByText('Сегодняшняя запись')).toBeTruthy();
  expect(history.getAllByRole('link', { name: 'Подробнее' })).toHaveLength(20);
  await user.click(history.getByRole('button', { name: 'Показать ещё' }));
  expect(await history.findByText('Запись за позавчера')).toBeTruthy();
  expect(history.getAllByRole('link', { name: 'Подробнее' })).toHaveLength(24);

  await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
  expect(await history.findByText('Запись за вчера № 1')).toBeTruthy();
  expect(history.queryByText('Сегодняшняя запись')).toBeNull();
  expect(screen.getByLabelText('Дата')).toHaveProperty('value', prior);
  await user.click(history.getAllByRole('link', { name: 'Подробнее' })[0]);
  expect(await screen.findByText('Тестовая стратегия')).toBeTruthy();
  await user.click(screen.getByRole('link', { name: 'К списку записей' }));
  expect(await screen.findByText('Запись за вчера № 1')).toBeTruthy();
  expect(screen.getByLabelText('Дата')).toHaveProperty('value', prior);

  fireEvent.change(screen.getByLabelText('Дата'), { target: { value: twoDaysAgo } });
  expect(await screen.findByText('Запись за позавчера')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Следующий день' }));
  expect(await screen.findByText('Запись за вчера № 1')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Все дни' }));
  expect(await screen.findByText('Сегодняшняя запись')).toBeTruthy();
});

test('returns from a record without duplicating history in browser navigation', async () => {
  installApi([makeEntry(2, 'Проверка возврата', 'грусть', 'yes', new Date())]);
  const user = userEvent.setup();
  openDiary();
  await user.click(await screen.findByRole('link', { name: 'Все записи' }));
  await user.click(await screen.findByRole('link', { name: 'Подробнее' }));
  await user.click(await screen.findByRole('link', { name: 'К списку записей' }));
  expect(await screen.findByRole('region', { name: 'Все записи' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Назад браузера' }));
  expect(await screen.findByRole('region', { name: 'Сегодня' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Все записи' })).toBeNull();
});

// Изменения записи и статистики, отмена и повтор удаления.
test('refinement refreshes the diary list, week and already cached analytics', async () => {
  const writes = installApi([makeEntry(2, 'Запись для уточнения', 'грусть', 'later', new Date())]);
  const user = userEvent.setup();
  const close = openDiary();
  const query = statsApi.endpoints.getEmotionStats;
  const args = { date: today };
  const existing = close.store.dispatch(query.initiate(args));
  expect((await existing.unwrap()).грусть).toBe(1);
  const week = within(screen.getByRole('list', { name: 'Неделя' }));
  expect(await week.findByRole('button', { name: /Печаль/ })).toBeTruthy();
  await user.click(await screen.findByRole('button', { name: 'уточнить' }));
  expect(await screen.findByRole('heading', { name: 'Уточнить эмоцию' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Счастье' }));
  await user.click(screen.getByRole('button', { name: 'Сохранить эмоцию' }));
  const diary = within(await screen.findByRole('region', { name: 'Сегодня' }));
  expect(await diary.findByText('Счастье')).toBeTruthy();
  expect(await within(screen.getByRole('list', { name: 'Неделя' })).findByRole('button', { name: /Счастье/ })).toBeTruthy();
  await waitFor(() => expect(query.select(args)(close.store.getState()).data).toMatchObject({ грусть: 0, счастье: 1 }));
  expect(writes).toEqual([{ method: 'PATCH', path: '/entries/2/confirm', body: { confirm: 'own', emotion: 'счастье' } }]);
  existing.unsubscribe();
  close();
});

test('deletes only after explicit confirmation and allows cancellation and retry', async () => {
  const writes = installApi([makeEntry(2, 'Удаляемая тестовая запись', 'грусть', 'yes', new Date())], { failFirstDeletion: true });
  const user = userEvent.setup();
  openDiary('/diary/history');
  await user.click(await screen.findByRole('link', { name: 'Подробнее' }));
  await user.click(await screen.findByRole('button', { name: 'Удалить запись' }));
  const dialog = within(screen.getByRole('group', { name: 'Удалить запись?' }));
  expect(document.activeElement).toBe(dialog.getByRole('button', { name: 'Отмена' }));
  expect(writes).toHaveLength(0);
  await user.click(dialog.getByRole('button', { name: 'Отмена' }));
  expect(screen.getByText('Удаляемая тестовая запись')).toBeTruthy();
  expect(writes).toHaveLength(0);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Удалить запись' }));
  await user.click(screen.getByRole('button', { name: 'Удалить запись' }));
  await user.click(screen.getByRole('button', { name: 'Да' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByText('Удаляемая тестовая запись')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Да' }));
  const history = within(await screen.findByRole('region', { name: 'Все записи' }));
  expect(await history.findByText('Записей пока нет.')).toBeTruthy();
  expect(writes).toEqual([
    { method: 'DELETE', path: '/entries/2', body: {} },
    { method: 'DELETE', path: '/entries/2', body: {} },
  ]);
});
