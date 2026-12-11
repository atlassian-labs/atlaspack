import path from 'path';
import assert from 'assert';
import Logger from '@atlaspack/logger';
import {
  assertBundles,
  bundle,
  describe,
  findAsset,
  it,
  overlayFS,
  fsFixture,
  run,
} from '@atlaspack/test-utils';
import {hashString} from '@atlaspack/rust';
import {normalizePath} from '@atlaspack/utils';

describe('bundler', function () {
  it('should not create shared bundles when a bundle is being reused and disableSharedBundles is enabled', async function () {
    await fsFixture(overlayFS, __dirname)`
      disable-shared-bundle-single-source
        a.js:
          import foo from './foo';

          export default 5;
        b.js:
          export default 4;
        bar.js:
          import a from './a';
          import b from './b';

          export default 3;
        foo.js:
          import a from './a';
          import b from './b';

          export default 2;
        index.js:
          import('./foo');
          import('./bar');

          export default 1;

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundles": 0,
              "minBundleSize": 200,
              "maxParallelRequests": 100,
              "disableSharedBundles": true
            }
          }

        yarn.lock: {}
    `;

    let b = await bundle(
      path.join(__dirname, 'disable-shared-bundle-single-source/index.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
        inputFS: overlayFS,
      },
    );

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['foo.js', 'a.js', 'b.js'],
      },
      {
        assets: ['a.js', 'b.js', 'foo.js', 'bar.js'],
      },
    ]);

    await run(b);
  });

  it('should not create shared bundles and should warn when disableSharedBundles is set to true with maxParallelRequests set', async function () {
    await fsFixture(overlayFS, __dirname)`
      disable-shared-bundles-true-parallel
        a.js:
          export default 5;
        b.js:
          export default 4;
        bar.js:
          import a from './a';
          import b from './b';

          export default 3;
        foo.js:
          import a from './a';
          import b from './b';

          export default 2;
        index.js:
          import('./foo');
          import('./bar');

          export default 1;

        package.json:
          {
            "@atlaspack/bundler-default": {
              "maxParallelRequests": 100,
              "disableSharedBundles": true
            }
          }

        yarn.lock: {}
    `;

    let messages: Array<
      ProgressLogEvent | DiagnosticLogEvent | TextLogEvent | any
    > = [];
    let loggerDisposable = Logger.onLog((message) => {
      if (message.level !== 'verbose') {
        messages.push(message);
      }
    });
    let b = await bundle(
      path.join(__dirname, 'disable-shared-bundles-true-parallel/index.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
        inputFS: overlayFS,
      },
    );
    loggerDisposable.dispose();

    assert.deepEqual(messages, [
      {
        type: 'log',
        level: 'warn',
        diagnostics: [
          {
            origin: '@atlaspack/bundler-default',
            message:
              'The value of "100" set for maxParallelRequests will not be used as shared bundles have been disabled',
          },
        ],
      },
    ]);

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['foo.js', 'a.js', 'b.js'],
      },
      {
        assets: ['bar.js', 'a.js', 'b.js'],
      },
    ]);

    await run(b);
  });

  it('should not create shared bundles and should warn when disableSharedBundles is set to true with minBundleSize set', async function () {
    await fsFixture(overlayFS, __dirname)`
      disable-shared-bundles-true-min-bundleSize
        a.js:
          export default 5;
        b.js:
          export default 4;
        bar.js:
          import a from './a';
          import b from './b';

          export default 3;
        foo.js:
          import a from './a';
          import b from './b';

          export default 2;
        index.js:
          import('./foo');
          import('./bar');

          export default 1;

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundleSize": 200,
              "disableSharedBundles": true
            }
          }

        yarn.lock: {}
    `;

    let messages: Array<
      ProgressLogEvent | DiagnosticLogEvent | TextLogEvent | any
    > = [];
    let loggerDisposable = Logger.onLog((message) => {
      if (message.level !== 'verbose') {
        messages.push(message);
      }
    });

    let b = await bundle(
      path.join(
        __dirname,
        'disable-shared-bundles-true-min-bundleSize/index.js',
      ),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
        inputFS: overlayFS,
      },
    );

    loggerDisposable.dispose();

    assert.deepEqual(messages, [
      {
        type: 'log',
        level: 'warn',
        diagnostics: [
          {
            origin: '@atlaspack/bundler-default',
            message:
              'The value of "200" set for minBundleSize will not be used as shared bundles have been disabled',
          },
        ],
      },
    ]);

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['foo.js', 'a.js', 'b.js'],
      },
      {
        assets: ['bar.js', 'a.js', 'b.js'],
      },
    ]);

    await run(b);
  });

  it('should not create shared bundles and should warn when disableSharedBundles is set to true with minBundles set', async function () {
    await fsFixture(overlayFS, __dirname)`
      disable-shared-bundles-true-min-bundles
        a.js:
          export default 5;
        b.js:
          export default 4;
        bar.js:
          import a from './a';
          import b from './b';

          export default 3;
        foo.js:
          import a from './a';
          import b from './b';

          export default 2;
        index.js:
          import('./foo');
          import('./bar');

          export default 1;

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundles": 0,
              "disableSharedBundles": true
            }
          }

        yarn.lock: {}
    `;

    let messages: Array<
      ProgressLogEvent | DiagnosticLogEvent | TextLogEvent | any
    > = [];
    let loggerDisposable = Logger.onLog((message) => {
      if (message.level !== 'verbose') {
        messages.push(message);
      }
    });

    let b = await bundle(
      path.join(__dirname, 'disable-shared-bundles-true-min-bundles/index.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
        inputFS: overlayFS,
      },
    );

    loggerDisposable.dispose();

    assert.deepEqual(messages, [
      {
        type: 'log',
        level: 'warn',
        diagnostics: [
          {
            origin: '@atlaspack/bundler-default',
            message:
              'The value of "0" set for minBundles will not be used as shared bundles have been disabled',
          },
        ],
      },
    ]);

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['foo.js', 'a.js', 'b.js'],
      },
      {
        assets: ['bar.js', 'a.js', 'b.js'],
      },
    ]);

    await run(b);
  });

  it('should not create shared bundles and should warn when disableSharedBundles is set to true with minBundles, minBundleSize and maxParallelRequests set', async function () {
    await fsFixture(overlayFS, __dirname)`
      disable-shared-bundles-true-min-bundles-parallel
        a.js:
          export default 5;
        b.js:
          export default 4;
        bar.js:
          import a from './a';
          import b from './b';

          export default 3;
        foo.js:
          import a from './a';
          import b from './b';

          export default 2;
        index.js:
          import('./foo');
          import('./bar');

          export default 1;

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundles": 0,
              "minBundleSize": 200,
              "maxParallelRequests": 100,
              "disableSharedBundles": true
            }
          }

        yarn.lock: {}
    `;

    let messages: Array<
      ProgressLogEvent | DiagnosticLogEvent | TextLogEvent | any
    > = [];
    let loggerDisposable = Logger.onLog((message) => {
      if (message.level !== 'verbose') {
        messages.push(message);
      }
    });

    let b = await bundle(
      path.join(
        __dirname,
        'disable-shared-bundles-true-min-bundles-parallel/index.js',
      ),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
        inputFS: overlayFS,
      },
    );

    loggerDisposable.dispose();

    assert.deepEqual(messages, [
      {
        type: 'log',
        level: 'warn',
        diagnostics: [
          {
            origin: '@atlaspack/bundler-default',
            message:
              'The value of "0" set for minBundles will not be used as shared bundles have been disabled',
          },
        ],
      },
      {
        type: 'log',
        level: 'warn',
        diagnostics: [
          {
            origin: '@atlaspack/bundler-default',
            message:
              'The value of "200" set for minBundleSize will not be used as shared bundles have been disabled',
          },
        ],
      },
      {
        type: 'log',
        level: 'warn',
        diagnostics: [
          {
            origin: '@atlaspack/bundler-default',
            message:
              'The value of "100" set for maxParallelRequests will not be used as shared bundles have been disabled',
          },
        ],
      },
    ]);

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['foo.js', 'a.js', 'b.js'],
      },
      {
        assets: ['bar.js', 'a.js', 'b.js'],
      },
    ]);

    await run(b);
  });

  it('should create shared bundles and should not throw a warning when disableSharedBundles is set to false', async function () {
    await fsFixture(overlayFS, __dirname)`
      disable-shared-bundles-false
        a.js:
          export default 5;
        b.js:
          export default 4;
        bar.js:
          import a from './a';
          import b from './b';

          export default 3;
        foo.js:
          import a from './a';
          import b from './b';

          export default 2;
        index.js:
          import('./foo');
          import('./bar');

          export default 1;

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundles": 0,
              "minBundleSize": 200,
              "maxParallelRequests": 100,
              "disableSharedBundles": false
            }
          }

        yarn.lock: {}
    `;

    let messages: Array<
      ProgressLogEvent | DiagnosticLogEvent | TextLogEvent | any
    > = [];
    let loggerDisposable = Logger.onLog((message) => {
      if (message.level !== 'verbose') {
        messages.push(message);
      }
    });
    let b = await bundle(
      path.join(__dirname, 'disable-shared-bundles-false/index.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
        inputFS: overlayFS,
      },
    );
    loggerDisposable.dispose();

    assert.deepEqual(messages, []);
    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['foo.js'],
      },
      {
        assets: ['bar.js'],
      },
      {
        assets: ['a.js', 'b.js'],
      },
    ]);

    await run(b);
  });

  // TODO: v3 does not run the transformation pipeline over the inline script, and omits the
  // asset size as a result
  it.v2(
    'should not count inline assests towards parallel request limit',
    async function () {
      await fsFixture(overlayFS, __dirname)`
      inlined-assests
        buzz.js:
          export default 7;

        inline-module.js:
          import('./buzz');

          export default 10;

        local.html:
          <!doctype html>
          <html>
            <body>
              <script type="module">
                import './inline-module';
              </script>
            </body>
          </html>

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundles": 1,
              "minBundleSize": 200,
              "maxParallelRequests": 2
            }
          }

        yarn.lock: {}
    `;

      // Shared bundle should not be removed in this case
      let b = await bundle(path.join(__dirname, 'inlined-assests/local.html'), {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {
          assets: ['local.html'],
        },
        {
          assets: ['buzz.js'],
        },
        {
          assets: [
            'inline-module.js',
            'local.html',
            'bundle-url.js',
            'cacheLoader.js',
            'js-loader.js',
          ],
        },
        {
          assets: ['esmodule-helpers.js'],
        },
      ]);

      await run(b);
    },
  );

  it('should not create a shared bundle from an asset if that asset is shared by less than minBundles bundles', async function () {
    let b = await bundle(
      path.join(__dirname, 'integration/min-bundles/index.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
      },
    );

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'css-loader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        // a and b are shared between only 2 bundles so they are kept in each bundle
        assets: ['bar.js', 'a.js', 'b.js'],
      },
      {
        assets: ['buzz.js'],
      },
      {
        assets: ['a.js', 'b.js', 'foo.js'],
      },
      {
        // c is shared between 3 different bundles, so it stays
        assets: ['c.js'],
      },
      {
        assets: ['styles.css'],
      },
      {
        assets: ['local.html'],
      },
    ]);

    await run(b);
  });

  it('should remove reused bundle (over shared bundles based on size) if the bundlegroup hit the parallel request limit', async function () {
    let b = await bundle(
      path.join(
        __dirname,
        'integration/shared-bundle-reused-bundle-remove-reuse/index.js',
      ),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
      },
    );

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'css-loader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['bar.js', 'foo.js', 'a.js', 'b.js'],
      },
      {
        assets: ['buzz.js'],
      },
      {
        assets: ['c.js'],
      },
      {
        assets: ['a.js', 'b.js', 'foo.js'],
      },
      {
        assets: ['styles.css'],
      },
      {
        assets: ['local.html'],
      },
    ]);

    await run(b);
  });

  // This test case is the same as previous except we remove the shared bundle since it is smaller
  it('should remove shared bundle (over reused bundles based on size) if the bundlegroup hit the parallel request limit', async function () {
    let b = await bundle(
      path.join(
        __dirname,
        'integration/shared-bundle-reused-bundle-remove-shared/index.js',
      ),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
      },
    );

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'css-loader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['bar.js', 'c.js'],
      },
      {
        // A consequence of our shared bundle 'c'  being removed for the bundleGroup bar
        // is that it must also be removed for buzz, even though the buzz bundleGroup does not
        // hit the parallel request limit. This is because the shared bundle is no longer sharing
        // it is only attached to one bundle and thus should be removed.
        assets: ['buzz.js', 'c.js'],
      },
      {
        assets: ['a.js', 'b.js', 'foo.js'],
      },
      {
        assets: ['styles.css'],
      },
      {
        assets: ['local.html'],
      },
    ]);

    await run(b);
  });

  it('should not remove shared bundle from graph if one bundlegroup hits the parallel request limit, and at least 2 other bundleGroups that need it do not', async function () {
    //The shared bundle should only be 'put back' for the bundlegroups which hit the parallel request limit
    // But if there are at least two other bundlegroups using this shared bundle that do not hit the max limit
    // the shared bundle should not be removed from the graph
    let b = await bundle(
      path.join(
        __dirname,
        'integration/shared-bundle-remove-from-one-group-only/index.js',
      ),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
      },
    );

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'css-loader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['bar.js', 'c.js'], // shared bundle merged back
      },
      {
        assets: ['buzz.js'],
      },
      {
        assets: ['c.js'], // shared bundle
      },
      {
        assets: ['foo.js'],
      },
      {
        assets: ['styles.css'],
      },
      {
        assets: ['local.html'],
      },
    ]);

    await run(b);
  });

  it('should not remove shared bundle from graph if its parent (a reused bundle) is removed by parallel request limit', async function () {
    //The shared bundle should only be 'put back' for the bundlegroups which hit the parallel request limit
    // But if there are at least two other bundlegroups using this shared bundle that do not hit the max limit
    // the shared bundle should not be removed from the graph
    let b = await bundle(
      path.join(
        __dirname,
        'integration/shared-bundle-between-reused-bundle-removal/index.js',
      ),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
      },
    );

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'css-loader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['bar.js', 'foo.js', 'a.js', 'b.js'], // shared bundle merged back
      },
      {
        assets: ['buzz.js'],
      },
      {
        assets: ['c.js'], // shared bundle
      },
      {
        assets: ['foo.js', 'a.js', 'b.js'],
      },
      {
        assets: ['styles.css'],
      },
      {
        assets: ['local.html'],
      },
    ]);

    let assetBar = findAsset(b, 'bar.js');
    if (!assetBar) return assert.fail();

    let assetC = findAsset(b, 'c.js');
    if (!assetC) return assert.fail();

    assert(
      b
        .getReferencedBundles(b.getBundlesWithAsset(assetBar)[0])
        .includes(b.getBundlesWithAsset(assetC)[0]),
    );

    await run(b);
  });

  it('should split manifest bundle', async function () {
    let b = await bundle(
      [
        path.join(__dirname, 'integration/split-manifest-bundle/a.html'),
        path.join(__dirname, 'integration/split-manifest-bundle/b.html'),
      ],
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
          shouldOptimize: false,
        },
      },
    );

    // There should be two manifest bundles added, one for a.js, one for b.js
    assertBundles(b, [
      {
        assets: ['a.html'],
      },
      {
        assets: ['b.html'],
      },
      {
        assets: [
          'a.js',
          'bundle-manifest.js',
          'cacheLoader.js',
          'js-loader.js',
        ],
      },
      {
        assets: ['bundle-manifest.js', 'bundle-url.js'], // manifest bundle
      },
      {
        assets: [
          'b.js',
          'cacheLoader.js',
          'js-loader.js',
          'esmodule-helpers.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['bundle-manifest.js', 'bundle-url.js'], // manifest bundle
      },
      {
        assets: ['c.js'],
      },
    ]);

    let aManifestBundle = b
      .getBundles()
      .find(
        (bundle) => !bundle.getMainEntry() && bundle.name.includes('runtime'),
      );
    if (!aManifestBundle) return assert.fail();

    let bBundles = b
      .getBundles()
      .filter((bundle) => /b\.HASH_REF/.test(bundle.name));

    let aBundleManifestAsset;
    aManifestBundle.traverseAssets((asset, _, {stop}) => {
      if (/runtime-[a-z0-9]{16}\.js/.test(asset.filePath)) {
        aBundleManifestAsset = asset;
        stop();
      }
    });
    if (!aBundleManifestAsset) return assert.fail();

    let aBundleManifestAssetCode = await aBundleManifestAsset.getCode();

    // Assert the a.js manifest bundle is aware of all the b.js bundles
    for (let bundle of bBundles) {
      assert(
        aBundleManifestAssetCode.includes(bundle.name),
        `Bundle should contain reference to: "${bundle.name}"`,
      );
    }

    await run(b);
  });

  it('should not split manifest bundle for stable entries', async function () {
    let b = await bundle(
      path.join(__dirname, 'integration/split-manifest-bundle/a.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
      },
    );

    assertBundles(b, [
      {
        assets: [
          'a.js',
          'b.js',
          'bundle-url.js',
          'cacheLoader.js',
          'js-loader.js',
          'esmodule-helpers.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['c.js'],
      },
    ]);

    await run(b);
  });

  it('should respect mode specific config', async function () {
    await fsFixture(overlayFS, __dirname)`
      mode-specific-bundler-config
        a.js:
          import foo from './foo';

          export default 5;
        b.js:
          export default 4;
        bar.js:
          import a from './a';
          import b from './b';

          export default 3;
        foo.js:
          import a from './a';
          import b from './b';

          export default 2;
        index.js:
          import('./foo');
          import('./bar');

          export default 1;

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundles": 0,
              "minBundleSize": 200,
              "production": {
                "maxParallelRequests": 100,
                "disableSharedBundles": true
              }
            }
          }

        yarn.lock: {}
    `;

    let b = await bundle(
      path.join(__dirname, 'mode-specific-bundler-config/index.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
        },
        inputFS: overlayFS,
      },
    );

    assertBundles(b, [
      {
        name: 'index.js',
        assets: [
          'index.js',
          'bundle-url.js',
          'cacheLoader.js',
          'esmodule-helpers.js',
          'js-loader.js',
          'bundle-manifest.js',
        ],
      },
      {
        assets: ['foo.js', 'a.js', 'b.js'],
      },
      {
        assets: ['a.js', 'b.js', 'foo.js', 'bar.js'],
      },
    ]);

    await run(b);
  });

  it('should support inline constants', async () => {
    await fsFixture(overlayFS, __dirname)`
      inline-constants-shared-bundles
        one.html:
          <script type="module" src="./one.js" />

        two.html:
          <script type="module" src="./two.js" />

        one.js:
          import {sharedFn} from './shared';
          import {constant} from './constants';
          sideEffectNoop('one' + sharedFn() + constant);

        two.js:
          import {sharedFn} from './shared';

          sideEffectNoop('two' + sharedFn);

        shared.js:
          import {constant} from './constants.js';

          export function sharedFn() {
            return constant;
          }

        constants.js:
          export const constant = 'constant';

        package.json:
          {
            "@atlaspack/transformer-js": {
              "unstable_inlineConstants": true
            },
            "@atlaspack/bundler-default": {
              "minBundleSize": 0,
              "minBundles": 3
            }
          }

        yarn.lock: {}
    `;

    let b = await bundle(
      [
        path.join(__dirname, 'inline-constants-shared-bundles', 'one.html'),
        path.join(__dirname, 'inline-constants-shared-bundles', 'two.html'),
      ],
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: true,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      },
    );

    assertBundles(b, [
      {
        assets: ['one.html'],
      },
      {
        assets: ['two.html'],
      },
      {
        assets: ['one.js', 'shared.js', 'constants.js'],
      },
      {
        assets: ['two.js', 'shared.js', 'constants.js'],
      },
    ]);

    await run(b);
  });

  it('should support inline constants with shared bundles', async () => {
    await fsFixture(overlayFS, __dirname)`
      inline-constants-shared-bundles
        one.html:
          <script type="module" src="./one.js" />

        two.html:
          <script type="module" src="./two.js" />

        one.js:
          import {sharedFn} from './shared';
          import {constant} from './constants';
          sideEffectNoop('one' + sharedFn() + constant);

        two.js:
          import {sharedFn} from './shared';

          sideEffectNoop('two' + sharedFn);

        shared.js:
          import {constant} from './constants.js';

          export function sharedFn() {
            return constant;
          }

        constants.js:
          export const constant = 'constant';

        package.json:
          {
            "@atlaspack/transformer-js": {
              "unstable_inlineConstants": true
            },
            "@atlaspack/bundler-default": {
              "minBundleSize": 0
            }
          }

        yarn.lock: {}
    `;

    let b = await bundle(
      [
        path.join(__dirname, 'inline-constants-shared-bundles', 'one.html'),
        path.join(__dirname, 'inline-constants-shared-bundles', 'two.html'),
      ],
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: true,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      },
    );

    assertBundles(b, [
      {
        assets: ['one.html'],
      },
      {
        assets: ['two.html'],
      },
      {
        assets: ['one.js', 'constants.js'],
      },
      {
        assets: ['two.js'],
      },
      {
        // shared bundle
        assets: ['shared.js', 'constants.js'],
      },
    ]);

    await run(b);
  });

  it('should support inline constants in non-splittable bundles', async () => {
    await fsFixture(overlayFS, __dirname)`
      inline-constants-non-splittable
        index.js:
          import {sharedFn} from './shared';
          sideEffectNoop(sharedFn());

        shared.js:
          import {constant} from './constants';

          export function sharedFn() {
            return constant;
          }

        constants.js:
          export const constant = 'constant';

        package.json:
          {
            "@atlaspack/transformer-js": {
              "unstable_inlineConstants": true
            }
          }

        yarn.lock: {}
    `;

    let b = await bundle(
      path.join(__dirname, 'inline-constants-non-splittable/index.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: true,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      },
    );

    assertBundles(b, [
      {
        assets: ['index.js', 'shared.js', 'constants.js'],
      },
    ]);

    await run(b);
  });

  it('should support inline constants in async bundles', async () => {
    await fsFixture(overlayFS, __dirname)`
      inline-constants-async
        index.js:
          import('./async').then(m => console.log(m.value));

        async.js:
          export const value = 'async value';

        package.json:
          {
            "@atlaspack/transformer-js": {
              "unstable_inlineConstants": true
            }
          }

        yarn.lock: {}
    `;

    let b = await bundle(
      path.join(__dirname, 'inline-constants-async/index.js'),
      {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: true,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      },
    );

    // This will fail when the async bundle does not export it's constant
    await run(b);

    // Asset should not be inlined
    const index = b.getBundles().find((b) => b.name.startsWith('index'));
    if (!index) return assert.fail();

    const contents = overlayFS.readFileSync(index.filePath, 'utf8');
    assert(
      !contents.includes('async value'),
      'async value should not be inlined',
    );
  });

  describe('manual shared bundles', () => {
    const dir = path.join(__dirname, 'manual-bundle');

    beforeEach(async () => {
      await overlayFS.mkdirp(dir);
    });

    afterEach(async () => {
      await overlayFS.rimraf(dir);
    });

    it('should support manual shared bundles via glob config option for different types', async function () {
      await fsFixture(overlayFS, dir)`
        yarn.lock: {}

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundleSize": 0,
              "manualSharedBundles": [{
                "name": "vendor",
                "assets": ["vendor*.*"]
              }]
            }
          }

        index.html:
          <script type="module" src="./index.js"></script>

        index.js:
          import './vendor.css';
          import './vendor.js';
          import('./async');

        async.js:
          import './vendor-async.css';
          import './vendor-async.js';

        vendor.js:
          export default 'vendor.js';

        vendor-async.js:
          export default 'vendor-async.js';

        vendor.css:
          body {
            background: blue;
          }

        vendor-async.css:
          body {
            color: blue;
          }
      `;

      let b = await bundle(path.join(dir, 'index.html'), {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          assets: [
            'bundle-manifest.js',
            'bundle-url.js',
            'cacheLoader.js',
            'css-loader.js',
            'esmodule-helpers.js',
            'index.js',
            'js-loader.js',
          ],
        },
        {
          assets: ['async.js'],
        },
        {
          // Vendor MSB for CSS
          assets: ['vendor.css', 'vendor-async.css'],
        },
        {
          // Vendor MSB for JS
          assets: ['vendor.js', 'vendor-async.js'],
        },
      ]);

      await run(b);
    });

    // TODO: V3 JavaScript plugins need the overlayFS and package manager require, otherwise use
    // the real file system
    it.v2('should respect Asset.isBundleSplittable', async function () {
      await fsFixture(overlayFS, dir)`
        yarn.lock: {}

        package.json:
          {
            "@atlaspack/bundler-default": {
              "manualSharedBundles": [{
                "name": "manual-inline",
                "assets": ["shared.js"]
              }]
            }
          }

        .parcelrc:
          {
            "extends": "@atlaspack/config-default",
            "transformers": {
              "*.js": ["./transformer.cjs", "..."],
            }
          }

        transformer.cjs:
          const { Transformer } = require('@atlaspack/plugin');

          module.exports = new Transformer({
            transform({asset}) {
              if (asset.filePath.endsWith('.html')) {
                asset.isBundleSplittable = false;
              }

              return [asset];
            }
          });

        index.html:
          <script type="module">
            import shared from './shared.js';
            sideEffectNoop(shared);
          </script>
          <script type="module" src="./index.js"></script>

        index.js:
          import shared from './shared.js';
          sideEffectNoop(shared);

        shared.js:
          export default 'shared';
      `;

      let b = await bundle(path.join(dir, 'index.html'), {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          // Inline script bundle
          assets: ['index.html', 'esmodule-helpers.js', 'shared.js'],
        },
        {
          assets: ['esmodule-helpers.js', 'index.js'],
        },
        {
          // MSB for JS
          assets: ['shared.js'],
        },
      ]);

      await run(b);
    });

    it('should support manual shared bundles via glob config option for configured types', async function () {
      await fsFixture(overlayFS, dir)`
        yarn.lock: {}

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundleSize": 0,
              "manualSharedBundles": [{
                "name": "vendor",
                "assets": ["vendor*.*"],
                "types": ["js"]
              }]
            }
          }

        index.html:
          <script type="module" src="./index.js"></script>

        index.js:
          import './vendor.css';
          import './vendor.js';
          import('./async');

        async.js:
          import './vendor-async.css';
          import './vendor-async.js';

        vendor.js:
          export default 'vendor.js';

        vendor-async.js:
          export default 'vendor-async.js';

        vendor.css:
          body {
            background: blue;
          }

        vendor-async.css:
          body {
            color: blue;
          }
      `;

      let b = await bundle(path.join(dir, 'index.html'), {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
          sourceMaps: false,
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          assets: [
            'bundle-manifest.js',
            'bundle-url.js',
            'cacheLoader.js',
            'css-loader.js',
            'esmodule-helpers.js',
            'index.js',
            'js-loader.js',
          ],
        },
        {
          assets: ['async.js'],
        },
        {
          assets: ['vendor.css'],
        },
        {
          assets: ['vendor-async.css'],
        },
        {
          // Vendor MSB for JS
          assets: ['vendor.js', 'vendor-async.js'],
        },
      ]);

      await run(b);
    });

    it('should support manual shared bundles via parent config option', async function () {
      await fsFixture(overlayFS, dir)`
        yarn.lock: {}

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundleSize": 0,
              "manualSharedBundles": [{
                "name": "vendor",
                "root": "math/math.js",
                "assets": ["math/!(divide).js"]
              }]
            }
          }

        index.html:
          <script type="module" src="./index.js"></script>

        index.js:
          import {add, subtract, divide} from './math/math';
          sideEffectNoop(divide(subtract(add(1, 2), 3), 4));

        math
          math.js:
            export * from './add';
            export * from './subtract';
            export * from './divide';

          add.js:
            export const add = (a, b) => a + b;

          subtract.js:
            export const subtract = (a, b) => a - b;

          divide.js:
            export const divide = (a, b) => a / b;
      `;

      let b = await bundle(path.join(dir, 'index.html'), {
        defaultTargetOptions: {
          shouldScopeHoist: false,
          sourceMaps: false,
        },
        inputFS: overlayFS,
      });

      //assert that a,b,c are in one bundle, causeing foo and bar to overfetch, due to MSB config
      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          assets: ['esmodule-helpers.js', 'index.js', 'divide.js'],
        },
        {
          // Manual shared bundle
          assets: ['math.js', 'add.js', 'subtract.js'],
        },
      ]);

      let targetDistDir = normalizePath(path.join(__dirname, '../dist'));
      let hashedIdWithMSB = hashString('bundle:' + 'vendor,js' + targetDistDir);

      assert(
        b.getBundles().find((b) => b.id == hashedIdWithMSB),
        'MSB id does not match expected',
      );

      await run(b);
    });

    it('should support manual shared bundles with constants module', async function () {
      await fsFixture(overlayFS, dir)`
        yarn.lock: {}

        package.json:
          {
            "@atlaspack/transformer-js" : {
              "unstable_inlineConstants": true
            },
            "@atlaspack/bundler-default": {
              "minBundleSize": 0,
              "manualSharedBundles": [{
                "name": "vendor",
                "assets": ["vendor*.*"],
                "types": ["js"]
              }]
            },
            "sideEffects": ["index.js"]
          }

        vendor-constants.js:
          export const a = 'hello';

        index.html:
          <script type="module" src="./index.js"></script>

        index.js:
          import {a} from './vendor-constants.js';
          import('./async').then((res) => sideEffectNoop(res));
          sideEffectNoop(a);

        async.js:
          import v from './vendor-async.js';
          export default 'async' + v;

        vendor-async.js:
          import {a} from './vendor-constants.js';
          export default 'vendor-async.js' + a;
      `;

      let b = await bundle(path.join(dir, 'index.html'), {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: true,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          assets: [
            'bundle-manifest.js',
            'esm-js-loader.js',
            'index.js',
            'vendor-constants.js',
          ],
        },
        {
          assets: ['async.js'],
        },
        {
          // Vendor MSB for JS
          assets: ['vendor-async.js', 'vendor-constants.js'],
        },
      ]);

      await run(b);
    });

    it('should support manual shared bundles with internalized assets', async function () {
      await fsFixture(overlayFS, dir)`
        yarn.lock: {}

        package.json:
          {
            "@atlaspack/transformer-js" : {
              "unstable_inlineConstants": true
            },
            "@atlaspack/bundler-default": {
              "minBundleSize": 0,
              "manualSharedBundles": [{
                "name": "vendor",
                "root": "manual.js",
                "assets": ["**/*"],
                "types": ["js"]
              }]
            }
          }

        index.html:
          <script type="module" src="./index.js"></script>

        index.js:
          import a from './manual.js';

        manual.js:
          import v from './vendor-async.js';
          import n from './vendor';
          export default 'async' + v;

        vendor.js:
          export const n = () => import('./vendor-async');

        vendor-async.js:
          export default 'vendor-async.js';
      `;

      let b = await bundle(path.join(dir, 'index.html'), {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: false,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          assets: ['esmodule-helpers.js', 'index.js'],
        },
        {
          // Vendor MSB for JS
          assets: ['manual.js', 'vendor.js', 'vendor-async.js'],
        },
      ]);

      let targetDistDir = normalizePath(path.join(__dirname, '../dist'));
      let hashedIdWithMSB = hashString('bundle:' + 'vendorjs' + targetDistDir);
      assert(
        b.getBundles().find((b) => b.id == hashedIdWithMSB),
        'MSB id does not match expected',
      );

      await run(b);
    });

    // TODO: These are legitimate failures with manual shared bundles, should be fixed in some way
    describe.skip('splits out small shared dependencies', () => {
      it('for a single entry not specified in a manual bundle', async function () {
        await fsFixture(overlayFS, dir)`
          index.html:
            <script type="module" src="index.js"></script>

          index.js:
            import('./foo');
            import('./bar');

          foo.js:
            import { getRect } from './shared';

            export const rect = getRect();

          bar.js:
            import { getBox } from './shared';

            export const box = getBox();

          shared.js:
            export const getBox = () => 'box';
            export const getRect = () => 'rect';

          package.json:
            {
              "@atlaspack/bundler-default": {
                "manualSharedBundles": [
                  {
                    "name": "vendor",
                    "assets": ["**/foo.js"]
                  }
                ],
                "minBundleSize": 999999
              }
            }

          yarn.lock: {}
        `;

        let b = await bundle(path.join(dir, 'index.html'), {
          mode: 'production',
          defaultTargetOptions: {
            shouldOptimize: false,
            shouldScopeHoist: false,
            sourceMaps: false,
          },
          inputFS: overlayFS,
        });

        assertBundles(b, [
          {
            assets: ['index.html'],
          },
          {
            assets: [
              'bundle-manifest.js',
              'bundle-url.js',
              'cacheLoader.js',
              'index.js',
              'js-loader.js',
            ],
          },
          {
            assets: ['foo.js', 'esmodule-helpers.js', 'shared.js'],
          },
          {
            assets: ['bar.js', 'esmodule-helpers.js', 'shared.js'],
          },
        ]);

        await run(b);
      });

      it('for a single entry not specified in multiple manual bundles', async function () {
        await fsFixture(overlayFS, dir)`
          index.html:
            <script type="module" src="index.js"></script>

          index.js:
            import('./foo');
            import('./bar');

          foo.js:
            import { getRect } from './shared';

            export const rect = getRect();

          bar.js:
            import { getBox } from './shared';

            export const box = getBox();

          shared.js:
            export const getBox = () => 'box';
            export const getRect = () => 'rect';

          package.json:
            {
              "@atlaspack/bundler-default": {
                "manualSharedBundles": [
                  {
                    "name": "atl",
                    "assets": ["**/foo.js"]
                  },
                  {
                    "name": "vendor",
                    "assets": ["**/bar.js"]
                  }
                ],
                "minBundleSize": 999999
              }
            }

          yarn.lock: {}
        `;

        let b = await bundle(path.join(dir, 'index.html'), {
          mode: 'production',
          defaultTargetOptions: {
            shouldOptimize: false,
            shouldScopeHoist: false,
            sourceMaps: false,
          },
          inputFS: overlayFS,
        });

        assertBundles(b, [
          {
            assets: ['index.html'],
          },
          {
            assets: [
              'bundle-manifest.js',
              'bundle-url.js',
              'cacheLoader.js',
              'index.js',
              'js-loader.js',
            ],
          },
          {
            assets: ['foo.js', 'esmodule-helpers.js', 'shared.js'],
          },
          {
            assets: ['bar.js', 'esmodule-helpers.js', 'shared.js'],
          },
        ]);

        await run(b);
      });

      it('for multiple pages not specified in a manual bundle', async function () {
        await fsFixture(overlayFS, dir)`
          index.html:
            <script type="module" src="index.js"></script>

          index.js:
            import('./page-1');
            import('./page-2');

          page-1.js:
            import('./foo');
            import('./bar');

          page-2.js:
            import('./foo');
            import('./bar');

          foo.js:
            import { getRect } from './shared';

            export const rect = getRect();

          bar.js:
            import { getBox } from './shared';

            export const box = getBox();

          shared.js:
            export const getBox = () => 'box';
            export const getRect = () => 'rect';

          package.json:
            {
              "@atlaspack/bundler-default": {
                "manualSharedBundles": [
                  {
                    "name": "vendor",
                    "assets": ["**/foo.js"]
                  }
                ],
                "minBundleSize": 999999
              }
            }

          yarn.lock: {}
        `;

        let b = await bundle(path.join(dir, 'index.html'), {
          mode: 'production',
          defaultTargetOptions: {
            shouldOptimize: false,
            shouldScopeHoist: false,
            sourceMaps: false,
          },
          inputFS: overlayFS,
        });

        assertBundles(b, [
          {
            assets: ['index.html'],
          },
          {
            assets: [
              'bundle-manifest.js',
              'bundle-url.js',
              'cacheLoader.js',
              'index.js',
              'js-loader.js',
            ],
          },
          {
            assets: ['page-1.js'],
          },
          {
            assets: ['page-2.js'],
          },
          {
            assets: ['foo.js', 'esmodule-helpers.js', 'shared.js'],
          },
          {
            assets: ['bar.js', 'esmodule-helpers.js', 'shared.js'],
          },
        ]);

        await run(b);
      });
    });

    it('should support consistently splitting manual shared bundles', async function () {
      await fsFixture(overlayFS, dir)`
        yarn.lock: {}

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundleSize": 0,
              "manualSharedBundles": [{
                "name": "vendor",
                "root": "vendor.js",
                "assets": ["**/*"],
                "split": 3
              }]
            }
          }

        index.html:
          <script type="module" src="./index.js"></script>

        index.js:
          import * as vendor from './vendor';
          sideEffectNoop(vendor);

        vendor.js:
          export * from './a';
          export * from './b';
          export * from './c';
          export * from './d';
          export * from './e';
          export * from './f';
          export * from './g';
          export * from './h';
          export * from './i';
          export * from './j';

        a.js:
          export const a = 'a';
        b.js:
          export const b = 'b';
        c.js:
          export const c = 'c';
        d.js:
          export const d = 'd';
        e.js:
          export const e = 'e';
        f.js:
          export const f = 'f';
        g.js:
          export const g = 'g';
        h.js:
          export const h = 'h';
        i.js:
          export const i = 'i';
        j.js:
          export const j = 'j';
      `;

      let b = await bundle(path.join(dir, 'index.html'), {
        defaultTargetOptions: {
          shouldScopeHoist: false,
          shouldOptimize: false,
          sourceMaps: false,
          // TODO: The default engines should split into 3 bundles, this might be a bug?
          engines: {
            browsers: ['last 1 Chrome version'],
          },
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          assets: ['esmodule-helpers.js', 'index.js'],
        },
        {
          assets: ['b.js', 'f.js', 'g.js', 'h.js', 'i.js', 'j.js'],
        },
        {
          assets: ['a.js', 'c.js'],
        },
        {
          assets: ['d.js', 'e.js', 'vendor.js'],
        },
      ]);

      await run(b);
    });

    it('should support globs matching outside of the project root', async function () {
      const rootDir = path.join(dir, 'root');
      overlayFS.mkdirp(rootDir);
      await fsFixture(overlayFS, rootDir)`
        yarn.lock: {}

        package.json:
          {
            "@atlaspack/bundler-default": {
              "minBundleSize": 0,
              "manualSharedBundles": [{
                "name": "vendor",
                "root": "vendor.js",
                "assets": [
                  "in-project.js",
                  "../outside-project.js"
                ]
              }]
            }
          }

        index.html:
          <script type="module" src="./index.js"></script>

        in-project.js:
          export default 'in-project';

        vendor.js:
          export * from './in-project';
          export * from '../outside-project';

        index.js:
          import * as vendor from './vendor';

          console.log(vendor.inProj);
          console.log(vendor.outProj);
      `;

      await fsFixture(overlayFS, dir)`
        outside-project.js:
          export default 'outside-project';
      `;

      let b = await bundle(path.join(rootDir, 'index.html'), {
        defaultTargetOptions: {
          shouldScopeHoist: false,
          shouldOptimize: false,
          sourceMaps: false,
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {assets: ['index.html']},
        {assets: ['in-project.js', 'outside-project.js']},
        {assets: ['esmodule-helpers.js', 'index.js', 'vendor.js']},
      ]);

      await run(b);
    });

    it('should support constant inlining in manual shared bundles', async function () {
      await fsFixture(overlayFS, dir)`
      yarn.lock: {}

      package.json:
        {
          "@atlaspack/transformer-js": {
            "unstable_inlineConstants": true
          },
          "@atlaspack/bundler-default": {
            "minBundleSize": 0,
            "manualSharedBundles": [{
              "name": "shared",
              "assets": ["shared.js"]
            }]
          }
        }

      index.html:
        <script type="module" src="./index.js"></script>

      index.js:
        import {sharedFn} from './shared';
        import {constant} from './constants';
        sideEffectNoop(sharedFn() + constant);

      shared.js:
        import {constant} from './constants.js';
        export function sharedFn() {
          return constant;
        }

      constants.js:
        export const constant = 'constant';
    `;

      let b = await bundle(path.join(dir, 'index.html'), {
        mode: 'production',
        defaultTargetOptions: {
          shouldScopeHoist: true,
          sourceMaps: false,
          shouldOptimize: false,
        },
        inputFS: overlayFS,
      });

      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          assets: ['index.js', 'constants.js'],
        },
        {
          // Shared bundle
          assets: ['shared.js', 'constants.js'],
        },
      ]);

      await run(b);
    });
  });

  it.v2(
    'should reuse type change bundles from parent bundle groups',
    async function () {
      await fsFixture(overlayFS, __dirname)`
      reuse-type-change-bundles
        index.html:
          <link rel="stylesheet" type="text/css" href="./style.css">
          <script src="./index.js" type="module"></script>

        style.css:
          @import "common.css";
          body { color: red }

        common.css:
          .common { color: green }

        index.js:
          import('./async');

        async.js:
          import './common.css';
    `;

      let b = await bundle(
        path.join(__dirname, 'reuse-type-change-bundles', 'index.html'),
        {
          mode: 'production',
          inputFS: overlayFS,
        },
      );

      assertBundles(b, [
        {
          assets: ['index.html'],
        },
        {
          assets: ['style.css', 'common.css'],
        },
        {
          assets: ['index.js', 'bundle-manifest.js', 'esm-js-loader.js'],
        },
        {
          assets: ['async.js'],
        },
      ]);

      await run(b);
    },
  );

  it('should produce deterministic builds with multiple entries', async () => {
    await fsFixture(overlayFS, __dirname)`
        deterministic-builds
          shared-one.js:
            export const one = 'one';
          shared-two.js:
            export const two = 'two';
          one.js:
            import {one} from './shared-one';
            import {two} from './shared-two';
            sideEffectNoop(one + two);
          entry-one.html:
            <script type="module" src="./one.js" />
          two.js:
            import {two} from './shared-two';
            import {one} from './shared-one';
            sideEffectNoop(two + one);
          entry-two.html:
            <script type="module" src="./two.js" />
          package.json:
            {
              "@atlaspack/bundler-default": {
                "minBundleSize": 0,
                "manualSharedBundles": [{
                  "name": "shared",
                  "assets": ["shared*.js"]
                }]
              }
            }
          yarn.lock:
      `;

    let build = () =>
      bundle(
        [
          path.join(__dirname, 'deterministic-builds/entry-one.html'),
          path.join(__dirname, 'deterministic-builds/entry-two.html'),
        ],
        {
          inputFS: overlayFS,
        },
      ).then((b) =>
        b
          .getBundles()
          .map((b) => b.filePath)
          .sort(),
      );

    let bundles = await build();

    for (let i = 0; i < 10; i++) {
      let compareBundles = await build();
      assert.deepEqual(bundles, compareBundles);
    }
  });

  it('should support circular dependencies that are also an async entry point', async () => {
    await fsFixture(overlayFS, __dirname)`
        async-circular-builds
          entry.html:
            <script type="module" src="./entry.js" />
          entry.js:
            (async () => {
              const {one} = await import('./async-one.js');
              const {two} = await import('./async-two.js');
              sideEffectNoop(one() + two());
            })();
          async-one.js:
            import {two} from './async-two';
            export const one = () => two();
            export const other = () => 'other';
          async-two.js:
            import {shared} from './shared';
            export const two = () => shared('two');
          shared.js:
            import {other} from './async-one';
            export const shared = (inputString) => {
              return other() + inputString;
            }
      `;

    const b = await bundle(
      [path.join(__dirname, 'async-circular-builds/entry.html')],
      {
        inputFS: overlayFS,
      },
    );

    await run(b);
  });

  for (let idealGraphSetWorkCuts of [false, true]) {
    for (let shouldScopeHoist of [false, true]) {
      it(`should preserve availability across lazy cycles (scope hoisting: ${shouldScopeHoist}, idealGraphSetWorkCuts: ${idealGraphSetWorkCuts})`, async () => {
        await fsFixture(overlayFS, __dirname)`
          lazy-cycle-availability
            entry.html:
              <script type="module" src="./entry.js"></script>
            entry.js:
              window.openA = () => import('./a.js');
              window.openB = () => import('./b.js');
            a.js:
              import {value} from './shared.js';
              export const a = value;
              export const openC = () => import('./c.js');
            b.js:
              export const openC = () => import('./c.js');
            c.js:
              export const openB = () => import('./b.js');
              export const openD = () => import('./d.js');
            d.js:
              import {value} from './shared.js';
              export const d = value;
            shared.js:
              export const value = sideEffectNoop('shared');
            package.json:
              {"@atlaspack/bundler-default": {"minBundleSize": 0, "minBundles": 1}}
            yarn.lock:
        `;

        const graph = await bundle(
          path.join(__dirname, 'lazy-cycle-availability/entry.html'),
          {
            inputFS: overlayFS,
            mode: 'production',
            defaultTargetOptions: {shouldScopeHoist},
            featureFlags: {idealGraphSetWorkCuts},
          },
        );

        // Load through the cycle without first loading the other parent of C.
        // Loading A first would supply shared.js and mask missing availability.
        const context = await run(graph, {}, {require: false});
        const b = await context.openB();
        const c = await b.openC();
        assert.strictEqual((await c.openD()).d, 'shared');
        assert.strictEqual((await context.openA()).a, 'shared');
      });
    }
  }

  describe('shared bundle merging', () => {
    it('should support bundling merging with overlap threshold', async () => {
      await fsFixture(overlayFS, __dirname)`
        bundle-merge
          shared-one.js:
            export const one = 'one';
          shared-two.js:
            export const two = 'two';
          shared-three.js:
            export const three = 'three';
          one.js:
            import {one} from './shared-one';
            import {two} from './shared-two';
          two.js:
            import {two} from './shared-two';
            import {three} from './shared-three';
          three.js:
            import {three} from './shared-three';
            import {one} from './shared-one';
          entry.js:
            const one = import('./one');
            const two = import('./two');
            const three = import('./three');
            sideEffectNoop(Promise.all([one, two, three]));

          entry.html:
            <script type="module" src="./entry.js"></script>
          package.json:
            {
              "@atlaspack/bundler-default": {
                "minBundleSize": 0,
                "sharedBundleMerge": [{"overlapThreshold": 0.5}]
              }
            }
          yarn.lock:
      `;

      const b = await bundle(
        [path.join(__dirname, 'bundle-merge/entry.html')],
        {
          inputFS: overlayFS,
        },
      );

      assertBundles(b, [
        {
          assets: ['entry.html'],
        },
        {
          assets: [
            'entry.js',
            'bundle-url.js',
            'cacheLoader.js',
            'js-loader.js',
          ],
        },
        {
          // Merged shared bundle
          assets: [
            'shared-one.js',
            'shared-two.js',
            'shared-three.js',
            'esmodule-helpers.js',
          ],
        },
        {
          assets: ['one.js'],
        },
        {
          assets: ['two.js'],
        },
        {
          assets: ['three.js'],
        },
      ]);

      await run(b);
    });

    it('should support bundle merging with sourceBundles', async () => {
      await fsFixture(overlayFS, __dirname)`
        bundle-merge-source-bundles
          shared-one.js:
            export const one = 'one';
          shared-two.js:
            export const two = 'two';
          shared-three.js:
            export const three = 'three';
          shared-four.js:
            export const four = 'four';
          one.js:
            import {one} from './shared-one';
            import {two} from './shared-two';
            import {four} from './shared-four';
          two.js:
            import {two} from './shared-two';
            import {three} from './shared-three';
            import {four} from './shared-four';
          three.js:
            import {three} from './shared-three';
            import {one} from './shared-one';
          entry.js:
            const one = import('./one');
            const two = import('./two');
            const three = import('./three');
            sideEffectNoop(Promise.all([one, two, three]));

          entry.html:
            <script type="module" src="./entry.js"></script>
          package.json:
            {
              "@atlaspack/bundler-default": {
                "minBundleSize": 0,
                "sharedBundleMerge": [{
                  "sourceBundles": ["one.js", "two.js"]
                }]
              }
            }
          yarn.lock:
      `;

      const b = await bundle(
        [path.join(__dirname, 'bundle-merge-source-bundles/entry.html')],
        {
          inputFS: overlayFS,
        },
      );

      assertBundles(b, [
        {
          assets: ['entry.html'],
        },
        {
          assets: [
            'entry.js',
            'bundle-url.js',
            'cacheLoader.js',
            'js-loader.js',
          ],
        },
        {
          // Merged shared bundle with assets needed by both one.js and two.js
          assets: ['shared-two.js', 'shared-four.js', 'esmodule-helpers.js'],
        },
        {
          assets: ['shared-one.js'],
        },
        {
          assets: ['shared-three.js'],
        },
        {
          assets: ['one.js'],
        },
        {
          assets: ['two.js'],
        },
        {
          assets: ['three.js'],
        },
      ]);

      await run(b);
    });

    it('should support bundle merging with maxBundleSize', async () => {
      let lotsOfCode = 'This string needs to to make the bundle large'.repeat(
        200,
      );

      await fsFixture(overlayFS, __dirname)`
        bundle-merge-max-size
          shared-one.js:
            export const one = 'one';
          shared-two.js:
            export const two = 'two';
          shared-three.js:
            export const three = '${lotsOfCode}';
          shared-four.js:
            export const four = 'four';
          one.js:
            import {one} from './shared-one';
            import {two} from './shared-two';
          two.js:
            import {two} from './shared-two';
            import {three} from './shared-three';
          three.js:
            import {three} from './shared-three';
            import {four} from './shared-four';
          four.js:
            import {four} from './shared-four';
            import {one} from './shared-one';
          entry.js:
            const one = import('./one');
            const two = import('./two');
            const three = import('./three');
            const four  = import('./four');
            sideEffectNoop(Promise.all([one, two, three, four]));

          entry.html:
            <script type="module" src="./entry.js"></script>
          package.json:
            {
              "@atlaspack/bundler-default": {
                "minBundleSize": 0,
                "sharedBundleMerge": [{
                  "maxBundleSize": 1000
                }]
              }
            }
          yarn.lock:
      `;

      const b = await bundle(
        [path.join(__dirname, 'bundle-merge-max-size/entry.html')],
        {
          inputFS: overlayFS,
        },
      );

      assertBundles(b, [
        {
          assets: ['entry.html'],
        },
        {
          assets: [
            'entry.js',
            'bundle-url.js',
            'cacheLoader.js',
            'js-loader.js',
          ],
        },
        {
          // Merge all shared bundles that are smaller than the threshold
          assets: [
            'shared-one.js',
            'shared-two.js',
            'shared-four.js',
            'esmodule-helpers.js',
          ],
        },
        {
          assets: ['shared-three.js'],
        },
        {
          assets: ['one.js'],
        },
        {
          assets: ['two.js'],
        },
        {
          assets: ['three.js'],
        },
        {
          assets: ['four.js'],
        },
      ]);

      await run(b);
    });

    it('should support bundle merging with minBundlesInGroup', async () => {
      await fsFixture(overlayFS, __dirname)`
        bundle-merge-min-bundles-in-group
          shared-one.js:
            export const one = 'one';
          shared-two.js:
            export const two = 'two';
          shared-three.js:
            export const three = 'three';
          shared-four.js:
            export const four = 'four';
          one.js:
            import {one} from './shared-one';
            import {two} from './shared-two';
          two.js:
            import {two} from './shared-two';
            import {three} from './shared-three';
          three.js:
            import {three} from './shared-three';
            import {four} from './shared-four';
          four.js:
            import {four} from './shared-four';
            import {one} from './shared-one';
            import {two} from './shared-two';
          entry.js:
            const one = import('./one');
            const two = import('./two');
            const three = import('./three');
            const four  = import('./four');
            sideEffectNoop(Promise.all([one, two, three, four]));

          entry.html:
            <script type="module" src="./entry.js"></script>
          package.json:
            {
              "@atlaspack/bundler-default": {
                "minBundleSize": 0,
                "sharedBundleMerge": [{
                  "minBundlesInGroup": 5
                }]
              }
            }
          yarn.lock:
      `;

      const b = await bundle(
        [path.join(__dirname, 'bundle-merge-min-bundles-in-group/entry.html')],
        {
          inputFS: overlayFS,
        },
      );

      assertBundles(b, [
        {
          assets: ['entry.html'],
        },
        {
          assets: [
            'entry.js',
            'bundle-url.js',
            'cacheLoader.js',
            'js-loader.js',
          ],
        },
        {
          // Merge all shared bundles that belong the the largest group
          assets: [
            'shared-one.js',
            'shared-two.js',
            'shared-four.js',
            'esmodule-helpers.js',
          ],
        },
        {
          assets: ['shared-three.js'],
        },
        {
          assets: ['one.js'],
        },
        {
          assets: ['two.js'],
        },
        {
          assets: ['three.js'],
        },
        {
          assets: ['four.js'],
        },
      ]);

      await run(b);
    });
  });

  it.v2(
    'should merge dynamic imports with the same webpackChunkName',
    async () => {
      await fsFixture(overlayFS, __dirname)`
      merge-webpack-chunk-name
        index.html:
          <script type="module" src="./index.js"></script>
        index.js:
          sideEffectNoop(Promise.all([
            import(/* webpackChunkName: "shared" */ './async-1.js'),
            import(/* webpackChunkName: "shared" */ './async-2.js'),
            import(/* webpackChunkName: "shared-two" */ './async-3.js')
          ]));

        async-1.js:
          export const async1 = 'async1';

        async-2.js:
          export const async2 = 'async2';

        async-3.js:
          export const async3 = 'async3';
    `;

      const b = await bundle(
        [path.join(__dirname, 'merge-webpack-chunk-name/index.html')],
        {
          inputFS: overlayFS,
          featureFlags: {
            supportWebpackChunkName: true,
          },
        },
      );

      assertBundles(b, [
        {assets: ['index.html']},
        {
          assets: [
            'index.js',
            'bundle-url.js',
            'cacheLoader.js',
            'js-loader.js',
          ],
        },
        {
          assets: ['async-1.js', 'async-2.js', 'esmodule-helpers.js'],
        },
        {
          assets: ['async-3.js', 'esmodule-helpers.js'],
        },
      ]);

      await run(b);
    },
  );

  it('should merge small async bundles together when configured', async () => {
    await fsFixture(overlayFS, __dirname)`
      merge-async-bundles
        index.html:
          <script type="module" src="./index.js"></script>

        index.js:
          sideEffectNoop(Promise.all([
            import('./async-1.js'),
            import('./async-2.js'),
            import('./async-3.js')
          ]));

        async-1.js:
          export const async1 = 'async1';

        async-2.js:
          export const async2 = 'async2';

        async-3.js:
          export const async3 = 'async3';

        package.json:
          {
            "@atlaspack/bundler-default": {
              "asyncBundleMerge": {
                "bundleSize": 1000,
                "maxOverfetchSize": 2000
              }
            }
          }
        yarn.lock:
    `;

    const b = await bundle(
      [path.join(__dirname, 'merge-async-bundles/index.html')],
      {
        inputFS: overlayFS,
      },
    );

    assertBundles(b, [
      {assets: ['index.html']},
      {
        assets: [
          'index.js',
          'async-1.js',
          'async-2.js',
          'async-3.js',
          'esmodule-helpers.js',
        ],
      },
    ]);

    await run(b);
  });

  it('should ignore configured bundles from async merge', async () => {
    await fsFixture(overlayFS, __dirname)`
      merge-async-bundles-ignore
        index.html:
          <script type="module" src="./index.js"></script>

        index.js:
          sideEffectNoop(Promise.all([
            import('./async-1.js'),
            import('./async-2.js'),
            import('./async-3.js')
          ]));

        async-1.js:
          export const async1 = 'async1';

        async-2.js:
          export const async2 = 'async2';

        async-3.js:
          export const async3 = 'async3';

        package.json:
          {
            "@atlaspack/bundler-default": {
              "asyncBundleMerge": {
                "bundleSize": 1000,
                "maxOverfetchSize": 2000,
                "ignore": ["index.js"]
              }
            }
          }
        yarn.lock:
    `;

    const b = await bundle(
      [path.join(__dirname, 'merge-async-bundles-ignore/index.html')],
      {
        inputFS: overlayFS,
      },
    );

    assertBundles(b, [
      {assets: ['index.html']},
      {
        assets: ['index.js', 'bundle-url.js', 'cacheLoader.js', 'js-loader.js'],
      },
      {
        assets: [
          'async-1.js',
          'async-2.js',
          'async-3.js',
          'esmodule-helpers.js',
        ],
      },
    ]);

    await run(b);
  });

  for (let idealGraphSetWorkCuts of [false, true]) {
    describe(`ideal graph (idealGraphSetWorkCuts=${String(idealGraphSetWorkCuts)})`, () => {
      it('should place an inline constant with each of its parents when many bundle roots reach it', async () => {
        await fsFixture(overlayFS, __dirname)`
        ideal-graph-constant-parents
          one.html:
            <script type="module" src="./one.js" />
          two.html:
            <script type="module" src="./two.js" />
          three.html:
            <script type="module" src="./three.js" />
          one.js:
            import {a} from './a';
            sideEffectNoop('one' + a());
          two.js:
            import {b} from './b';
            sideEffectNoop('two' + b());
          three.js:
            import {a} from './a';
            import {b} from './b';
            sideEffectNoop('three' + a() + b());
            export const openLazy = () => import('./lazy');
          a.js:
            import {constant} from './constants';
            export const a = () => 'a' + constant;
          b.js:
            import {constant} from './constants';
            export const b = () => 'b' + constant;
          lazy.js:
            import {constant} from './constants';
            export const lazy = 'lazy' + constant;
          constants.js:
            export const constant = 'constant';
          package.json:
            {
              "@atlaspack/transformer-js": {
                "unstable_inlineConstants": true
              },
              "@atlaspack/bundler-default": {
                "minBundleSize": 0
              }
            }
          yarn.lock: {}
      `;

        let b = await bundle(
          ['one.html', 'two.html', 'three.html'].map((f) =>
            path.join(__dirname, 'ideal-graph-constant-parents', f),
          ),
          {
            mode: 'production',
            defaultTargetOptions: {
              shouldScopeHoist: true,
              sourceMaps: false,
              shouldOptimize: false,
            },
            inputFS: overlayFS,
            featureFlags: {idealGraphSetWorkCuts},
          },
        );

        assertBundles(b, [
          {assets: ['one.html']},
          {assets: ['two.html']},
          {assets: ['three.html']},
          {assets: ['one.js']},
          {assets: ['two.js']},
          {assets: ['three.js', 'bundle-manifest.js', 'esm-js-loader.js']},
          {assets: ['a.js', 'constants.js']},
          {assets: ['b.js', 'constants.js']},
          {assets: ['lazy.js', 'constants.js']},
        ]);

        await run(b);
      });

      it('should reuse a bundle that is a subgraph of the other bundle roots reaching an asset', async () => {
        await fsFixture(overlayFS, __dirname)`
        ideal-graph-reuse
          index.html:
            <script type="module" src="./index.js" />
          index.js:
            export const openA = () => import('./a');
            export const openB = () => import('./b');
            export const openC = () => import('./c');
          a.js:
            import {b} from './b';
            export const a = () => 'a' + b();
          b.js:
            import {shared} from './shared';
            export const b = () => 'b' + shared;
          c.js:
            import {b} from './b';
            import {shared} from './shared';
            export const c = () => 'c' + b() + shared;
          shared.js:
            export const shared = sideEffectNoop('shared');
          package.json:
            {
              "@atlaspack/bundler-default": {
                "minBundleSize": 0
              }
            }
          yarn.lock: {}
      `;

        let b = await bundle(
          path.join(__dirname, 'ideal-graph-reuse/index.html'),
          {
            mode: 'production',
            defaultTargetOptions: {
              shouldScopeHoist: true,
              shouldOptimize: false,
            },
            inputFS: overlayFS,
            featureFlags: {idealGraphSetWorkCuts},
          },
        );

        assertBundles(b, [
          {assets: ['index.html']},
          {assets: ['index.js', 'bundle-manifest.js', 'esm-js-loader.js']},
          {assets: ['a.js']},
          {assets: ['b.js', 'shared.js']},
          {assets: ['c.js']},
        ]);
      });

      it('should make earlier parallel siblings available to async bundles of later ones', async () => {
        await fsFixture(overlayFS, __dirname)`
        ideal-graph-parallel-availability
          index.html:
            <script type="module" src="./first.js"></script>
            <script type="module" src="./second.js"></script>
          first.js:
            import {shared} from './shared';
            sideEffectNoop('first' + shared);
          second.js:
            export const openLazy = () => import('./lazy');
          lazy.js:
            import {shared} from './shared';
            import {other} from './other';
            export const lazy = shared + other;
          other.js:
            export const other = sideEffectNoop('other');
          shared.js:
            export const shared = sideEffectNoop('shared');
          package.json:
            {
              "@atlaspack/bundler-default": {
                "minBundleSize": 0
              }
            }
          yarn.lock: {}
      `;

        let b = await bundle(
          path.join(__dirname, 'ideal-graph-parallel-availability/index.html'),
          {
            mode: 'production',
            defaultTargetOptions: {
              shouldScopeHoist: true,
              shouldOptimize: false,
            },
            inputFS: overlayFS,
            featureFlags: {idealGraphSetWorkCuts},
          },
        );

        assertBundles(b, [
          {assets: ['index.html']},
          {assets: ['first.js', 'shared.js']},
          {assets: ['second.js', 'bundle-manifest.js', 'esm-js-loader.js']},
          {assets: ['lazy.js', 'other.js']},
        ]);
      });

      // Generated module graphs with constants, shared modules, parallel scripts and
      // async cycles. Each digest pins the whole bundle layout: every bundle's assets
      // and the bundle groups that load it.
      for (let [seed, expected] of [
        [1, '4a995a90628b5406'],
        [2, 'b9b30ecab5810486'],
        [3, '4857062802a5602c'],
      ] as const) {
        it(`should produce the same bundle layout for generated graph ${seed}`, async () => {
          let dir = path.join(__dirname, `ideal-graph-generated-${seed}`);
          await overlayFS.mkdirp(dir);
          for (let [name, contents] of generateModuleGraph(seed, 48)) {
            await overlayFS.writeFile(path.join(dir, name), contents);
          }

          let b = await bundle(
            ['e0.html', 'e1.html', 'e2.html'].map((f) => path.join(dir, f)),
            {
              mode: 'production',
              defaultTargetOptions: {
                shouldScopeHoist: true,
                sourceMaps: false,
                shouldOptimize: false,
              },
              inputFS: overlayFS,
              featureFlags: {idealGraphSetWorkCuts},
            },
          );

          let layout = describeBundleLayout(b);
          assert.equal(hashString(layout), expected, layout);
        });
      }
    });
  }
});

