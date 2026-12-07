import assert from 'assert';

const CONFIG = Symbol.for('parcel-plugin-config');

type Node = {type: string; value: {id: string; sideEffects: boolean}};

// The side-effect id set is module state, so each build loads a fresh copy.
function loadOptimizer() {
  let path = require.resolve('../src/InlineRequires');
  delete require.cache[path];
  return require(path)[CONFIG];
}

// Loads the bundle config for each bundle of one build and returns, per bundle,
// the ids it was given and the cache key it set.
function loadBundleConfigs(
  nodes: Array<Node>,
  bundleCount: number,
  shouldOptimize = true,
): Array<{ids: Array<string>; cacheKey: string | undefined}> {
  let optimizer = loadOptimizer();
  let results = [];
  for (let i = 0; i < bundleCount; i++) {
    let cacheKey: string | undefined;
    let result = optimizer.loadBundleConfig({
      bundle: {name: `bundle${i}.js`, env: {shouldOptimize}},
      bundleGraph: {
        traverse(visit: (node: Node) => void) {
          for (let node of nodes) visit(node);
        },
        getAssetPublicId: (asset: {id: string}) => 'p' + asset.id,
      },
      config: {
        setCacheKey(key: string) {
          cacheKey = key;
        },
      },
      tracer: {createMeasurement: () => null},
    });
    results.push({
      ids: Array.from(result.assetPublicIdsWithSideEffects),
      cacheKey,
    });
  }
  return results;
}

const asset = (id: string, sideEffects: boolean): Node => ({
  type: 'asset',
  value: {id, sideEffects},
});

describe('InlineRequires', () => {
  describe('loadBundleConfig', () => {
    it('gives every bundle the side-effecting asset ids and the same cache key', () => {
      let configs = loadBundleConfigs(
        [
          asset('1', true),
          {type: 'dependency', value: {id: 'd', sideEffects: true}},
          asset('2', false),
          asset('3', true),
        ],
        3,
      );

      for (let {ids, cacheKey} of configs) {
        assert.deepEqual(ids, ['p1', 'p3']);
        assert.equal(typeof cacheKey, 'string');
        assert.equal(cacheKey, configs[0].cacheKey);
      }
    });

    it('sets a different cache key for a different set of ids', () => {
      let keyFor = (nodes: Array<Node>) =>
        loadBundleConfigs(nodes, 1)[0].cacheKey;

      let one = keyFor([asset('1', true)]);
      let two = keyFor([asset('2', true)]);
      let both = keyFor([asset('1', true), asset('2', true)]);
      let none = keyFor([asset('1', false)]);

      assert.equal(new Set([one, two, both, none]).size, 4);
      assert.equal(keyFor([asset('1', true)]), one);
    });

    it('gives an empty id set and its cache key when the first bundle is not optimized', () => {
      let configs = loadBundleConfigs([asset('1', true)], 2, false);
      let empty = loadBundleConfigs([], 1)[0];

      for (let {ids, cacheKey} of configs) {
        assert.deepEqual(ids, []);
        assert.equal(cacheKey, empty.cacheKey);
      }
    });
  });
});
