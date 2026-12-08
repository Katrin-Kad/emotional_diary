import type { Emotion } from '../../shared/helpers/emotions';

export const GHOST_MOTION_QUERY = '(prefers-reduced-motion: no-preference)';

const emotionAssets: Record<Emotion, string | null> = {
  счастье: 'happy',
  энтузиазм: 'enthusiasm',
  грусть: 'sad',
  страх: 'fear',
  нейтральный: 'calm',
  гнев: null,
  отвращение: null,
};

export function ghostSource(emotion: Emotion | undefined, animate: boolean): string {
  const name = emotion === undefined ? 'idle' : emotionAssets[emotion];
  if (!name) return '/mascot/ghost.png';

  return `/mascot/ghost-${name}${animate ? '.webp' : '-poster.png'}`;
}

export function preloadGhostReaction(emotion: Emotion): void {
  if (!emotionAssets[emotion] || !window.matchMedia?.(GHOST_MOTION_QUERY).matches) return;
  const image = new Image();
  image.src = ghostSource(emotion, true);
}

export function preloadGhostPosters(): () => void {
  let afterPaint = 0;
  const beforePaint = requestAnimationFrame(() => {
    afterPaint = requestAnimationFrame(() => {
      const sources = new Set([
        ghostSource(undefined, false),
        ...(Object.keys(emotionAssets) as Emotion[]).map((emotion) => ghostSource(emotion, false)),
      ]);
      for (const source of sources) {
        const image = new Image();
        image.src = source;
      }
    });
  });
  return () => {
    cancelAnimationFrame(beforePaint);
    cancelAnimationFrame(afterPaint);
  };
}
