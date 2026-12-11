import GhostReaction from './GhostReaction/GhostReaction';
import GhostSprite, { type GhostSpriteProps } from './GhostSprite/GhostSprite';

interface GhostProps extends GhostSpriteProps {
  reactionId?: number;
}

export default function Ghost({ size, state, emotion, reactionId, still }: GhostProps) {
  if (state === 'react') {
    if (!emotion) return <GhostSprite size={size} state="idle" />;
    return <GhostReaction key={`${emotion}:${reactionId}`} size={size} emotion={emotion} />;
  }

  return <GhostSprite size={size} state={state} still={still} />;
}
