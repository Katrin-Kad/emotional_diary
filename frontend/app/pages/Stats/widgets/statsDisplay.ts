import type { EmotionStats } from '../../../shared/api/stats/statsApi';
import { EMOTIONS, getEmotion, type Emotion } from '../../../shared/helpers/emotions';

const diaryTags = ['учёба', 'работа', 'семья', 'отношения', 'друзья', 'здоровье', 'отдых', 'другое'];
const forms = new Intl.PluralRules('ru');

export function orderedStatsTags(tags: string[]) {
  return [...diaryTags.filter((tag) => tags.includes(tag)), ...tags.filter((tag) => !diaryTags.includes(tag))];
}

export function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function countWord(count: number, one: string, few: string, many: string) {
  const form = forms.select(count);
  return form === 'one' ? one : form === 'few' ? few : many;
}

export function entryWord(count: number) {
  return countWord(count, 'запись', 'записи', 'записей');
}

export function rankedEmotions(counts: EmotionStats) {
  return [...EMOTIONS].sort((a, b) => counts[b.id] - counts[a.id]);
}

export function emotionGradient(emotion: Emotion, strength = 100) {
  const { color } = getEmotion(emotion);
  return 'linear-gradient(135deg, color-mix(in srgb, ' + color + ' ' + strength * 0.68 + '%, white), '
    + 'color-mix(in srgb, ' + color + ' ' + strength + '%, white))';
}
