import { isRecord, parseJson, type JsonRecord } from './json';
import type { KeyValueStorage } from './KeyValueStorage';

export interface VersionedJsonStoreOptions<T> {
  readonly storage: KeyValueStorage;
  readonly key: string;
  readonly version: number;
  /** Doğrulanmış kayıttan değeri üretir; geçersizse `null`. */
  readonly decode: (record: JsonRecord) => T | null;
  readonly encode: (value: T) => JsonRecord;
  /** JSON'dan önceki biçimde kaydedilmiş değerleri okur. */
  readonly decodeLegacy?: (raw: string) => T | null;
}

/** Tek bir anahtarda `{ version, ...alanlar }` biçiminde saklanan değer. */
export class VersionedJsonStore<T> {
  constructor(private readonly options: VersionedJsonStoreOptions<T>) {}

  async read(): Promise<T | null> {
    const raw = await this.options.storage.getItem(this.options.key);
    if (raw === null) return null;

    const legacy = this.options.decodeLegacy?.(raw) ?? null;
    if (legacy !== null) return legacy;

    const data = parseJson(raw);
    if (!isRecord(data) || data.version !== this.options.version) return null;
    return this.options.decode(data);
  }

  write(value: T): Promise<void> {
    const record = { version: this.options.version, ...this.options.encode(value) };
    return this.options.storage.setItem(this.options.key, JSON.stringify(record));
  }

  clear(): Promise<void> {
    return this.options.storage.removeItem(this.options.key);
  }
}
