export type Emotion =
  | 'нейтральный'
  | 'счастье'
  | 'грусть'
  | 'энтузиазм'
  | 'страх'
  | 'гнев'
  | 'отвращение';

export const EMOTION_COLORS: Record<Emotion, string> = {
  нейтральный: '#4E87F2',
  счастье: '#FEDC54',
  грусть: '#2CB6FE',
  энтузиазм: '#FFA85C',
  страх: '#AD87E3',
  гнев: '#F49191',
  отвращение: '#7CC87C',
};

export const EMOTION_ACCENT_LIGHT: Record<Emotion, string> = {
  нейтральный: '#E8F0FE',
  счастье: '#FFFDE7',
  грусть: '#E3F7FF',
  энтузиазм: '#FFF3E6',
  страх: '#F3EDFC',
  гнев: '#FEF0F0',
  отвращение: '#EFFAF0',
};
