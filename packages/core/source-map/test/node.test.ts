import assert from 'assert';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';
import NodeSourceMap from '../src/node';
import {SOURCE_MAP_VERSION} from '../src/SourceMap';

describe('NodeSourceMap', () => {
  describe('safeToBuffer', () => {
    it('should return undefined if the source map is null or undefined', () => {
      assert(NodeSourceMap.safeToBuffer(null) === undefined);
      assert(NodeSourceMap.safeToBuffer(undefined) === undefined);
    });

    it('should throw if the version does not have atlaspack: prefix', () => {
      try {
        NodeSourceMap.safeToBuffer({
          libraryVersion: '2.1.1',
          toBuffer: () => Buffer.from('mock'),
        } as any);
        assert.fail('Expected an error to be thrown');
      } catch (e) {
        if (e instanceof Error) {
          assert(
            e.message.includes('Source map is not an Atlaspack SourceMap'),
            'Message was: ' + e.message,
          );
        } else {
          assert.fail('Expected an error to be thrown');
        }
      }
    });

    it('should throw if the major version does not match', () => {
      try {
        NodeSourceMap.safeToBuffer({
          libraryVersion: 'atlaspack:2.1.1',
          toBuffer: () => Buffer.from('mock'),
        } as any);
        assert.fail('Expected an error to be thrown');
      } catch (e) {
        if (e instanceof Error) {
          assert(
            e.message.includes('Source map is not an Atlaspack SourceMap'),
            'Message was: ' + e.message,
          );
        } else {
          assert.fail('Expected an error to be thrown');
        }
      }
    });

    it('should accept source maps with same version', () => {
      const mockBuffer = Buffer.from('mock');
      const result = NodeSourceMap.safeToBuffer({
        libraryVersion: SOURCE_MAP_VERSION,
        toBuffer: () => mockBuffer,
      } as any);
      assert.strictEqual(result, mockBuffer);
    });

    it('should accept source maps with same major version but different minor/patch', () => {
      const mockBuffer = Buffer.from('mock');
      const result = NodeSourceMap.safeToBuffer({
        libraryVersion: SOURCE_MAP_VERSION.substring(
          0,
          SOURCE_MAP_VERSION.indexOf('.'),
        ),
        toBuffer: () => mockBuffer,
      } as any);
      assert.strictEqual(result, mockBuffer);
    });
  });

  // Builds a bundle map the way a packager does: many small asset maps with overlapping
  // names and sources, appended at line offsets, some sent through a buffer first.
  function composeBundle() {
    let bundle = new NodeSourceMap('/root');
    let line = 0;
    for (let i = 0; i < 60; i++) {
      let asset = new NodeSourceMap('/root');
      asset.addVLQMap({
        version: 3,
        sources: [`/root/src/f${i % 7}.js`, `src/shared${i % 3}.js`],
        sourcesContent: [`content ${i % 7}`, null],
        names: [`n${i % 11}`, `n${(i * 5) % 13}`, `name_${i % 4}`, ''],
        mappings: 'AAAAA,CAACC;AACAC,EAAED;ACAFC',
      } as any);
      bundle.addName(`extra${i % 9}`);
      bundle.addSource(`/root/src/extra${i % 5}.js`);
      if (i % 3 === 0) {
        bundle.addBuffer(asset.toBuffer(), line);
      } else {
        bundle.addSourceMap(asset, line);
        assert.deepEqual(asset.getNames(), []);
        assert.equal(asset.addName('n1'), 0);
      }
      line += 3;
    }
    let restored = new NodeSourceMap('/root', bundle.toBuffer());
    assert.equal(restored.addName('n3'), restored.getNameIndex('n3'));
    return {
      buffer: bundle.toBuffer(),
      names: bundle.getNames(),
      sources: bundle.getSources(),
      vlq: bundle.toVLQ(),
      restoredNames: restored.getNames(),
    };
  }

  describe('sourceMapNameIndex', () => {
    afterEach(() => {
      setFeatureFlags(DEFAULT_FEATURE_FLAGS);
    });

    it('interns names and sources the same way with the flag off and on', () => {
      setFeatureFlags({...DEFAULT_FEATURE_FLAGS, sourceMapNameIndex: false});
      let off = composeBundle();
      setFeatureFlags({...DEFAULT_FEATURE_FLAGS, sourceMapNameIndex: true});
      let on = composeBundle();

      assert.equal(new Set(off.names).size, off.names.length);
      assert.equal(new Set(off.sources).size, off.sources.length);
      assert.deepEqual(on.names, off.names);
      assert.deepEqual(on.sources, off.sources);
      assert.deepEqual(on.vlq, off.vlq);
      assert.deepEqual(on.restoredNames, off.restoredNames);
      assert(on.buffer.equals(off.buffer), 'toBuffer() differs');
    });
  });

  describe('fromVLQJSONAsync', () => {
    afterEach(() => {
      setFeatureFlags(DEFAULT_FEATURE_FLAGS);
    });

    const maps = [
      {
        version: 3,
        sources: ['/root/src/a.js', 'src/b\u00e9.js', '/root/src/a.js'],
        sourcesContent: ['const a = "\\n";\n', null, ''],
        names: ['a', 'b', 'a', '', '\ud83d\ude00'],
        mappings: 'AAAAA,IAAIC;AACJC,MCDEC;AAEFC',
      },
      // No sourcesContent, names or sources.
      {version: 3, sources: ['x.js'], mappings: 'AAAA;AACA', names: []},
      {mappings: 'A,C;E'},
      // A sourcesContent shorter than sources, and a null one.
      {sources: ['x.js', 'y.js'], sourcesContent: ['x'], mappings: 'AAAA;ACAA'},
      {sources: ['x.js'], sourcesContent: null, names: [], mappings: 'AAAA'},
      {sources: [], names: [], mappings: ''},
    ];

    function viaJS(json: string) {
      let map = new NodeSourceMap('/root');
      map.addVLQMap(JSON.parse(json));
      return map;
    }

    for (let sourceMapNameIndex of [false, true]) {
      it(`builds the same map as addVLQMap(JSON.parse(json)) (sourceMapNameIndex: ${String(sourceMapNameIndex)})`, async () => {
        setFeatureFlags({...DEFAULT_FEATURE_FLAGS, sourceMapNameIndex});
        for (let map of maps) {
          let json = JSON.stringify(map);
          let expected = viaJS(json);
          let actual = await NodeSourceMap.fromVLQJSONAsync('/root', json);
          assert(actual instanceof NodeSourceMap, json);
          assert(actual.toBuffer().equals(expected.toBuffer()), json);
          assert.deepEqual(actual.toVLQ(), expected.toVLQ());
          assert.deepEqual(
            await actual.stringify({}),
            await expected.stringify({}),
          );

          let original = new NodeSourceMap('/root');
          original.addVLQMap(maps[0] as any);
          actual.extends(original);
          expected.extends(original);
          assert(actual.toBuffer().equals(expected.toBuffer()), json);
          assert.equal(actual.addName('new'), expected.addName('new'));
        }
      });
    }

    it('resolves to null when the JSON is not in the shape addVLQMap takes unchanged', async () => {
      for (let json of [
        'not json',
        '{"sources":[]}',
        '{"mappings":null}',
        '{"mappings":"","sources":[null]}',
        '{"mappings":"","names":null}',
        '{"mappings":"","sourcesContent":[1]}',
        '{"mappings":"","mappings":""}',
        '{"mappings":"AAAA","sources":["a.js"],"names":["\\ud800"]}',
      ]) {
        assert.equal(await NodeSourceMap.fromVLQJSONAsync('/root', json), null);
      }
    });

    it('rejects with the error addVLQMap throws', async () => {
      let json = '{"mappings":"AAAA","sources":[]}';
      let expected;
      try {
        viaJS(json);
      } catch (err: any) {
        expected = err.message;
      }
      assert(expected);
      await assert.rejects(NodeSourceMap.fromVLQJSONAsync('/root', json), {
        message: expected,
      });
    });

    it('fromNativeInstance only takes a native source map', () => {
      assert.throws(() => NodeSourceMap.fromNativeInstance('/root', {} as any));
    });
  });
});
