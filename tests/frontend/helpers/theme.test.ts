// Оформление отклика. Проверяем применение и сброс темы после эмоциональной реакции.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { applyTheme, resetTheme } from '../../../frontend/app/shared/helpers/theme';

const variant = vi.hoisted(() => ({ emotional: true }));

vi.mock('../../../frontend/app/shared/helpers/variant', () => ({
  get isEmotionalUI() {
    return variant.emotional;
  },
}));

const style = document.documentElement.style;

beforeEach(() => {
  vi.useFakeTimers();
  variant.emotional = true;
});

afterEach(() => {
  resetTheme();
  vi.useRealTimers();
});

test('returns to the base theme six seconds after the latest emotion', () => {
  // При смене эмоции отсчёт начинается заново с последней реакции.
  applyTheme('счастье');
  expect(style.getPropertyValue('--theme-color')).toBe('var(--emo-joy)');
  expect(style.getPropertyValue('--accent')).toBe('');

  vi.advanceTimersByTime(5000);
  applyTheme('грусть');
  vi.advanceTimersByTime(1000);
  expect(style.getPropertyValue('--theme-color')).toBe('var(--emo-sad)');

  vi.advanceTimersByTime(5000);
  expect(style.getPropertyValue('--theme-color')).toBe('');
  expect(style.getPropertyValue('--ui-accent')).toBe('');
});

test('clears a pending tint immediately when resetting the theme', () => {
  // Ручной сброс сразу гасит цвет даже при активном таймере.
  applyTheme('счастье');
  resetTheme();

  expect(style.getPropertyValue('--theme-color')).toBe('');
  expect(style.getPropertyValue('--ui-accent')).toBe('');
  expect(vi.getTimerCount()).toBe(0);
});

test('keeps the base theme in the variant without emotional tint', () => {
  // В варианте без подкрашивания остаётся базовый фон.
  variant.emotional = false;
  applyTheme('счастье');

  expect(style.getPropertyValue('--theme-color')).toBe('');
  expect(style.getPropertyValue('--ui-accent')).toBe('');
  expect(vi.getTimerCount()).toBe(0);
});
