import assert from 'assert';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';
import SourceMap from '@atlaspack/source-map';

const CONFIG = Symbol.for('parcel-plugin-config');
const optimizer = require('../src/SwcOptimizer').default[CONFIG];

const code = [
  'function add(first, second) {',
  '  const total = first + second;',
  "  console.log('total \u00e9 \\u{1F600}', total);",
  '  return total;',
  '}',
  'module.exports = add(1, 2);',
  '',
].join('\n');

function originalMap() {
  let map = new SourceMap('/root');
  map.addVLQMap({
    version: 3,
    sources: ['/root/src/add.js', 'src/other.js'],
    sourcesContent: ['original add', null],
    names: ['add', 'first', 'second', 'total'],
    mappings: 'AAAAA,SAASC,OAAOC;EACdC;ACDF;AACA;AACA;AACA',
  } as any);
  return map;
}

async function run(
  flags: {optimizerNativeHandoff: boolean; sourceMapNameIndex: boolean},
  opts: {sourceMap: boolean; withOriginal: boolean},
) {
  setFeatureFlags({...DEFAULT_FEATURE_FLAGS, ...flags});
  let result = await optimizer.optimize({
    contents: code,
    map: opts.withOriginal ? originalMap() : null,
    bundle: {
      env: {
        shouldOptimize: true,
        sourceMap: opts.sourceMap,
        outputFormat: 'commonjs',
      },
    },
    config: undefined,
    options: {projectRoot: '/root'},
    getSourceMapReference: (map: SourceMap) => {
      assert(map instanceof SourceMap);
      return Promise.resolve('bundle.js.map');
    },
  });
  return {
    contents: result.contents,
    map:
      result.map == null
        ? null
        : {
            buffer: result.map.toBuffer(),
            json: await result.map.stringify({}),
          },
  };
}

describe('SwcOptimizer', () => {
  let nativeMaps = 0;
  let fromVLQJSONAsync = SourceMap.fromVLQJSONAsync;
  beforeEach(() => {
    nativeMaps = 0;
    SourceMap.fromVLQJSONAsync = async (...args) => {
      let map = await fromVLQJSONAsync(...args);
      if (map != null) nativeMaps++;
      return map;
    };
  });

  afterEach(() => {
    SourceMap.fromVLQJSONAsync = fromVLQJSONAsync;
    setFeatureFlags(DEFAULT_FEATURE_FLAGS);
  });

  for (let sourceMapNameIndex of [false, true]) {
    for (let sourceMap of [false, true]) {
      for (let withOriginal of [false, true]) {
        it(`gives the same code and map with optimizerNativeHandoff off and on (sourceMapNameIndex: ${String(sourceMapNameIndex)}, sourceMap: ${String(sourceMap)}, original map: ${String(withOriginal)})`, async () => {
          let opts = {sourceMap, withOriginal};
          let off = await run(
            {optimizerNativeHandoff: false, sourceMapNameIndex},
            opts,
          );
          assert.equal(nativeMaps, 0);
          let on = await run(
            {optimizerNativeHandoff: true, sourceMapNameIndex},
            opts,
          );
          // The native path built the map, rather than falling back.
          assert.equal(nativeMaps, sourceMap ? 1 : 0);

          assert(off.contents.length < code.length);
          assert.equal(
            off.contents.includes('//# sourceMappingURL=bundle.js.map'),
            sourceMap,
          );
          assert.equal(on.contents, off.contents);
          assert.equal(on.map == null, !sourceMap);
          if (sourceMap) {
            assert(on.map?.buffer.equals(off.map?.buffer));
            assert.deepEqual(on.map?.json, off.map?.json);
          }
        });
      }
    }
  }
});
