import assert from 'assert';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';
import {getAssetGraph} from '../../src/requests/AssetGraphRequestRust';
import {createEnvironment, getEnvironmentHash} from '../../src/Environment';
import {fromEnvironmentId} from '../../src/EnvironmentManager';

describe('AssetGraphRequestRust -> getAssetGraph', function () {
  it('should create a valid AssetGraph', () => {
    const {assetGraph} = getAssetGraph(getSerializedGraph());

    const indexAsset = assetGraph.getNodeByContentKey('79c128d4f549c408');
    const libraryDep = assetGraph.getNodeByContentKey('cfe74f65a41af1a7');

    if (indexAsset?.type !== 'asset') return assert(false);
    if (libraryDep?.type !== 'dependency') return assert(false);

    assert.equal(indexAsset.value.filePath, '/index.ts');
    assert.equal(libraryDep.value.specifier, './library');
    assert.deepEqual(
      indexAsset.value.dependencies.get('cfe74f65a41af1a7')?.specifier,
      './library',
    );

    const indexAssetNodeId =
      assetGraph.getNodeIdByContentKey('79c128d4f549c408');
    const libraryDepNodeId =
      assetGraph.getNodeIdByContentKey('cfe74f65a41af1a7');
    assert.deepEqual(assetGraph.getNodeIdsConnectedFrom(indexAssetNodeId), [
      libraryDepNodeId,
    ]);
  });

  for (let share of [false, true]) {
    describe(`environments with v3ShareEnvironments ${String(share)}`, () => {
      beforeEach(() => {
        setFeatureFlags({...DEFAULT_FEATURE_FLAGS, v3ShareEnvironments: share});
      });

      afterEach(() => {
        setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
      });

      it(
        share
          ? 'gives nodes with equal environments one shared object'
          : 'gives every node its own environment object',
        () => {
          let envs = [rustEnv(), rustEnv({outputFormat: 'esmodule'})];
          let {assetGraph} = getAssetGraph(
            getEnvGraph([0, 1, 0, 1, 1, 0].map((i) => envs[i])),
          );
          let nodeEnvs = getNodeEnvs(assetGraph);

          assert.equal(nodeEnvs.length, 12);
          assert.equal(new Set(nodeEnvs).size, share ? 2 : 12);
          for (let [i, env] of nodeEnvs.entries()) {
            let input = envs[[0, 1, 0, 1, 1, 0][i >> 1]];
            assert.deepEqual(env, {...input, id: getEnvironmentHash(input)});
          }
        },
      );

      it('keeps environments that differ only in loc apart, with the same id', () => {
        let a = rustEnv({loc: null});
        let b = rustEnv({
          loc: {
            filePath: '/package.json',
            start: {line: 2, column: 3},
            end: {line: 2, column: 9},
          },
        });
        let {assetGraph} = getAssetGraph(getEnvGraph([a, b, a, b]));
        let nodeEnvs = getNodeEnvs(assetGraph);

        assert.equal(new Set(nodeEnvs).size, share ? 2 : 8);
        assert.deepEqual(nodeEnvs[0].loc, null);
        assert.deepEqual(nodeEnvs[2].loc, b.loc);
        assert.equal(nodeEnvs[0].id, getEnvironmentHash(a));
        assert.equal(nodeEnvs[2].id, nodeEnvs[0].id);
      });

      it(
        share
          ? 'shares objects exactly when the serialized environments are equal'
          : 'keeps the same environments and ids without sharing objects',
        () => {
          let variants = [
            rustEnv(),
            rustEnv({outputFormat: 'esmodule'}),
            rustEnv({shouldOptimize: true}),
            rustEnv({context: 'node', engines: {node: '>= 24'}}),
            rustEnv({sourceMap: null}),
            rustEnv({customEnv: {A: '1'}}),
          ];
          // The id is memoised on a key without sourceMap and customEnv, so the
          // last two take the id of whichever of 0, 4 and 5 comes first.
          let idGroup = [0, 1, 2, 3, 0, 0];
          let seed = 7;
          let picks = Array.from({length: 200}, () => {
            seed = (seed * 1103515245 + 12345) % 2147483648;
            return seed % variants.length;
          });
          let {assetGraph} = getAssetGraph(
            getEnvGraph(picks.map((i) => variants[i])),
          );
          let nodeEnvs = getNodeEnvs(assetGraph);

          let groupId = new Map();
          for (let pick of picks) {
            if (!groupId.has(idGroup[pick])) {
              groupId.set(idGroup[pick], getEnvironmentHash(variants[pick]));
            }
          }

          assert.equal(nodeEnvs.length, picks.length * 2);
          for (let i = 0; i < nodeEnvs.length; i++) {
            let pick = picks[i >> 1];
            assert.deepEqual(nodeEnvs[i], {
              ...variants[pick],
              id: groupId.get(idGroup[pick]),
            });
            for (let j = 0; j < i; j++) {
              assert.equal(
                nodeEnvs[i] === nodeEnvs[j],
                share && picks[i >> 1] === picks[j >> 1],
              );
            }
          }
        },
      );
    });
  }
});

