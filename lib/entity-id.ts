export function createEntityId(prefix: string): string {
  const cryptoObject = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  const uuid = cryptoObject?.randomUUID?.();
  if (uuid) return `${prefix}-${uuid}`;

  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
