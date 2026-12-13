import { IconBook2, IconChartLine, IconFileText, IconUser } from '@tabler/icons-react';

export const profile = { to: '/profile', label: 'Профиль', Icon: IconUser };

export const memberTabs = [
  { to: '/diary', label: 'Дневник', Icon: IconBook2, goal: 'tab_diary' },
  { to: '/analytics', label: 'Аналитика', Icon: IconChartLine, goal: 'tab_stats' },
  { to: '/articles', label: 'Статьи', Icon: IconFileText },
];

export const guestTabs = [
  { to: '/articles', label: 'Статьи', Icon: IconFileText },
  { to: '/#how', label: 'Как это работает', Icon: IconBook2 },
  { to: '/psy', label: 'Для психологов', Icon: IconUser },
];

export type Tab = (typeof memberTabs)[number] | (typeof guestTabs)[number];