function rustEnv(overrides: Record<string, unknown> = {}) {
  let {id, ...env} = structuredClone(
    fromEnvironmentId(
      createEnvironment({
        context: 'browser',
        engines: {browsers: ['last 1 Chrome version']},
        includeNodeModules: true,
        isLibrary: false,
        loc: null,
        outputFormat: 'global',
        shouldScopeHoist: true,
        shouldOptimize: false,
        sourceMap: {},
        sourceType: 'module',
      }),
    ),
  );
  return JSON.parse(JSON.stringify({...env, ...overrides}));
}

// One asset and one dependency per env, in order: asset 0, dependency 0, ...
function getEnvGraph(envs: Array<any>) {
  let nodes: Array<unknown> = [{type: 'root'}];
  let edges: Array<number> = [];
  for (let [i, env] of envs.entries()) {
    nodes.push({
      type: 'asset',
      value: {
        id: `asset${i}`,
        env,
        filePath: `/a${i}.js`,
        type: 'js',
        meta: {},
        symbols: null,
      },
    });
    nodes.push({
      type: 'dependency',
      value: {
        id: `dep${i}`,
        dependency: {env, specifier: `./a${i + 1}`, symbols: null},
      },
      has_deferred: false,
    });
    edges.push(nodes.length - 2, nodes.length - 1);
  }
  return {edges, nodes: nodes.map((n) => JSON.stringify(n)), updates: []};
}

function getNodeEnvs(assetGraph: any): Array<any> {
  let envs = [];
  for (let node of assetGraph.nodes) {
    if (node?.type === 'asset' || node?.type === 'dependency') {
      envs.push(node.value.env);
    }
  }
  return envs;
}

