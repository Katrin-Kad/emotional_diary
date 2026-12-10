import { expect, test } from 'vitest';
import { circleDiameter } from '../../../frontend/app/pages/Stats/widgets/TagEmotionMatrix/circleDiameter';

test('matrix diameter makes circle area proportional to frequency', () => {
  // При максимуме, половине и одной записи диаметр соответствует заданной формуле.
  expect(circleDiameter(6, 6, 34)).toBe(34);
  expect(Math.round(circleDiameter(3, 6, 34))).toBe(24);
  expect(Math.round(circleDiameter(1, 6, 34))).toBe(14);
  expect(circleDiameter(6, 6, 26)).toBe(26);
});

test('matrix keeps empty and small cells readable', () => {
  // Пустая ячейка показывает точку 4 px, а ненулевой круг остаётся не меньше 8 px.
  expect(circleDiameter(0, 0, 34)).toBe(4);
  expect(circleDiameter(0, 6, 26)).toBe(4);
  expect(circleDiameter(1, 100, 26)).toBe(8);
});
