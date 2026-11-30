export const getApiErrorMessage = (error: unknown): string => {
  if (!error || typeof error !== 'object') return 'Unknown error';
  if ('data' in error) {
    const data = (error as { data?: { error?: string } }).data;
    if (data?.error) return data.error;
    return 'status' in error ? `Error ${(error as { status: unknown }).status}` : 'Unknown error';
  }
  if ('message' in error && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return 'Unknown error';
};
