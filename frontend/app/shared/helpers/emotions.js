export const EMOTIONS = /** @type {const} */ ([
  {
    id: 'нейтральный', label: 'Нейтрально', token: 'neu', color: '#9AA8C7', ink: '#3E4A66',
    placeholder: 'Что ещё произошло сегодня?',
    empathy: 'Спокойный день — тоже хороший день.',
    ghost: 'ghost-calm.webp',
  },
  {
    id: 'счастье', label: 'Счастье', token: 'joy', color: '#FEDC54', ink: '#6B5500',
    placeholder: 'Что ещё сегодня порадовало?',
    empathy: 'Как здорово! Пусть такого будет больше.',
    ghost: 'ghost-happy.webp',
  },
  {
    id: 'грусть', label: 'Печаль', token: 'sad', color: '#2CB6FE', ink: '#0B5A85',
    placeholder: 'Грусти тоже нужно место. Что ещё на душе?',
    empathy: 'Понимаю. Грусти тоже нужно место.',
    ghost: 'ghost-sad.webp',
  },
  {
    id: 'энтузиазм', label: 'Энтузиазм', token: 'ent', color: '#FFA85C', ink: '#7A3E05',
    placeholder: 'Чем хочется заняться дальше?',
    empathy: 'Чувствую энергию! Давай её не растерять.',
    ghost: 'ghost-enthusiasm.webp',
  },
  {
    id: 'страх', label: 'Страх', token: 'fear', color: '#AD87E3', ink: '#4E2F82',
    placeholder: 'Что сейчас кажется самым тревожным?',
    empathy: 'Похоже, тревожно. Давай по шагам.',
    ghost: 'ghost-fear.webp',
  },
  {
    id: 'гнев', label: 'Гнев', token: 'anger', color: '#F49191', ink: '#8A2B2B',
    placeholder: 'Что именно задело? Можно писать как есть.',
    empathy: 'Понимаю, это задело. Можно выдохнуть.',
    ghost: 'ghost.png',
  },
  {
    id: 'отвращение', label: 'Отвращение', token: 'disg', color: '#7CC87C', ink: '#2E6B2E',
    placeholder: 'Что вызвало неприятие?',
    empathy: 'Неприятно. Хорошо, что получилось это назвать.',
    ghost: 'ghost.png',
  },
]);

/** @typedef {(typeof EMOTIONS)[number]['id']} Emotion */

/** @param {string} id */
export function getEmotion(id) {
  return EMOTIONS.find((emotion) => emotion.id === id) ?? EMOTIONS[0];
}

export const emotionCssVariables = Object.fromEntries(EMOTIONS.flatMap(({ token, color, ink }) => [
  [`--emo-${token}`, color],
  [`--emo-${token}-ink`, ink],
]));
