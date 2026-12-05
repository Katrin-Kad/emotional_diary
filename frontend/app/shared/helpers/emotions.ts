export type Emotion =
  | 'нейтральный'
  | 'счастье'
  | 'грусть'
  | 'энтузиазм'
  | 'страх'
  | 'гнев'
  | 'отвращение';

export const EMOTION_COLORS: Record<Emotion, string> = {
  нейтральный: 'var(--emo-neu)',
  счастье: 'var(--emo-joy)',
  грусть: 'var(--emo-sad)',
  энтузиазм: 'var(--emo-ent)',
  страх: 'var(--emo-fear)',
  гнев: 'var(--emo-anger)',
  отвращение: 'var(--emo-disg)',
};
