import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Emotion } from '../../shared/helpers/emotions';
import Ghost from './Ghost';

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
});

test.each(cases)('uses the asset and still image from the design for %s', (emotion, name) => {
  const { container } = render(<Ghost size={120} state="react" emotion={emotion} />);
  const picture = container.querySelector('picture');

  if (name) {
    expect(picture?.querySelector('source')?.getAttribute('media')).toBe('(prefers-reduced-motion: no-preference)');
    expect(picture?.querySelector('source')?.getAttribute('srcset')).toBe(`/mascot/ghost-${name}.webp`);
    expect(picture?.querySelector('img')?.getAttribute('src')).toBe(`/mascot/ghost-${name}-poster.png`);
  } else {
    expect(picture?.querySelector('source')).toBeNull();
    expect(picture?.querySelector('img')?.getAttribute('src')).toBe('/mascot/ghost.png');
  }
});

test.each(['think', 'breath'] as const)('uses the idle poster for the %s state', (state) => {
  const { container } = render(<Ghost size={120} state={state} />);
  expect(container.querySelector('source')).toBeNull();
  expect(container.querySelector('img')?.getAttribute('src')).toBe('/mascot/ghost-idle-poster.png');
});

test('each new reaction gets six and a half seconds before switching to idle', () => {
  vi.useFakeTimers();
  const { container, rerender } = render(<Ghost size={120} state="react" emotion="счастье" reactionId={1} />);
  const currentState = () => container.querySelector('[data-ghost-state]')?.getAttribute('data-ghost-state');

  act(() => vi.advanceTimersByTime(6000));
  rerender(<Ghost size={120} state="react" emotion="счастье" reactionId={2} />);
  act(() => vi.advanceTimersByTime(6499));
  expect(currentState()).toBe('react');

  act(() => vi.advanceTimersByTime(1));
  expect(currentState()).toBe('idle');
  expect(container.querySelector('source')?.getAttribute('srcset')).toBe('/mascot/ghost-idle.webp');
  expect(container.querySelector('img')?.getAttribute('src')).toBe('/mascot/ghost-idle-poster.png');
});
