import assert from 'assert';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';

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
  flagPerBundle?: Array<boolean>,
): Array<{ids: Array<string>; cacheKey: string | undefined}> {
  let optimizer = loadOptimizer();
  let results = [];
  for (let i = 0; i < bundleCount; i++) {
    if (flagPerBundle != null) {
      setCacheKeyFlag(flagPerBundle[i]);
    }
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

function setCacheKeyFlag(inlineRequiresConfigCacheKey: boolean) {
  setFeatureFlags({...DEFAULT_FEATURE_FLAGS, inlineRequiresConfigCacheKey});
}

describe('InlineRequires', () => {
  afterEach(() => {
    setFeatureFlags(DEFAULT_FEATURE_FLAGS);
  });

  describe('loadBundleConfig', () => {
    for (let flag of [false, true]) {
      it(`gives every bundle the side-effecting asset ids (inlineRequiresConfigCacheKey: ${String(flag)})`, () => {
        setCacheKeyFlag(flag);
        let configs = loadBundleConfigs(
          [
            asset('1', true),
            {type: 'dependency', value: {id: 'd', sideEffects: true}},
            asset('2', false),
            asset('3', true),
          ],
          3,
        );

        for (let {ids} of configs) {
          assert.deepEqual(ids, ['p1', 'p3']);
        }
      });

      it(`gives an empty id set when the first bundle is not optimized (inlineRequiresConfigCacheKey: ${String(flag)})`, () => {
        setCacheKeyFlag(flag);
        let configs = loadBundleConfigs([asset('1', true)], 2, false);

        for (let {ids} of configs) {
          assert.deepEqual(ids, []);
        }
      });
    }

    it('sets no cache key when inlineRequiresConfigCacheKey is off', () => {
      setCacheKeyFlag(false);
      let configs = loadBundleConfigs([asset('1', true)], 3);

      assert.deepEqual(
        configs.map(({cacheKey}) => cacheKey),
        [undefined, undefined, undefined],
      );
    });

    it('gives every bundle the side-effecting asset ids and the same cache key', () => {
      setCacheKeyFlag(true);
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

    it('sets the key of the existing id set when the flag turns on after the first bundle', () => {
      let nodes = [asset('1', true), asset('2', false), asset('3', true)];
      setCacheKeyFlag(true);
      let expectedKey = loadBundleConfigs(nodes, 1)[0].cacheKey;

      let configs = loadBundleConfigs(nodes, 3, true, [false, true, true]);

      assert.deepEqual(
        configs.map(({cacheKey}) => cacheKey),
        [undefined, expectedKey, expectedKey],
      );
      for (let {ids} of configs) {
        assert.deepEqual(ids, ['p1', 'p3']);
      }
    });

    it('sets a different cache key for a different set of ids', () => {
      setCacheKeyFlag(true);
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
      setCacheKeyFlag(true);
      let configs = loadBundleConfigs([asset('1', true)], 2, false);
      let empty = loadBundleConfigs([], 1)[0];

      for (let {ids, cacheKey} of configs) {
        assert.deepEqual(ids, []);
        assert.equal(cacheKey, empty.cacheKey);
      }
    });
  });
});
