import { Inject, Injectable, Optional } from "@nestjs/common";

interface PublicReadCacheEntry<T = unknown> {
  expiresAt: number;
  inFlight?: Promise<T>;
  value?: T;
}

const DEFAULT_TTL_MS = 60_000;
const DEFAULT_MAX_ENTRIES = 100;
export const PUBLIC_BOOTSTRAP_CACHE_KEY = "bootstrap:v1";
export const PUBLIC_READ_CACHE_OPTIONS = Symbol("PUBLIC_READ_CACHE_OPTIONS");

export interface PublicReadCacheOptions {
  defaultTtlMs?: number;
  maxEntries?: number;
}

/**
 * Process-local public read-model cache for the current single API process. A multi-replica
 * deployment must replace this provider behind the same contract with shared invalidation.
 */
@Injectable()
export class PublicReadCacheService {
  private readonly entries = new Map<string, PublicReadCacheEntry>();
  private readonly defaultTtlMs: number;
  private readonly maxEntries: number;

  constructor(
    @Optional()
    @Inject(PUBLIC_READ_CACHE_OPTIONS)
    options?: PublicReadCacheOptions
  ) {
    this.defaultTtlMs = options?.defaultTtlMs ?? DEFAULT_TTL_MS;
    this.maxEntries = options?.maxEntries ?? DEFAULT_MAX_ENTRIES;
  }

  getOrLoad<T>(key: string, loader: () => Promise<T>, ttlMs = this.defaultTtlMs): Promise<T> {
    const now = Date.now();
    this.pruneExpired(now);
    const existing = this.entries.get(key) as PublicReadCacheEntry<T> | undefined;
    if (existing?.inFlight) return existing.inFlight;
    if (existing && existing.expiresAt > now) return Promise.resolve(existing.value as T);
    if (existing) this.entries.delete(key);

    this.enforceEntryBound();
    const entry: PublicReadCacheEntry<T> = { expiresAt: 0 };
    const inFlight = Promise.resolve()
      .then(loader)
      .then(
        (value) => {
          if (this.entries.get(key) === entry) {
            entry.value = value;
            entry.expiresAt = Date.now() + Math.max(0, ttlMs);
            delete entry.inFlight;
          }
          return value;
        },
        (error: unknown) => {
          if (this.entries.get(key) === entry) this.entries.delete(key);
          throw error;
        }
      );
    entry.inFlight = inFlight;
    this.entries.set(key, entry);
    return inFlight;
  }

  invalidate(key?: string): void {
    if (key) this.entries.delete(key);
    else this.entries.clear();
  }

  private pruneExpired(now: number): void {
    for (const [key, entry] of this.entries) {
      if (!entry.inFlight && entry.expiresAt <= now) this.entries.delete(key);
    }
  }

  private enforceEntryBound(): void {
    const boundedMaximum = Math.max(1, this.maxEntries);
    while (this.entries.size >= boundedMaximum) {
      const oldestKey = this.entries.keys().next().value as string | undefined;
      if (!oldestKey) return;
      this.entries.delete(oldestKey);
    }
  }
}
