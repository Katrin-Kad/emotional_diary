export type Variant = 'a' | 'b';

const COOKIE_NAME = 'ab';

function readVariantCookie(): Variant | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]+)`));
  if (match?.[1] === 'a' || match?.[1] === 'b') return match[1];
  return null;
}

const devOverride = import.meta.env.VITE_VARIANT as Variant | undefined;

export const VARIANT: Variant = devOverride || readVariantCookie() || 'a';

export const isEmotionalUI = VARIANT === 'a';
