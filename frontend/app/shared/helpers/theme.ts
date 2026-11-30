import { isEmotionalUI } from './variant';
import { EMOTION_COLORS, EMOTION_ACCENT_LIGHT, type Emotion } from './emotions';

let themeTimer: ReturnType<typeof setTimeout> | null = null;

export function applyTheme(emotion: Emotion): void {
  if (!isEmotionalUI) return;
  const root = document.documentElement;
  root.style.setProperty('--accent', EMOTION_COLORS[emotion] || '#4E87F2');
  root.style.setProperty('--accent-light', EMOTION_ACCENT_LIGHT[emotion] || '#E8F0FE');
  root.style.setProperty('--bg', EMOTION_ACCENT_LIGHT[emotion] || '#fff');

  if (themeTimer) clearTimeout(themeTimer);
  themeTimer = setTimeout(() => {
    root.style.setProperty('--accent', '#4E87F2');
    root.style.setProperty('--accent-light', '#E8F0FE');
    root.style.setProperty('--bg', '#fff');
  }, 6000);
}
