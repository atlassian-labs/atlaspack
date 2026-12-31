import assert from 'assert';
import path from 'path';
import {
  bundle as _bundle,
  describe,
  it,
  overlayFS,
  outputFS,
  ncp,
  fsFixture,
} from '@atlaspack/test-utils';

const distDir = path.join(__dirname, './dist');

function bundle(path: string) {
  return _bundle(path, {
    inputFS: overlayFS,
    shouldDisableCache: false,
    defaultTargetOptions: {
      distDir,
    },
  });
}

describe('content hashing', function () {
  beforeEach(async () => {
    await outputFS.rimraf(path.join(__dirname, '/input'));
  });

  it.v2('should update content hash when content changes', async function () {
    await ncp(
      path.join(__dirname, '/integration/html-css'),
      path.join(__dirname, '/input'),
    );

    let bundleHtml = () => bundle(path.join(__dirname, '/input/index.html'));
    await bundleHtml();

    let html = await outputFS.readFile(
      path.join(distDir, 'index.html'),
      'utf8',
    );
    let filename = html.match(
      /<link rel="stylesheet" href="[/\\]{1}(index\.[a-f0-9]+\.css)">/,
    )[1];
    assert(await outputFS.exists(path.join(distDir, filename)));

    await outputFS.writeFile(
      path.join(__dirname, '/input/index.css'),
      'body { background: green }',
    );
    await bundleHtml();

    html = await outputFS.readFile(path.join(distDir, 'index.html'), 'utf8');
    let newFilename = html.match(
      /<link rel="stylesheet" href="[/\\]{1}(index\.[a-f0-9]+\.css)">/,
    )[1];
    assert(await outputFS.exists(path.join(distDir, newFilename)));

    assert.notEqual(filename, newFilename);
  });

  it.v2('should update content hash when raw asset changes', async function () {
    await ncp(
      path.join(__dirname, '/integration/import-raw'),
      path.join(__dirname, '/input'),
    );

    let bundleJs = () => bundle(path.join(__dirname, '/input/index.js'));
    await bundleJs();

    let js = await outputFS.readFile(path.join(distDir, 'index.js'), 'utf8');
    let filename = js.match(/(test\.[0-9a-f]+\.txt)/)[1];
    assert(await outputFS.exists(path.join(distDir, filename)));

    await outputFS.writeFile(
      path.join(__dirname, '/input/test.txt'),
      'hello world',
    );
    await bundleJs();

    js = await outputFS.readFile(path.join(distDir, 'index.js'), 'utf8');
    let newFilename = js.match(/(test\.[0-9a-f]+\.txt)/)[1];
    assert(await outputFS.exists(path.join(distDir, newFilename)));

    assert.notEqual(filename, newFilename);
  });

  it.v2(
    'preserves production filenames and map bytes with indexed source maps',
    async () => {
      await fsFixture(overlayFS, __dirname)`
      indexed-source-maps
        index.js:
          globalThis.openBundle = () => import('./async.js');
        async.js:
          export const value = 'async';
        package.json:
          {}
        yarn.lock:
    `;

      let snapshots = [];
      for (let writeSourceMapHashRefOffsets of [false, true]) {
        await outputFS.rimraf(distDir);
        await _bundle(path.join(__dirname, 'indexed-source-maps/index.js'), {
          inputFS: overlayFS,
          mode: 'production',
          shouldDisableCache: true,
          defaultTargetOptions: {distDir, sourceMaps: true},
          featureFlags: {
            fixSourceMapHashRefs: false,
            writeZeroCopy: true,
            writeSourceMapHashRefOffsets,
          },
        });
        let output = (await outputFS.readdir(distDir)).sort();
        assert(output.some((name) => /^async\.[a-f0-9]{8}\.js$/.test(name)));
        assert(
          output.some((name) => /^async\.[a-f0-9]{8}\.js\.map$/.test(name)),
        );
        snapshots.push(
          await Promise.all(
            output.map(async (name) => [
              name,
              await outputFS.readFile(path.join(distDir, name)),
            ]),
          ),
        );
      }

      assert.deepEqual(snapshots[1], snapshots[0]);
    },
  );

  it('should consider bundles with identical contents coming from different filepaths unique', async () => {
    await _bundle(
      path.join(
        __dirname,
        'integration/same-contents-different-filepaths/index.js',
      ),
    );
  });

  it.v2(
    'should generate the same hash for the same distDir inside separate projects',
    async () => {
      let a = await _bundle(
        path.join(__dirname, 'integration/hash-distDir/a/index.html'),
        {
          defaultTargetOptions: {
            sourceMaps: true,
          },
        },
      );
      let b = await _bundle(
        path.join(__dirname, 'integration/hash-distDir/b/index.html'),
        {
          defaultTargetOptions: {
            sourceMaps: true,
          },
        },
      );

      let aBundles = a.getBundles();
      let bBundles = b.getBundles();

      assert.equal(aBundles.length, 2);
      assert.equal(bBundles.length, 2);

      let aJS = aBundles.find((bundle) => bundle.type === 'js');
      if (!aJS) return assert.fail();

      let bJS = bBundles.find((bundle) => bundle.type === 'js');
      if (!bJS) return assert.fail();

      assert(/index\.[a-f0-9]*\.js/.test(path.basename(aJS.filePath)));
      assert.equal(aJS.name, bJS.name);
    },
  );
});
