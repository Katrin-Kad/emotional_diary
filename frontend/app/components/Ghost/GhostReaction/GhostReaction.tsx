import { useEffect, useState } from 'react';
import type { Emotion } from '../../../shared/helpers/emotions';
import GhostSprite from '../GhostSprite/GhostSprite';

export default function GhostReaction({ size, emotion }: { size: number; emotion: Emotion }) {
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFinished(true), 6500);
    return () => clearTimeout(timer);
  }, []);

  return <GhostSprite size={size} state={finished ? 'idle' : 'react'} emotion={emotion} />;
}
