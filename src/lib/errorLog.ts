export interface ClientErrorRecord {
  id: string;
  timestamp: string;
  scope: string;
  message: string;
  code?: string;
}

const MAX_RECORDS = 40;
const buffer: ClientErrorRecord[] = [];

export function logClientError(scope: string, error: unknown, code?: string): void {
  const message =
    error instanceof Error
      ? error.message.slice(0, 300)
      : typeof error === 'string'
      ? error.slice(0, 300)
      : 'Unknown error';

  const record: ClientErrorRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    scope: scope.slice(0, 60),
    message,
    code,
  };

  buffer.push(record);
  if (buffer.length > MAX_RECORDS) {
    buffer.splice(0, buffer.length - MAX_RECORDS);
  }

  if (import.meta.env.DEV) {
    console.warn(`[Brinsharp:${record.scope}]`, record.message);
  }
}

export function getRecentClientErrors(): ClientErrorRecord[] {
  return [...buffer];
}

export function clearClientErrors(): void {
  buffer.length = 0;
}