function getSerializedGraph() {
  let nodes = [
    {
      type: 'root',
    },
    {
      type: 'dependency',
      value: {
        id: 'b01a088f112fa82f',
        dependency: {
          bundleBehavior: null,
          env: structuredClone(
            fromEnvironmentId(
              createEnvironment({
                context: 'browser',
                engines: {
                  browsers: [
                    'last 1 Chrome version',
                    'last 1 Safari version',
                    'last 1 Firefox version',
                    'last 1 Edge version',
                  ],
                },
                includeNodeModules: true,
                isLibrary: false,
                loc: null,
                outputFormat: 'global',
                shouldScopeHoist: true,
                shouldOptimize: false,
                sourceMap: {},
                sourceType: 'module',
              }),
            ),
          ),
          loc: null,
          meta: {},
          pipeline: null,
          priority: 0,
          range: null,
          resolveFrom: null,
          sourceAssetId: null,
          sourcePath: null,
          specifier: '/index.html',
          specifierType: 2,
          symbols: null,
          target: {
            distDir: '/dist',
            distEntry: null,
            env: structuredClone(
              fromEnvironmentId(
                createEnvironment({
                  context: 'browser',
                  engines: {
                    browsers: [
                      'last 1 Chrome version',
                      'last 1 Safari version',
                      'last 1 Firefox version',
                      'last 1 Edge version',
                    ],
                  },
                  includeNodeModules: true,
                  isLibrary: false,
                  loc: null,
                  outputFormat: 'global',
                  shouldScopeHoist: true,
                  shouldOptimize: false,
                  sourceMap: {},
                  sourceType: 'module',
                }),
              ),
            ),
            loc: null,
            name: 'default',
            publicUrl: '/',
          },
          isEntry: true,
          isOptional: false,
          needsStableName: true,
          shouldWrap: false,
          isEsm: false,
          placeholder: null,
        },
      },
      has_deferred: false,
    },
    {
      type: 'asset',
      value: {
        id: 'e2056518260d7dc7',
        bundleBehavior: 1,
        env: structuredClone(
          fromEnvironmentId(
            createEnvironment({
              context: 'browser',
              engines: {
                browsers: [
                  'last 1 Chrome version',
                  'last 1 Safari version',
                  'last 1 Firefox version',
                  'last 1 Edge version',
                ],
              },
              includeNodeModules: true,
              isLibrary: false,
              loc: null,
              outputFormat: 'global',
              shouldScopeHoist: true,
              shouldOptimize: false,
              sourceMap: {},
              sourceType: 'module',
            }),
          ),
        ),
        filePath: '/index.html',
        type: 'html',
        meta: {},
        pipeline: null,
        query: null,
        stats: {
          size: 93,
          time: 2,
        },
        symbols: null,
        sideEffects: true,
        isBundleSplittable: true,
        isSource: true,
        hasCjsExports: false,
        staticExports: false,
        shouldWrap: false,
        hasNodeReplacements: false,
        isConstantModule: false,
        conditions: [],
        configPath: null,
        configKeyPath: null,
      },
    },
    {
      type: 'dependency',
      value: {
        id: 'aece0f57a78d1ef8',
        dependency: {
          bundleBehavior: null,
          env: structuredClone(
            fromEnvironmentId(
              createEnvironment({
                context: 'browser',
                engines: {
                  browsers: [
                    'last 1 Chrome version',
                    'last 1 Safari version',
                    'last 1 Firefox version',
                    'last 1 Edge version',
                  ],
                },
                includeNodeModules: true,
                isLibrary: false,
                loc: null,
                outputFormat: 'esmodule',
                shouldScopeHoist: true,
                shouldOptimize: false,
                sourceMap: {},
                sourceType: 'module',
              }),
            ),
          ),
          loc: null,
          meta: {},
          pipeline: null,
          priority: 1,
          range: null,
          resolveFrom: null,
          sourceAssetId: 'e2056518260d7dc7',
          sourcePath: '/index.html',
          specifier: './index.ts',
          specifierType: 2,
          sourceAssetType: 'html',
          symbols: null,
          target: null,
          isEntry: false,
          isOptional: false,
          needsStableName: false,
          shouldWrap: false,
          isEsm: true,
          placeholder: null,
        },
      },
      has_deferred: false,
    },
    {
      type: 'asset',
      value: {
        id: '79c128d4f549c408',
        bundleBehavior: null,
        env: structuredClone(
          fromEnvironmentId(
            createEnvironment({
              context: 'browser',
              engines: {
                browsers: [
                  'last 1 Chrome version',
                  'last 1 Safari version',
                  'last 1 Firefox version',
                  'last 1 Edge version',
                ],
              },
              includeNodeModules: true,
              isLibrary: false,
              loc: null,
              outputFormat: 'esmodule',
              shouldScopeHoist: true,
              shouldOptimize: false,
              sourceMap: {},
              sourceType: 'module',
            }),
          ),
        ),
        filePath: '/index.ts',
        type: 'js',
        meta: {
          hasCJSExports: false,
          staticExports: true,
          shouldWrap: false,
          id: 'cc346b5b74d3d478',
        },
        pipeline: null,
        query: null,
        stats: {
          size: 121,
          time: 39,
        },
        symbols: [],
        sideEffects: true,
        isBundleSplittable: true,
        isSource: true,
        hasCjsExports: false,
        staticExports: true,
        shouldWrap: false,
        hasNodeReplacements: false,
        isConstantModule: false,
        conditions: [],
        configPath: null,
        configKeyPath: null,
      },
    },
    {
      type: 'dependency',
      value: {
        id: 'cfe74f65a41af1a7',
        dependency: {
          bundleBehavior: null,
          env: structuredClone(
            fromEnvironmentId(
              createEnvironment({
                context: 'browser',
                engines: {
                  browsers: [
                    'last 1 Chrome version',
                    'last 1 Safari version',
                    'last 1 Firefox version',
                    'last 1 Edge version',
                  ],
                },
                includeNodeModules: true,
                isLibrary: false,
                loc: null,
                outputFormat: 'esmodule',
                shouldScopeHoist: true,
                shouldOptimize: false,
                sourceMap: {},
                sourceType: 'module',
              }),
            ),
          ),
          loc: {
            filePath: '/index.ts',
            start: {
              line: 1,
              column: 21,
            },
            end: {
              line: 1,
              column: 32,
            },
          },
          meta: {
            kind: 'Import',
          },
          pipeline: null,
          priority: 0,
          range: null,
          resolveFrom: null,
          sourceAssetId: 'cc346b5b74d3d478',
          sourcePath: '/index.ts',
          specifier: './library',
          specifierType: 0,
          sourceAssetType: 'ts',
          symbols: [
            {
              local:
                '$cc346b5b74d3d478$import$b83d1a328c413a1a$2e2bcd8739ae039',
              exported: 'default',
              loc: {
                filePath: '/index.ts',
                start: {
                  line: 1,
                  column: 8,
                },
                end: {
                  line: 1,
                  column: 15,
                },
              },
              isWeak: false,
              isEsmExport: false,
              selfReferenced: false,
            },
          ],
          target: null,
          isEntry: false,
          isOptional: false,
          needsStableName: false,
          shouldWrap: false,
          isEsm: true,
          placeholder: null,
        },
      },
      has_deferred: false,
    },
    {
      type: 'asset',
      value: {
        id: '13fc7969eb974fe3',
        bundleBehavior: null,
        env: structuredClone(
          fromEnvironmentId(
            createEnvironment({
              context: 'browser',
              engines: {
                browsers: [
                  'last 1 Chrome version',
                  'last 1 Safari version',
                  'last 1 Firefox version',
                  'last 1 Edge version',
                ],
              },
              includeNodeModules: true,
              isLibrary: false,
              loc: null,
              outputFormat: 'esmodule',
              shouldScopeHoist: true,
              shouldOptimize: false,
              sourceMap: {},
              sourceType: 'module',
            }),
          ),
        ),
        filePath: '/library.ts',
        type: 'js',
        meta: {
          hasCJSExports: false,
          staticExports: true,
          shouldWrap: false,
          id: '579fff58dabc69a5',
        },
        pipeline: null,
        query: null,
        stats: {
          size: 58,
          time: 1,
        },
        symbols: [
          {
            local: '$579fff58dabc69a5$export$2e2bcd8739ae039',
            exported: 'default',
            loc: {
              filePath: '/library.ts',
              start: {
                line: 1,
                column: 1,
              },
              end: {
                line: 1,
                column: 26,
              },
            },
            isWeak: false,
            isEsmExport: true,
            selfReferenced: false,
          },
        ],
        sideEffects: true,
        isBundleSplittable: true,
        isSource: true,
        hasCjsExports: false,
        staticExports: true,
        shouldWrap: false,
        hasNodeReplacements: false,
        isConstantModule: false,
        conditions: [],
        configPath: null,
        configKeyPath: null,
      },
    },
  ];

  return {
    edges: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6],
    nodes: nodes.map((n) => JSON.stringify(n)),
    updates: [],
  };
}