function generateModuleGraph(
  seed: number,
  count: number,
): Array<[string, string]> {
  // mulberry32
  let state = seed >>> 0;
  let random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let pick = (from: number) => from + Math.floor(random() * (count - from));
  let isConstant = (i: number) => i > 3 && i % 6 === 5;

  let files: Array<[string, string]> = [];
  for (let i = 0; i < count; i++) {
    if (isConstant(i)) {
      files.push([`m${i}.js`, `export const v${i} = 'v${i}';\n`]);
      continue;
    }
    let lines = [];
    let values = [`'m${i}'`];
    let syncImports = new Set<number>();
    let syncCount = Math.floor(random() * 4);
    for (let k = 0; k < syncCount && i + 1 < count; k++) {
      syncImports.add(pick(i + 1));
    }
    for (let j of syncImports) {
      lines.push(`import {v${j}} from './m${j}.js';`);
      values.push(isConstant(j) ? `v${j}` : `v${j}()`);
    }
    lines.push(`export const v${i} = () => [${values.join(', ')}].join();`);
    if (random() < 0.35) {
      let target = pick(1);
      lines.push(`export const lazy${i} = () => import('./m${target}.js');`);
    }
    lines.push(`sideEffectNoop(v${i});`);
    files.push([`m${i}.js`, lines.join('\n') + '\n']);
  }

  files.push(['e0.html', '<script type="module" src="./m0.js"></script>\n']);
  files.push(['e1.html', '<script type="module" src="./m1.js"></script>\n']);
  files.push([
    'e2.html',
    '<script type="module" src="./m2.js"></script>\n<script type="module" src="./m3.js"></script>\n',
  ]);
  files.push([
    'package.json',
    JSON.stringify({
      '@atlaspack/transformer-js': {unstable_inlineConstants: true},
      '@atlaspack/bundler-default': {minBundleSize: 0},
    }),
  ]);
  files.push(['yarn.lock', '{}']);
  return files;
}

function describeBundleLayout(bundleGraph: any): string {
  let keyOf = (bundle: any) => {
    let assets: Array<string> = [];
    bundle.traverseAssets((asset: any) => {
      if (/runtime-[a-z0-9]{16}\.js/.test(asset.filePath)) return;
      assets.push(path.basename(asset.filePath));
    });
    return `${bundle.type}[${assets.sort().join(',')}]`;
  };
  let lines = bundleGraph.getBundles().map((bundle: any) => {
    let groups = bundleGraph
      .getBundleGroupsContainingBundle(bundle)
      .map((group: any) =>
        path.basename(bundleGraph.getAssetById(group.entryAssetId).filePath),
      )
      .sort();
    return `${keyOf(bundle)} <- ${groups.join(',')}`;
  });
  return lines.sort().join('\n');
}
