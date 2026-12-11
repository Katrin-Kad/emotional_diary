// Тестовый API дневника. Хранит синтетические записи и позволяет воспроизводить ошибки запросов.
import { vi } from 'vitest';
import type {
  Advice,
  AdviceRating,
  CreateEntryResult,
  Entry,
  MoodValue,
} from '../../../../frontend/app/shared/api/entries/entriesApi';
import { getEmotion } from '../../../../frontend/app/shared/helpers/emotions';
import { localDate } from '../../../../frontend/app/shared/helpers/date';
import { shiftDay } from '../../../../frontend/app/shared/helpers/diaryDates';

export const timezone = 'Europe/Moscow';
export const today = localDate(timezone);
const originalRequest = Request;

function weekResponse(entries: Entry[], end: string) {
  return Response.json(
    Array.from({ length: 7 }, (_, index) => {
      const date = shiftDay(end, index - 6);
      const emotions = entries
        .filter((entry) => localDate(timezone, new Date(entry.createdAt)) === date)
        .map(({ emotion }) => emotion)
        .filter(Boolean);
      return { date, emotions: [...new Set(emotions)], today: date === today };
    }),
  );
}

function listResponse(entries: Entry[], search: URLSearchParams) {
  const date = search.get('date');
  const limit = Number(search.get('limit'));
  const page = Number(search.get('page'));
  const withEmotion = search.get('withEmotion') === 'true';
  const filtered = entries.filter(
    (entry) =>
      (!date || localDate(timezone, new Date(entry.createdAt)) === date) &&
      (!withEmotion || entry.emotion),
  );
  return Response.json({
    timezone,
    data: filtered.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: filtered.length },
  });
}

function periodStatsResponse(entries: Entry[]) {
  return Response.json({
    byEmotion: Object.fromEntries(
      ['грусть', 'счастье', 'страх'].map((emotion) => [
        emotion,
        entries.filter((entry) => entry.emotion === emotion).length,
      ]),
    ),
  });
}

export function installApi(
  initialEntries: Entry[] = [],
  {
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
  } = {},
) {
  const entries = [...initialEntries];
  const saved = initialEntries.filter((entry) => entry.savedGood);
  const writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
  let pending: Entry | undefined;
  let profile = { response_mode: 'full', gender: null, maskedEmail: 's•••••@example.test', reminders: { enabled: false } };


  vi.stubGlobal(
    'Request',
    class extends originalRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init);
      }
    },
  );
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === '/me/export' && request.method === 'GET') return Response.json([]);
    if (url.pathname === '/me/settings') {
      if (request.method === 'PATCH') {
        const body = await request.json() as Record<string, unknown>;
        writes.push({ method: request.method, path: url.pathname, body });
        profile = { ...profile, ...body };
      }
      return Response.json(profile);
    }
    if (url.pathname === '/tags') return Response.json(['учёба', 'работа', 'семья']);
    if (url.pathname === '/stats/week')
      return weekResponse(entries, url.searchParams.get('end') ?? today);
    if (request.method === 'GET' && url.pathname === '/entries')
      return listResponse(entries, url.searchParams);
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
    if (url.pathname === '/stats') return periodStatsResponse(entries);
    if (url.pathname === '/strategies') {
      return Response.json({
        sphere: 'ресурс',
        empathy: '',
        strategies: [
          {
            name: 'Тестовая стратегия',
            type: 'телесная',
            duration: 5,
            icon: 'ti-wind',
            recommended: true,
          },
        ],
      });
    }
    if (/^\/entries\/\d+$/.test(url.pathname)) {
      const index = entries.findIndex(({ id }) => url.pathname === `/entries/${id}`);
      if (index < 0) return Response.json({ error: 'Entry not found' }, { status: 404 });
      if (request.method === 'GET')
        return Response.json({ ...entries[index], status: 'done' });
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
    const body = (await request.json()) as {
      text?: string;
      tag?: string;
      emotion?: Entry['emotion'];
      confirm?: Entry['confirm'];
      entryId?: number;
      rating?: AdviceRating;
      value?: MoodValue;
    };
    writes.push({ method: request.method, path: url.pathname, body });
    if (request.method === 'POST' && url.pathname === '/entries') {
      await beforeCreated;
      pending = makeEntry(
        8,
        body.text ?? '',
        guess,
        null,
        new Date(),
        body.tag ? [body.tag] : [],
      );
      const top3 = guess
        ? [
            { emotion: 'грусть', score: 0.45 },
            { emotion: 'страх', score: 0.35 },
            { emotion: 'гнев', score: 0.2 },
          ]
        : [];
      return Response.json(
        {
          id: 8,
          guess,
          confidence: guess ? (needsChoice ? 0.45 : 0.9) : null,
          top3,
          alarm: Boolean(help),
          ...(help ? { help } : {}),
          needsChoice,
        },
        { status: 201 },
      );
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
      return Response.json({
        empathy: emotion?.empathy ?? null,
        placeholder: emotion?.placeholder ?? null,
        advice: body.confirm === 'later' ? null : advice,
      });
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
      entry.advice = {
        ...entry.advice,
        opened: true,
        rating: body.rating ?? entry.advice.rating,
      };
      return Response.json(entry.advice);
    }
    throw new Error(`Unexpected request ${request.method} ${url.pathname}`);
  });
  return writes;
}

export function makeEntry(
  id: number,
  text: string,
  emotion: Entry['emotion'],
  confirm: Entry['confirm'],
  time: Date,
  tags: string[] = [],
): Entry {
  return {
    id,
    text,
    emotion,
    confirm,
    score: 0.9,
    recommendation: null,
    advice: null,
    savedGood: false,
    tags,
    createdAt: time.toISOString(),
  };
}
