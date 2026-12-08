// Словарь эмоций. Проверяем названия, оформление и соответствие ресурсов для всех эмоций.
import { expect, test } from 'vitest';
import {
  EMOTIONS,
  emotionCssVariables,
  getEmotion,
} from '../../../frontend/app/shared/helpers/emotions';

test('contains the seven stable IDs and design labels', () => {
  // API и интерфейс используют согласованный набор идентификаторов и подписей.
  expect(EMOTIONS.map(({ id, label }) => [id, label])).toEqual([
    ['нейтральный', 'Нейтрально'],
    ['счастье', 'Счастье'],
    ['грусть', 'Печаль'],
    ['энтузиазм', 'Энтузиазм'],
    ['страх', 'Страх'],
    ['гнев', 'Гнев'],
    ['отвращение', 'Отвращение'],
  ]);
});

test.each(EMOTIONS)(
  'has all display fields for $id',
  ({ id, token, color, ink, placeholder, empathy, ghost }) => {
    // Для каждой эмоции есть данные для цвета, текста и анимации.
    expect(color).toMatch(/^#[0-9A-F]{6}$/);
    expect(ink).toMatch(/^#[0-9A-F]{6}$/);
    expect(emotionCssVariables[`--emo-${token}`]).toBe(color);
    expect(emotionCssVariables[`--emo-${token}-ink`]).toBe(ink);
    expect(placeholder.trim()).not.toBe('');
    expect(empathy.trim()).not.toBe('');
    expect(ghost).toMatch(/^ghost(?:-[a-z]+)?\.png$/);
    expect(getEmotion(id).id).toBe(id);
  },
);

test('uses the neutral definition for an unknown ID', () => {
  // Незнакомая эмоция получает нейтральное оформление.
  expect(getEmotion('неизвестно').id).toBe('нейтральный');
});
