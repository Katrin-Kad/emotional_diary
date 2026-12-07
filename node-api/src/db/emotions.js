const legacyAnimations = {
  нейтральный: 'Спокойствие, наслаждение.webm',
  счастье: 'Счастье.webm',
  грусть: 'Грусть.webm',
  энтузиазм: 'Радость.webm',
  страх: 'Тревога.webm',
};

const recommendations = {
  нейтральный: 'Всё идёт своим чередом',
  счастье: 'Отличное настроение! Поделись позитивом',
  грусть: 'Позаботься о себе. Это пройдёт',
  энтузиазм: 'Используй этот заряд энергии!',
  страх: 'Сделай глубокий вдох. Ты справишься',
  гнев: 'Дай себе время успокоиться',
  отвращение: 'Прислушайся к своим чувствам',
};

module.exports = import('../../../frontend/app/shared/helpers/emotions.js').then(({ EMOTIONS }) => EMOTIONS.map(({ id, color, empathy, placeholder }) => ({
  name: id,
  color,
  animation: legacyAnimations[id] ?? null,
  empathy,
  placeholder,
  recommendation: recommendations[id],
})));
