import assert from 'assert';
import PackagerRunner from '../src/PackagerRunner';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';

describe('PackagerRunner source map cache metadata', () => {
  const own = 'HASH_REF_0123456789abcdef';
  const other = 'HASH_REF_abcdef0123456789';

  afterEach(() => {
    setFeatureFlags(DEFAULT_FEATURE_FLAGS);
  });

  it('associates source map offsets with the exact cached map bytes', async () => {
    setFeatureFlags({
      ...DEFAULT_FEATURE_FLAGS,
      fixSourceMapHashRefs: false,
      writeZeroCopy: true,
      writeSourceMapHashRefOffsets: true,
    });
    const blobs = new Map<string, Buffer>();
    const infos = new Map<string, unknown>();
    const runner = new PackagerRunner({
      options: {
        cache: {
          setBlob: async (key: string, value: string | Buffer) =>
            blobs.set(key, Buffer.from(value)),
          set: async (key: string, value: unknown) => infos.set(key, value),
          get: async (key: string) => infos.get(key),
          has: async (key: string) => blobs.has(key),
          hasLargeBlob: async () => false,
          getBlob: async (key: string) => blobs.get(key),
        },
      },
    } as unknown as ConstructorParameters<typeof PackagerRunner>[0]);
    const cacheKey = 'bundle';
    const keys = {
      content: PackagerRunner.getContentKey(cacheKey),
      map: PackagerRunner.getMapKey(cacheKey),
      info: PackagerRunner.getInfoKey(cacheKey),
    };
    const code = `//# sourceMappingURL=entry.${own}.js.map`;
    const original = JSON.stringify({file: own});
    const updated = JSON.stringify({file: `é${other}`});
    const first = await runner.writeToCache(keys, 'js', code, original);
    const second = await runner.writeToCache(keys, 'js', code, updated);

    assert.notEqual(first.cacheKeys.map, second.cacheKeys.map);
    assert.deepEqual(first.mapHashRefOffsets, [Buffer.byteLength('{"file":"')]);
    assert.deepEqual(second.mapHashRefOffsets, [
      Buffer.byteLength('{"file":"é'),
    ]);
    assert.deepEqual(blobs.get(first.cacheKeys.map), Buffer.from(original));
    const result = await runner.readFromCache(cacheKey);
    assert(result?.map);
    let contents = '';
    for await (const chunk of result.map) {
      contents += chunk.toString();
    }
    assert.equal(contents, updated);
  });
});
