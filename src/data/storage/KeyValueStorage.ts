export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** Anahtarları listeleyip toplu silebilen depolama (ör. AsyncStorage). */
export interface EnumerableKeyValueStorage extends KeyValueStorage {
  getAllKeys(): Promise<ReadonlyArray<string>>;
  multiRemove(keys: ReadonlyArray<string>): Promise<void>;
}
