import assert from 'assert';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';
import SourceMap from '@atlaspack/source-map';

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

  describe('optimize with optimizerNativeHandoff', () => {
    let nativeMaps = 0;
    let fromNativeInstance = SourceMap.fromNativeInstance;
    beforeEach(() => {
      nativeMaps = 0;
      SourceMap.fromNativeInstance = (...args) => {
        nativeMaps++;
        return fromNativeInstance(...args);
      };
    });

    afterEach(() => {
      SourceMap.fromNativeInstance = fromNativeInstance;
    });

    const code = [
      "const fs = require('fs');",
      "const path = require('path');",
      "const kept = require('kept');",
      'function main(é) {',
      "  return [fs.readFile('./x'), path.join('a', '\u{1F600}'), kept, é];",
      '}',
      'module.exports = main;',
      '',
    ].join('\n');

    function originalMap() {
      let map = new SourceMap('/root');
      map.addVLQMap({
        version: 3,
        sources: ['/root/src/a.js', 'src/b.js'],
        sourcesContent: ['original a', null],
        names: ['fs', 'path', 'main', 'kept'],
        mappings: 'AAAAA;AACAC;AACAC,CAACC;ACFD;AACA;AACA;AACA',
      } as any);
      return map;
    }

    async function run(
      flags: {optimizerNativeHandoff: boolean; sourceMapNameIndex: boolean},
      opts: {sourceMap: boolean; withOriginal: boolean; ids: Set<string>},
    ) {
      setFeatureFlags({...DEFAULT_FEATURE_FLAGS, ...flags});
      let optimizer = loadOptimizer();
      let warnings: Array<unknown> = [];
      let outputs = [];
      // Two bundles with the same config, as a worker sees them.
      for (let i = 0; i < 2; i++) {
        let result = await optimizer.optimize({
          bundle: {
            name: `bundle${i}.js`,
            env: {shouldOptimize: true, sourceMap: opts.sourceMap},
          },
          contents: Buffer.from(code),
          map: opts.withOriginal ? originalMap() : null,
          logger: {warn: (w: unknown) => warnings.push(w)},
          bundleConfig: {assetPublicIdsWithSideEffects: opts.ids},
          options: {projectRoot: '/root'},
        });
        outputs.push({
          contents: result.contents,
          map:
            result.map == null
              ? null
              : {
                  buffer: result.map.toBuffer(),
                  json: await result.map.stringify({}),
                  names: result.map.getNames(),
                },
        });
      }
      assert.deepEqual(warnings, []);
      return outputs;
    }

    for (let sourceMapNameIndex of [false, true]) {
      for (let sourceMap of [false, true]) {
        for (let withOriginal of [false, true]) {
          it(`gives the same code and map as the default path (sourceMapNameIndex: ${String(sourceMapNameIndex)}, sourceMap: ${String(sourceMap)}, original map: ${String(withOriginal)})`, async () => {
            let ids = new Set(['kept']);
            let opts = {sourceMap, withOriginal, ids};
            let off = await run(
              {optimizerNativeHandoff: false, sourceMapNameIndex},
              opts,
            );
            assert.equal(nativeMaps, 0);
            let on = await run(
              {optimizerNativeHandoff: true, sourceMapNameIndex},
              opts,
            );
            // Both bundles got the map built natively, rather than the fallback.
            assert.equal(nativeMaps, sourceMap ? 2 : 0);

            assert.match(off[0].contents, /require\('kept'\)/);
            assert.doesNotMatch(off[0].contents, /require\('fs'\);/);
            for (let i = 0; i < 2; i++) {
              assert.equal(on[i].contents, off[i].contents);
              assert.equal(on[i].map == null, !sourceMap);
              if (sourceMap) {
                assert(on[i].map?.buffer.equals(off[i].map?.buffer));
                assert.deepEqual(on[i].map?.json, off[i].map?.json);
                assert.deepEqual(on[i].map?.names, off[i].map?.names);
              }
            }
          });
        }
      }
    }

    it('builds the native ignore set again for a different id set', async () => {
      let opts = {sourceMap: false, withOriginal: false};
      let flags = {optimizerNativeHandoff: true, sourceMapNameIndex: true};
      let optimizer = loadOptimizer();
      setFeatureFlags({...DEFAULT_FEATURE_FLAGS, ...flags});
      let optimize = (ids: Set<string>) =>
        optimizer.optimize({
          bundle: {name: 'b.js', env: {shouldOptimize: true, sourceMap: false}},
          contents: Buffer.from(code),
          map: null,
          logger: {warn: () => assert.fail('warned')},
          bundleConfig: {assetPublicIdsWithSideEffects: ids},
          options: {projectRoot: '/root'},
        });
      let kept = (await optimize(new Set(['kept']))).contents;
      let none = (await optimize(new Set())).contents;
      let fs = (await optimize(new Set(['fs']))).contents;
      assert.match(kept, /require\('kept'\);/);
      assert.doesNotMatch(none, /require\('kept'\);/);
      assert.match(fs, /require\('fs'\);/);
      assert.doesNotMatch(fs, /require\('kept'\);/);
      assert.equal(
        kept,
        (
          await run(
            {...flags, optimizerNativeHandoff: false},
            {...opts, ids: new Set(['kept'])},
          )
        )[0].contents,
      );
    });
  });
});
