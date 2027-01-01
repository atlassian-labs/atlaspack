/** Default number of blob bytes that bundle writes may hold at once. */
export const DEFAULT_WRITE_BYTE_BUDGET = 1024 * 1024 * 1024;

/** The smallest buffer the pool hands out. */
const MIN_SLAB_SIZE = 64 * 1024;

/** A cache that can read a blob into a buffer the caller provides. */
export type BlobIntoReader = {
  getBlobSize(key: string): number | null;
  getBlobInto(key: string, target: Buffer): number;
};

export function canReadBlobInto(cache: unknown): cache is BlobIntoReader {
  return (
    cache != null &&
    typeof (cache as BlobIntoReader).getBlobSize === 'function' &&
    typeof (cache as BlobIntoReader).getBlobInto === 'function'
  );
}

function slabSize(size: number): number {
  let slab = MIN_SLAB_SIZE;
  while (slab < size) {
    slab *= 2;
  }
  return slab;
}

/**
 * Limits the bytes of cache blobs that are read but not yet written, and
 * reuses the buffers they are read into.
 *
 * All write requests start at once, and each one used to read its blobs into
 * a new Buffer as soon as it ran. The main thread then allocated every output
 * byte as external memory and held gigabytes of it at a time. V8 answers both
 * with full mark-compacts of the whole heap.
 *
 * `use` and `useBlob` read a blob only while fewer than `limit` bytes are
 * held, one read at a time, and give the bytes back when the write is done. A
 * blob larger than the limit is still admitted once the budget is under the
 * limit, so at most `limit` plus one blob is held. `useBlob` reads into a
 * pooled buffer that is reused once its write has finished.
 */
export class WriteByteBudget {
  readonly limit: number;
  private _held: number = 0;
  private _reading: boolean = false;
  private _waiting: Array<() => void> = [];
  private _free: Map<number, Array<Buffer>> = new Map();
  private _freeBytes: number = 0;

  constructor(limit: number) {
    this.limit = limit;
  }

  get held(): number {
    return this._held;
  }

  get pooled(): number {
    return this._freeBytes;
  }

  /** Reads a blob with `read`, then writes it with `write`. */
  async use<T>(
    read: () => Promise<Buffer>,
    write: (blob: Buffer) => Promise<T>,
  ): Promise<T> {
    await this._admit();

    let size = 0;
    let blob: Buffer;
    try {
      blob = await read();
      size = blob.byteLength;
      this._held += size;
    } finally {
      this._reading = false;
      this._next();
    }

    try {
      return await write(blob);
    } finally {
      this._held -= size;
      this._next();
    }
  }

  /**
   * Reads the blob `key` into a pooled buffer, then writes it with `write`.
   * The buffer is reused after `write` resolves, so `write` must not keep
   * any reference to the blob past that point. After a failed write the
   * buffer is dropped instead.
   */
  async useBlob<T>(
    cache: BlobIntoReader,
    key: string,
    write: (blob: Buffer) => Promise<T>,
  ): Promise<T> {
    await this._admit();

    let slab: Buffer;
    let blob: Buffer;
    try {
      let size = cache.getBlobSize(key);
      if (size == null) {
        throw new Error(`Key ${key} not found in cache`);
      }
      slab = this._take(size);
      blob = slab.subarray(0, cache.getBlobInto(key, slab));
      this._held += slab.byteLength;
    } finally {
      this._reading = false;
      this._next();
    }

    let written = false;
    try {
      let result = await write(blob);
      written = true;
      return result;
    } finally {
      this._held -= slab.byteLength;
      if (written) {
        this._give(slab);
      }
      this._next();
    }
  }

  private async _admit(): Promise<void> {
    if (this._reading || this._held >= this.limit || this._waiting.length) {
      await new Promise<void>((resolve) => this._waiting.push(resolve));
    }
    this._reading = true;
  }

  private _next() {
    if (!this._reading && this._held < this.limit) {
      let resolve = this._waiting.shift();
      if (resolve) {
        // Reserve the read slot now, so no other caller starts a read before
        // this one resumes.
        this._reading = true;
        resolve();
      }
    }
  }

  private _take(size: number): Buffer {
    let capacity = slabSize(size);
    let slab = this._free.get(capacity)?.pop();
    if (slab) {
      this._freeBytes -= capacity;
      return slab;
    }
    return Buffer.allocUnsafeSlow(capacity);
  }

  private _give(slab: Buffer) {
    // Keep at most `limit` bytes of idle buffers.
    if (this._freeBytes + slab.byteLength > this.limit) {
      return;
    }
    let free = this._free.get(slab.byteLength);
    if (!free) {
      free = [];
      this._free.set(slab.byteLength, free);
    }
    free.push(slab);
    this._freeBytes += slab.byteLength;
  }
}

let budget: WriteByteBudget | null = null;

/**
 * The budget shared by all write requests of this process. The limit is
 * `ATLASPACK_WRITE_BYTE_BUDGET_MB` megabytes when set, else 1 GiB.
 */
export function getWriteByteBudget(): WriteByteBudget {
  if (budget == null) {
    let mb = Number(process.env.ATLASPACK_WRITE_BYTE_BUDGET_MB);
    budget = new WriteByteBudget(
      Number.isFinite(mb) && mb > 0
        ? mb * 1024 * 1024
        : DEFAULT_WRITE_BYTE_BUDGET,
    );
  }
  return budget;
}
