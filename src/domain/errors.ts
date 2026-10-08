/** Uygulamaya ait tüm hataların tabanı; `instanceof` kontrolleri derlenmiş kodda da çalışsın diye prototipi düzeltir. */
export abstract class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Depolamaya okuma/yazma başarısız olduğunda. */
export class PersistenceError extends DomainError {
  readonly originalError: unknown;

  constructor(message: string, originalError: unknown) {
    super(message);
    this.originalError = originalError;
  }
}
