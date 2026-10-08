export type JsonRecord = Readonly<Record<string, unknown>>;

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Geçersiz JSON'da hata fırlatmak yerine `undefined` döner. */
export function parseJson(raw: string): unknown {
  try {
    const data: unknown = JSON.parse(raw);
    return data;
  } catch {
    return undefined;
  }
}

export function isUnknownArray(value: unknown): value is ReadonlyArray<unknown> {
  return Array.isArray(value);
}
