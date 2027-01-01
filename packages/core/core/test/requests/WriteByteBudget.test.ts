import assert from 'assert';
import {
  canReadBlobInto,
  WriteByteBudget,
} from '../../src/requests/WriteByteBudget';

function deferred(): {promise: Promise<void>; resolve: () => void} {
  let resolve: () => void = () => {};
  let promise = new Promise<void>((r) => {
    resolve = r;
  });
  return {promise, resolve};
}

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

describe('WriteByteBudget', () => {
  it('reads and writes a blob and returns the result of the write', async () => {
    let budget = new WriteByteBudget(100);
    let result = await budget.use(
      () => Promise.resolve(Buffer.from('abc')),
      (blob) => {
        assert.equal(budget.held, 3);
        return Promise.resolve(blob.toString());
      },
    );
    assert.equal(result, 'abc');
    assert.equal(budget.held, 0);
  });

  it('does not read more blobs while the budget is used up', async () => {
    let budget = new WriteByteBudget(10);
    let reads: Array<number> = [];
    let writes = [deferred(), deferred(), deferred()];
    let uses = [6, 6, 2].map((size, i) =>
      budget.use(
        () => {
          reads.push(i);
          return Promise.resolve(Buffer.alloc(size));
        },
        () => writes[i].promise,
      ),
    );

    await tick();
    // 6 + 6 is over the limit of 10, so the third read waits.
    assert.deepEqual(reads, [0, 1]);
    assert.equal(budget.held, 12);

    writes[1].resolve();
    await tick();
    assert.deepEqual(reads, [0, 1, 2]);
    assert.equal(budget.held, 8);

    writes[0].resolve();
    writes[2].resolve();
    await Promise.all(uses);
    assert.equal(budget.held, 0);
  });

  it('admits a blob larger than the limit once the budget is under it', async () => {
    let budget = new WriteByteBudget(4);
    let held: Array<number> = [];
    await Promise.all(
      [10, 10].map(() =>
        budget.use(
          () => Promise.resolve(Buffer.alloc(10)),
          async () => {
            await tick();
            held.push(budget.held);
          },
        ),
      ),
    );
    assert.deepEqual(held, [10, 10]);
    assert.equal(budget.held, 0);
  });

  it('reads one blob at a time and in call order', async () => {
    let budget = new WriteByteBudget(1000);
    let reading = 0;
    let maxReading = 0;
    let order: Array<number> = [];
    await Promise.all(
      [0, 1, 2, 3].map((i) =>
        budget.use(
          async () => {
            reading++;
            maxReading = Math.max(maxReading, reading);
            order.push(i);
            await tick();
            reading--;
            return Buffer.alloc(1);
          },
          () => Promise.resolve(),
        ),
      ),
    );
    assert.equal(maxReading, 1);
    assert.deepEqual(order, [0, 1, 2, 3]);
  });

  it('gives the bytes back when a read or a write fails', async () => {
    let budget = new WriteByteBudget(10);
    await assert.rejects(
      budget.use(
        () => Promise.reject(new Error('read failed')),
        () => Promise.resolve(),
      ),
      /read failed/,
    );
    await assert.rejects(
      budget.use(
        () => Promise.resolve(Buffer.alloc(20)),
        () => Promise.reject(new Error('write failed')),
      ),
      /write failed/,
    );
    assert.equal(budget.held, 0);
    // The budget still admits new blobs.
    let result = await budget.use(
      () => Promise.resolve(Buffer.alloc(5)),
      () => Promise.resolve('ok'),
    );
    assert.equal(result, 'ok');
  });

  describe('useBlob', () => {
    function fakeCache(blobs: {[key: string]: Buffer}) {
      let targets: Array<Buffer> = [];
      return {
        targets,
        getBlobSize(key: string): number | null {
          return blobs[key]?.byteLength ?? null;
        },
        getBlobInto(key: string, target: Buffer): number {
          targets.push(target);
          return blobs[key].copy(target);
        },
      };
    }

    it('reads the blob into a buffer and passes exactly its bytes', async () => {
      let budget = new WriteByteBudget(1 << 30);
      let cache = fakeCache({a: Buffer.from('hello'), empty: Buffer.alloc(0)});
      assert.equal(
        await budget.useBlob(cache, 'a', (blob) =>
          Promise.resolve(blob.toString()),
        ),
        'hello',
      );
      assert.equal(
        await budget.useBlob(cache, 'empty', (blob) =>
          Promise.resolve(blob.byteLength),
        ),
        0,
      );
      assert.equal(budget.held, 0);
    });

    it('reuses a buffer once its write has finished', async () => {
      let budget = new WriteByteBudget(1 << 30);
      let cache = fakeCache({
        a: Buffer.alloc(100_000, 'a'),
        b: Buffer.alloc(90_000, 'b'),
      });
      let first = await budget.useBlob(cache, 'a', (blob) =>
        Promise.resolve(Buffer.from(blob)),
      );
      let second = await budget.useBlob(cache, 'b', (blob) =>
        Promise.resolve(Buffer.from(blob)),
      );
      assert.equal(cache.targets.length, 2);
      assert.strictEqual(cache.targets[0], cache.targets[1]);
      assert(first.equals(Buffer.alloc(100_000, 'a')));
      assert(second.equals(Buffer.alloc(90_000, 'b')));
    });

    it('does not share a buffer between writes in flight', async () => {
      let budget = new WriteByteBudget(1 << 30);
      let cache = fakeCache({
        a: Buffer.alloc(1000, 'a'),
        b: Buffer.alloc(1000, 'b'),
      });
      let seen: Array<string> = [];
      await Promise.all(
        ['a', 'b'].map((key) =>
          budget.useBlob(cache, key, async (blob) => {
            await tick();
            seen.push(blob.toString());
          }),
        ),
      );
      assert.notStrictEqual(cache.targets[0], cache.targets[1]);
      assert.deepEqual(seen.sort(), ['a'.repeat(1000), 'b'.repeat(1000)]);
    });

    it('drops the buffer of a failed write and fails for a missing key', async () => {
      let budget = new WriteByteBudget(1 << 30);
      let cache = fakeCache({a: Buffer.from('x')});
      await assert.rejects(
        budget.useBlob(cache, 'a', () => Promise.reject(new Error('boom'))),
        /boom/,
      );
      await budget.useBlob(cache, 'a', () => Promise.resolve());
      assert.notStrictEqual(cache.targets[0], cache.targets[1]);
      await assert.rejects(
        budget.useBlob(cache, 'missing', () => Promise.resolve()),
        /Key missing not found in cache/,
      );
      assert.equal(budget.held, 0);
    });

    it('keeps at most the limit in idle buffers', async () => {
      // Two 64 KiB buffers are in use at once, but only one fits in the
      // limit once they are idle.
      let budget = new WriteByteBudget(100 * 1024);
      let cache = fakeCache({a: Buffer.alloc(10), b: Buffer.alloc(10)});
      let writes = [deferred(), deferred()];
      let uses = ['a', 'b'].map((key, i) =>
        budget.useBlob(cache, key, () => writes[i].promise),
      );
      await tick();
      writes[0].resolve();
      await tick();
      writes[1].resolve();
      await Promise.all(uses);
      assert.notStrictEqual(cache.targets[0], cache.targets[1]);
      assert.equal(budget.pooled, 64 * 1024);
    });

    it('detects caches that can read into a buffer', () => {
      assert(canReadBlobInto(fakeCache({})));
      assert(!canReadBlobInto({getBlob() {}}));
      assert(!canReadBlobInto(null));
    });
  });
});
