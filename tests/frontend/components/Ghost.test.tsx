// Призрак. Проверяем выбор анимации и постера, предварительную загрузку и режим уменьшения движения.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Emotion } from '../../../frontend/app/shared/helpers/emotions';
import Ghost from '../../../frontend/app/components/Ghost/Ghost';
import {
  GHOST_MOTION_QUERY,
  preloadGhostPosters,
  preloadGhostReaction,
} from '../../../frontend/app/components/Ghost/ghostAssets';

const cases: [Emotion, string | null][] = [
  ['счастье', 'happy'],
  ['энтузиазм', 'enthusiasm'],
  ['грусть', 'sad'],
  ['страх', 'fear'],
  ['нейтральный', 'calm'],
  ['гнев', null],
  ['отвращение', null],
];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test.each(cases)('uses the asset and still image from the design for %s', (emotion, name) => {
  // Для каждой эмоции сверяем оба файла: анимацию и статичный постер.
  const { container } = render(<Ghost size={120} state="react" emotion={emotion} />);
  const picture = container.querySelector('picture');

  if (name) {
    expect(picture?.querySelector('source')?.getAttribute('media')).toBe(
      '(prefers-reduced-motion: no-preference)',
    );
    expect(picture?.querySelector('source')?.getAttribute('srcset')).toBe(
      `/mascot/ghost-${name}.png`,
    );
    expect(picture?.querySelector('img')?.getAttribute('src')).toBe(
      `/mascot/ghost-${name}-poster.png`,
    );
  } else {
    expect(picture?.querySelector('source')).toBeNull();
    expect(picture?.querySelector('img')?.getAttribute('src')).toBe('/mascot/ghost.png');
  }
});

test.each(['think', 'breath'] as const)('uses the idle poster for the %s state', (state) => {
  // Размышление и дыхание используют тот же постер, что и ожидание.
  const { container } = render(<Ghost size={120} state={state} />);
  expect(container.querySelector('source')).toBeNull();
  expect(container.querySelector('img')?.getAttribute('src')).toBe(
    '/mascot/ghost-idle-poster.png',
  );
});

test('each new reaction gets six and a half seconds before switching to idle', () => {
  // Новая эмоция продлевает показ реакции на полный интервал.
  vi.useFakeTimers();
  const { container, rerender } = render(
    <Ghost size={120} state="react" emotion="счастье" reactionId={1} />,
  );
  const currentState = () =>
    container.querySelector('[data-ghost-state]')?.getAttribute('data-ghost-state');

  act(() => vi.advanceTimersByTime(6000));
  rerender(<Ghost size={120} state="react" emotion="счастье" reactionId={2} />);
  act(() => vi.advanceTimersByTime(6499));
  expect(currentState()).toBe('react');

  act(() => vi.advanceTimersByTime(1));
  expect(currentState()).toBe('idle');
  expect(container.querySelector('source')?.getAttribute('srcset')).toBe(
    '/mascot/ghost-idle.png',
  );
  expect(container.querySelector('img')?.getAttribute('src')).toBe(
    '/mascot/ghost-idle-poster.png',
  );
});

test('preloads static posters first and requests only the chosen animated reaction', () => {
  // Постеры загружаются заранее, анимация запрашивается только для выбранной эмоции.
  vi.useFakeTimers();
  const setSource = vi.fn<(source: string) => void>();
  const matchMedia = vi.fn(() => ({ matches: true }));
  vi.stubGlobal(
    'Image',
    class {
      set src(source: string) {
        setSource(source);
      }
    },
  );
  vi.stubGlobal('matchMedia', matchMedia);

  const cancel = preloadGhostPosters();
  vi.advanceTimersByTime(40);
  expect(setSource.mock.calls.map(([source]) => source).sort()).toEqual([
    '/mascot/ghost-calm-poster.png',
    '/mascot/ghost-enthusiasm-poster.png',
    '/mascot/ghost-fear-poster.png',
    '/mascot/ghost-happy-poster.png',
    '/mascot/ghost-idle-poster.png',
    '/mascot/ghost-sad-poster.png',
    '/mascot/ghost.png',
  ]);

  setSource.mockClear();

  preloadGhostReaction('энтузиазм');
  preloadGhostReaction('гнев');
  expect(matchMedia).toHaveBeenCalledWith(GHOST_MOTION_QUERY);
  expect(setSource.mock.calls).toEqual([['/mascot/ghost-enthusiasm.png']]);

  matchMedia.mockReturnValue({ matches: false });
  preloadGhostReaction('счастье');
  expect(setSource).toHaveBeenCalledTimes(1);
  cancel();
});
