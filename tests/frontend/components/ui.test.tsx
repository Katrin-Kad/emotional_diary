// Базовые элементы интерфейса. Проверяем управление с клавиатуры, подписи и состояния полей и кнопок.
import { useState } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import {
  Button,
  Chip,
  EmotionChip,
  RadioCard,
  Segmented,
  TextField,
  Toggle,
} from '../../../frontend/app/components/ui/index';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('operates buttons and chips with the keyboard', async () => {
  // Пользователь выбирает действие и эмоцию без мыши.
  const click = vi.fn();
  const user = userEvent.setup();
  render(
    <>
      <Button onClick={click}>Продолжить</Button>
      <Chip pressed onClick={click}>
        Работа
      </Chip>
      <Button disabled>Недоступно</Button>
    </>,
  );

  await user.tab();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Продолжить' }));
  await user.keyboard('{Enter}');
  await user.tab();
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Работа', pressed: true }),
  );

  await user.keyboard(' ');
  await user.tab();
  expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Недоступно' }));
  expect(click).toHaveBeenCalledTimes(2);
});

test('explains an inferred emotion and marks the chosen emotion', () => {
  // Предположение системы и подтверждённый выбор различимы для пользователя.
  render(
    <>
      <EmotionChip emotion="грусть" inferred />
      <EmotionChip emotion="нейтральный" selected onClick={() => {}} />
    </>,
  );
  expect(screen.getByText('— как определила система')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Нейтрально', pressed: true })).toBeTruthy();
});

test('connects the field label and error and accepts keyboard input', async () => {
  // Поле связано с подписью и ошибкой, а ввод работает с клавиатуры.
  const user = userEvent.setup();
  render(
    <TextField
      as="textarea"
      label="Запись"
      error="Добавь текст записи"
      className="custom-area"
    />,
  );
  const field = screen.getByRole('textbox', { name: 'Запись' });

  expect(field.getAttribute('aria-invalid')).toBe('true');
  expect(field.classList.contains('ym-disable-keys')).toBe(true);
  expect(field.classList.contains('custom-area')).toBe(true);
  expect(
    document.getElementById(field.getAttribute('aria-describedby') ?? '')?.textContent,
  ).toBe('Добавь текст записи');

  await user.type(field, 'Тест');
  expect((field as HTMLTextAreaElement).value).toBe('Тест');
});

test('changes the segmented choice, switch and radio card with native keyboard controls', async () => {
  // Переключатели и варианты сохраняют штатное управление с клавиатуры.
  vi.stubGlobal('CSS', { escape: (value: string) => value.replace(/[^a-z0-9_-]/gi, '\\$&') });
  const user = userEvent.setup();

  function Controls() {
    const [mode, setMode] = useState('full');
    const [enabled, setEnabled] = useState(false);
    const [radio, setRadio] = useState('first');
    return (
      <>
        <Segmented
          label="Режим"
          options={[
            { value: 'full', label: 'Полный' },
            { value: 'off', label: 'Без отклика' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Toggle label="Напоминания" checked={enabled} onChange={setEnabled} />
        <RadioCard
          name="choice"
          value="first"
          label="Сейчас"
          checked={radio === 'first'}
          onChange={() => setRadio('first')}
        />
        <RadioCard
          name="choice"
          value="later"
          label="Позже"
          checked={radio === 'later'}
          onChange={() => setRadio('later')}
        />
      </>
    );
  }
  render(<Controls />);

  await user.tab();
  await user.keyboard('{ArrowRight}');
  expect(
    within(screen.getByRole('group', { name: 'Режим' })).getByRole('radio', {
      name: 'Без отклика',
      checked: true,
    }),
  ).toBeTruthy();

  await user.tab();
  await user.keyboard(' ');
  expect(screen.getByRole('switch', { name: 'Напоминания', checked: true })).toBeTruthy();
  await user.tab();
  await user.keyboard('{ArrowRight}');
  expect(screen.getByRole('radio', { name: 'Позже', checked: true })).toBeTruthy();
});
