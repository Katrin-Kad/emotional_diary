const key = 'affecta-guest-draft';
export const guestDiaryPath = '/diary?from=try';

type GuestDraft = { id: string; text: string };

export function storeGuestDraft(text: string): boolean {
  try {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem(key, JSON.stringify({ id, text }));
    return true;
  } catch {
    return false;
  }
}

export function readGuestDraft(): GuestDraft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const draft: Partial<GuestDraft> | null = JSON.parse(raw);
    return draft && typeof draft.id === 'string' && /^[a-f0-9]{32}$/.test(draft.id)
      && typeof draft.text === 'string' && draft.text.trim() ? { id: draft.id, text: draft.text } : null;
  } catch {
    return null;
  }
}

export function clearGuestDraft(id: string): void {
  if (readGuestDraft()?.id !== id) return;
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Storage can be disabled while the page is open.
  }
}
