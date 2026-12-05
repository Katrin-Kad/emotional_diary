import { isEmotionalUI } from './variant';
import { EMOTION_COLORS, type Emotion } from './emotions';

let themeTimer: ReturnType<typeof setTimeout> | null = null;

export function resetTheme(): void {
  if (themeTimer !== null) clearTimeout(themeTimer);
  themeTimer = null;

  const style = document.documentElement.style;
  style.removeProperty('--ui-accent');
  style.removeProperty('--theme-color');
}

export function applyTheme(emotion: Emotion): void {
  if (!isEmotionalUI) return;

  if (themeTimer !== null) clearTimeout(themeTimer);
  const color = EMOTION_COLORS[emotion] ?? 'var(--accent)';
  const style = document.documentElement.style;
  style.setProperty('--ui-accent', color);
  style.setProperty('--theme-color', color);
  themeTimer = setTimeout(resetTheme, 6000);
}
