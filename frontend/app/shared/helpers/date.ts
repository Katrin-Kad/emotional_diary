export const today = (): string => new Date().toISOString().slice(0, 10);

export const monthAgo = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
};
