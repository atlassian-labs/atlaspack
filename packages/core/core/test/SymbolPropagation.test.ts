import assert from 'assert';
import {createHash} from 'crypto';
import invariant from 'assert';
import nullthrows from 'nullthrows';
import type {FilePath, SourceLocation, Meta, Symbol} from '@atlaspack/types';
import type {ContentKey, NodeId} from '@atlaspack/graph';
import type {Diagnostic} from '@atlaspack/diagnostic';
import ThrowableDiagnostic from '@atlaspack/diagnostic';
import {setEqual} from '@atlaspack/utils';
import AssetGraph, {
  nodeFromAssetGroup,
  nodeFromDep,
  nodeFromEntryFile,
  nodeFromAsset,
} from '../src/AssetGraph';
import {createDependency as _createDependency} from '../src/Dependency';
import {createAsset as _createAsset} from '../src/assetUtils';
import {toProjectPath as _toProjectPath, ProjectPath} from '../src/projectPath';
import {createSetPopper, propagateSymbols} from '../src/SymbolPropagation';
import dumpGraphToGraphViz from '../src/dumpGraphToGraphViz';
import {DEFAULT_ENV, DEFAULT_OPTIONS, DEFAULT_TARGETS} from './test-utils';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';
import type {
  Asset,
  AssetNode,
  AssetGraphNode,
  Dependency,
  DependencyNode,
} from '../src/types';

const stats = {size: 0, time: 0} as const;

function createAsset(opts: any) {
  return _createAsset('/', opts);
}

function createDependency(opts: any) {
  return _createDependency('/', opts);
}

function toProjectPath(p: any) {
  return _toProjectPath('/', p);
}

function fromProjectPathUnix(p: ProjectPath) {
  return '/' + p;
}

function nullthrowsAssetNode(v?: AssetGraphNode | null): AssetNode {
  invariant(v?.type === 'asset');
  return v;
}
function nullthrowsDependencyNode(v?: AssetGraphNode | null): DependencyNode {
  invariant(v?.type === 'dependency');
  return v;
}

function createAssetGraph(
  assets: Array<
    [
      FilePath,
      /* symbols (or cleared) */ (
        | Array<
            [
              symbol,
              {
                local: symbol;
                loc?: SourceLocation | null | undefined;
                meta?: Meta | null | undefined;
              },
            ]
          >
        | null
        | undefined
      ),
      /* sideEffects */ boolean,
    ]
  >,
  dependencies: Array<
    [
      /* from */ FilePath,
      /* to */ FilePath,
      /* symbols (or cleared) */ (
        | Array<
            [
              symbol,
              {
                local: symbol;
                loc?: SourceLocation | null | undefined;
                isWeak: boolean;
                meta?: Meta | null | undefined;
              },
            ]
          >
        | null
        | undefined
      ),
    ]
  >,
  isLibrary?: boolean,
) {
  let graph = new AssetGraph();
  let entryFilePath = '/index.js';
  graph.setRootConnections({
    entries: [toProjectPath(entryFilePath)],
  });
  let entry = {
    filePath: toProjectPath(entryFilePath),
    packagePath: toProjectPath('/'),
  };
  let entryNodeContentKey = nodeFromEntryFile(entry).id;
  graph.resolveEntry(toProjectPath(entryFilePath), [entry], '1');
  graph.resolveTargets(entry, DEFAULT_TARGETS, '2');
  let entryDependencyId = graph.getNodeIdsConnectedFrom(
    graph.getNodeIdByContentKey(entryNodeContentKey),
  )[0];
  if (isLibrary) {
    let entryDependencyNode = nullthrows(graph.getNode(entryDependencyId));
    invariant(entryDependencyNode.type === 'dependency');
    entryDependencyNode.value.symbols = new Map([
      ['*', {local: '*', isWeak: true, loc: null}],
    ]);
    entryDependencyNode.usedSymbolsDown.add('*');
    entryDependencyNode.usedSymbolsUp.set('*', undefined);
  }

  let assetId = 1;
  let changedAssets = new Map();
  let assetGroupNodes = new Map<FilePath, NodeId>();
  let assetNodes = new Map<FilePath, NodeId>();
  for (let [filePath, symbols, sideEffects] of assets) {
    let assetGroup = nodeFromAssetGroup({
      filePath: toProjectPath(filePath),
      env: DEFAULT_ENV,
      sideEffects,
    });
    let assetGroupNodeId = graph.addNodeByContentKey(assetGroup.id, assetGroup);
    assetGroupNodes.set(filePath, assetGroupNodeId);

    let asset = nodeFromAsset(
      createAsset({
        id: String(assetId),
        code: null,
        filePath: toProjectPath(filePath),
        type: 'js',
        isSource: true,
        sideEffects,
        stats,
        symbols: symbols ? new Map(symbols) : symbols,
        env: DEFAULT_ENV,
      }),
    );
    let assetNodeId = graph.addNodeByContentKey(asset.id, asset);
    assetNodes.set(filePath, assetNodeId);
    changedAssets.set(String(assetId), asset.value);

    graph.addEdge(assetGroupNodeId, assetNodeId);

    assetId++;
  }

  for (let [from, to, symbols] of dependencies) {
    let dependencyNode = nodeFromDep(
      createDependency({
        specifier: to,
        specifierType: 'esm',
        env: DEFAULT_ENV,
        symbols: symbols ? new Map(symbols) : symbols,
        sourcePath: from,
        sourceAssetId: from,
      }),
    );
    let dependencyNodeId = graph.addNodeByContentKey(
      dependencyNode.id,
      dependencyNode,
    );
    graph.addEdge(nullthrows(assetNodes.get(from)), dependencyNodeId);
    graph.addEdge(dependencyNodeId, nullthrows(assetGroupNodes.get(to)));
  }

  let entryAssetGroup = nullthrows(assetGroupNodes.get(entryFilePath));
  graph.addEdge(entryDependencyId, entryAssetGroup);

  return {graph, changedAssets};
}

function assertUsedSymbols(
  graph: AssetGraph,
  _expectedAsset: Array<[FilePath, /* usedSymbols */ Array<symbol>]>,
  _expectedDependency: Array<
    [
      FilePath,
      FilePath,
      /* usedSymbols */ Array<
        | [symbol, [FilePath, symbol | null | undefined] | null | undefined]
        | [symbol]
      > | null,
    ]
  >,
  isLibrary?: boolean,
) {
  let expectedAsset = new Map(
    _expectedAsset.map(([f, symbols]: [any, any]) => [f, symbols]),
  );
  let expectedDependency = new Map(
    _expectedDependency.map(([from, to, sym]: [any, any, any]) => [
      from + ':' + to,
      sym ? sym.map((v: any) => [v[0], v[1] ?? [to, v[0]]]) : sym,
    ]),
  );

  if (isLibrary) {
    let entryDep = nullthrows(
      [...graph.nodes.values()].find(
        (n: any) => n?.type === 'dependency' && n.value.sourceAssetId == null,
      ),
    );
    invariant(entryDep.type === 'dependency');
    assertDependencyUsedSymbols(
      entryDep.usedSymbolsUp,
      new Map([['*', undefined]]),
      'entryDep',
    );
  }

  function assertDependencyUsedSymbols(
    usedSymbolsUp: any,
    expectedMap: any,
    id: any,
  ) {
    assertSetEqual(
      new Set(usedSymbolsUp.keys()),
      new Set(expectedMap.keys()),
      id,
    );

    for (let [s, resolved] of usedSymbolsUp) {
      let exp = expectedMap.get(s);
      if (resolved && exp) {
        let asset = nullthrows(graph.getNodeByContentKey(resolved.asset));
        invariant(asset.type === 'asset');
        assert.strictEqual(
          fromProjectPathUnix(asset.value.filePath),
          exp[0],
          `dep ${id}@${s} resolved asset: ${fromProjectPathUnix(
            asset.value.filePath,
          )} !== ${exp[0]}`,
        );
        assert.strictEqual(
          resolved.symbol,
          exp[1],
          `dep ${id}@${s} resolved symbol: ${String(
            resolved.symbol,
          )} !== ${String(exp[1])}`,
        );
      } else {
        assert.equal(resolved, exp);
      }
    }
  }

  for (let [nodeId, node] of graph.nodes.entries()) {
    if (node?.type === 'asset') {
      let filePath = fromProjectPathUnix(node.value.filePath);
      let expected = new Set(nullthrows(expectedAsset.get(filePath)));
      assertSetEqual(node.usedSymbols, expected, filePath);
    } else if (node?.type === 'dependency' && node.value.sourcePath != null) {
      let resolutionId = graph.getNodeIdsConnectedFrom(nodeId)[0];
      let resolution = nullthrows(graph.getNode(resolutionId));
      invariant(resolution.type === 'asset_group');
      let to = resolution.value.filePath;

      let id =
        fromProjectPathUnix(nullthrows(node.value.sourcePath)) +
        ':' +
        fromProjectPathUnix(nullthrows(to));
      let expected = expectedDependency.get(id);
      if (!expected) {
        assert(expected === null);
        assertSetEqual(new Set(node.usedSymbolsUp.keys()), new Set(), id);
        assert(node.excluded, `${id} should be excluded`);
      } else {
        assert(!node.excluded, `${id} should not be excluded`);
        let expectedMap = new Map(expected);

        assertDependencyUsedSymbols(node.usedSymbolsUp, expectedMap, id);
      }
    }
  }
}

function assertSetEqual<T>(
  actual: ReadonlySet<T>,
  expected: ReadonlySet<T>,
  prefix: string = '',
) {
  assert(
    setEqual(actual, expected),
    `${prefix} [${[...actual].join(',')}] wasn't [${[...expected].join(',')}]`,
  );
}

async function testPropagation(
  assets: Array<
    [
      FilePath,
      /* symbols (or cleared) */ (
        | Array<
            [
              symbol,
              {
                local: symbol;
                loc?: SourceLocation | null | undefined;
                meta?: Meta | null | undefined;
              },
            ]
          >
        | null
        | undefined
      ),
      /* sideEffects */ boolean,
      /* usedSymbols */ Array<symbol>,
    ]
  >,
  dependencies: Array<
    [
      /* from */ FilePath,
      /* to */ FilePath,
      /* symbols (or cleared) */ (
        | Array<
            [
              symbol,
              {
                local: symbol;
                loc?: SourceLocation | null | undefined;
                isWeak: boolean;
                meta?: Meta | null | undefined;
              },
            ]
          >
        | null
        | undefined
      ),
      /* usedSymbols */ (
        | Array<
            | [symbol, [FilePath, symbol | null | undefined] | null | undefined]
            | [symbol]
          >
        | /* excluded */ null
      ),
    ]
  >,
  isLibrary?: boolean,
): Promise<AssetGraph> {
  let {graph, changedAssets} = createAssetGraph(
    assets.map(([f, symbols, sideEffects]: [any, any, any]) => [
      f,
      symbols,
      sideEffects,
    ]),
    dependencies.map(([from, to, symbols]: [any, any, any]) => [
      from,
      to,
      symbols,
    ]),
    isLibrary,
  );
  await dumpGraphToGraphViz(graph, 'test_before');

  handlePropagationErrors(
    propagateSymbols({
      options: DEFAULT_OPTIONS,
      assetGraph: graph,
      changedAssetsPropagation: new Set(changedAssets.keys()),
      assetGroupsWithRemovedParents: new Set(),
      previousErrors: undefined,
    }),
  );

  await dumpGraphToGraphViz(graph, 'test_after');

  assertUsedSymbols(
    graph,
    assets.map(([f, , , usedSymbols]: [any, any, any, any]) => [
      f,
      usedSymbols,
    ]),
    dependencies.map(([from, to, , usedSymbols]: [any, any, any, any]) => [
      from,
      to,
      usedSymbols,
    ]),
    isLibrary,
  );

  return graph;
}

function handlePropagationErrors(errors: Map<NodeId, Array<Diagnostic>>) {
  if (errors.size > 0) {
    throw new ThrowableDiagnostic({
      diagnostic: [...errors.values()][0],
    });
  }
}

function assertPropagationErrors(
  graph: AssetGraph,
  actual: Map<NodeId, Array<Diagnostic>>,
  expected: Iterable<[FilePath, Array<Diagnostic>]>,
) {
  assert.deepEqual(
    [...actual].map(([k, v]: [any, any]) => [
      nullthrowsAssetNode(graph.getNode(k)).value.filePath,
      v,
    ]),
    [...expected],
  );
}

function changeDependency(
  graph: AssetGraph,
  from: FilePath,
  to: FilePath,
  cb: (arg1: NonNullable<Dependency['symbols']>) => void,
): Iterable<[ContentKey, Asset]> {
  let sourceAssetNode = nullthrowsAssetNode(
    [...graph.nodes.values()].find(
      (n: any) => n?.type === 'asset' && n.value.filePath === from,
    ),
  );
  sourceAssetNode.usedSymbolsDownDirty = true;
  let depNode = nullthrowsDependencyNode(
    [...graph.nodes.values()].find(
      (n: any) =>
        n?.type === 'dependency' &&
        n.value.sourcePath === from &&
        n.value.specifier === to,
    ),
  );
  cb(nullthrows(depNode.value.symbols));
  return [[sourceAssetNode.id, sourceAssetNode.value]];
}

function changeAsset(
  graph: AssetGraph,
  asset: FilePath,
  cb: (arg1: NonNullable<Asset['symbols']>) => void,
): Iterable<[ContentKey, Asset]> {
  let node = nullthrowsAssetNode(
    [...graph.nodes.values()].find(
      (n: any) => n?.type === 'asset' && n.value.filePath === asset,
    ),
  );
  node.usedSymbolsUpDirty = true;
  node.usedSymbolsDownDirty = true;
  cb(nullthrows(node.value.symbols));
  return [[node.id, node.value]];
}

// process.env.ATLASPACK_DUMP_GRAPHVIZ = '';
// process.env.ATLASPACK_DUMP_GRAPHVIZ = 'symbols';

const symbolPropagationTests = (
  symbolPropagationLiveSetPop: boolean,
  symbolPropagationIncomingDepsOnce: boolean,
) => {
  it('basic tree', async () => {
    // prettier-ignore
    await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [['f', {local: 'lib1$foo'}], ['b', {local: 'lib2$bar'}]], false, []],
        ['/lib1.js', [['foo', {local: 'v'}]], false, ['foo']],
        ['/lib2.js', [['bar', {local: 'v'}]], false, []],
      ],
      [
        ['/index.js', '/lib.js', [['f', {local: 'f', isWeak: false}]], [['f', ['/lib1.js', 'foo']]]],
        ['/lib.js', '/lib1.js', [['foo', {local: 'lib1$foo', isWeak: true}]], [['foo']]],
        ['/lib.js', '/lib2.js', [['bar', {local: 'lib2$bar', isWeak: true}]], null],
      ],
    );
  });

  it('basic tree - dependency symbol change export', async () => {
    // prettier-ignore
    let graph = await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [['f', {local: 'f'}], ['b', {local: 'b'}]], true, ['f']],
      ],
      [
        ['/index.js', '/lib.js', [['f', {local: 'f', isWeak: false}]], [['f']]],
      ],
    );

    let changedAssets = [
      ...changeDependency(graph, 'index.js', '/lib.js', (symbols: any) => {
        symbols.set('b', {
          local: 'b',
          isWeak: false,
          loc: undefined,
        });
      }),
    ];
    propagateSymbols({
      options: DEFAULT_OPTIONS,
      assetGraph: graph,
      changedAssetsPropagation: new Set(new Map(changedAssets).keys()),
      assetGroupsWithRemovedParents: new Set(),
    });

    // prettier-ignore
    assertUsedSymbols(graph,
      [
        ['/index.js', []],
        ['/lib.js', ['f', 'b']],
      ],
      [
        ['/index.js', '/lib.js', [['f'], ['b']]],
      ],
    );
  });

  it('basic tree - dependency symbol change import and error', async () => {
    // prettier-ignore
    let graph = await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [['f', {local: 'f'}]], true, ['f']],
      ],
      [
        ['/index.js', '/lib.js', [['f', {local: 'f', isWeak: false}]], [['f']]],
      ],
    );

    let changedAssets = [
      ...changeDependency(graph, 'index.js', '/lib.js', (symbols: any) => {
        symbols.delete('f');
        symbols.set('f2', {
          local: 'f2',
          isWeak: false,
          loc: undefined,
        });
      }),
    ];
    let errors = propagateSymbols({
      options: DEFAULT_OPTIONS,
      assetGraph: graph,
      changedAssetsPropagation: new Set(new Map(changedAssets).keys()),
      assetGroupsWithRemovedParents: new Set(),
    });

    assertPropagationErrors(graph, errors, [
      [
        'lib.js',
        [
          {
            message: "lib.js does not export 'f2'",
            origin: '@atlaspack/core',
            codeFrames: undefined,
          },
        ],
      ],
    ]);
  });

  it('basic tree - asset symbol change export and error', async () => {
    // prettier-ignore
    let graph = await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [['f', {local: 'f'}]], true, ['f']],
      ],
      [
        ['/index.js', '/lib.js', [['f', {local: 'f', isWeak: false}]], [['f']]],
      ],
    );

    let changedAssets = [
      ...changeAsset(graph, 'lib.js', (symbols: any) => {
        symbols.delete('f');
        symbols.set('f2', {
          local: 'f2',
          loc: undefined,
        });
      }),
    ];

    let errors = propagateSymbols({
      options: DEFAULT_OPTIONS,
      assetGraph: graph,
      changedAssetsPropagation: new Set(new Map(changedAssets).keys()),
      assetGroupsWithRemovedParents: new Set(),
    });

    assertPropagationErrors(graph, errors, [
      [
        'lib.js',
        [
          {
            message: "lib.js does not export 'f'",
            origin: '@atlaspack/core',
            codeFrames: undefined,
          },
        ],
      ],
    ]);
  });

  it('basic tree - dependency symbol change reexport', async () => {
    // prettier-ignore
    let graph = await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [['f', {local: 'lib1$foo'}], ['b', {local: 'lib2$bar'}]], true, []],
        ['/lib1.js', [['foo', {local: 'v'}]], true, ['foo']],
        ['/lib2.js', [['bar', {local: 'v'}]], true, []],
      ],
      [
        ['/index.js', '/lib.js', [['f', {local: 'f', isWeak: false}]], [['f']]],
        ['/lib.js', '/lib1.js', [['foo', {local: 'lib1$foo', isWeak: true}]], [['foo']]],
        ['/lib.js', '/lib2.js', [['bar', {local: 'lib2$bar', isWeak: true}]], []],
      ],
    );

    let changedAssets = [
      ...changeDependency(graph, 'index.js', '/lib.js', (symbols: any) => {
        symbols.set('b', {
          local: 'b',
          isWeak: false,
          loc: undefined,
        });
      }),
    ];
    propagateSymbols({
      options: DEFAULT_OPTIONS,
      assetGraph: graph,
      changedAssetsPropagation: new Set(new Map(changedAssets).keys()),
      assetGroupsWithRemovedParents: new Set(),
    });

    // prettier-ignore
    assertUsedSymbols(graph,
      [
        ['/index.js', []],
        ['/lib.js', []],
        ['/lib1.js', ['foo']],
        ['/lib2.js', ['bar']],
      ],
      [
        ['/index.js', '/lib.js', [['f'],['b']]],
        ['/lib.js', '/lib1.js', [['foo']]],
        ['/lib.js', '/lib2.js', [['bar']]],
      ],
    );
  });

  it('basic tree with reexport-all', async () => {
    // prettier-ignore
    await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [], false, []],
        ['/lib1.js', [['foo', {local: 'v'}]], false, ['foo']],
        ['/lib2.js', [['bar', {local: 'v'}]], false, []],
      ],
      [
        ['/index.js', '/lib.js', [['foo', {local: 'foo', isWeak: false}]], [['foo', ['/lib1.js', 'foo']]]],
        ['/lib.js', '/lib1.js', [['*', {local: '*', isWeak: true}]], [['foo']]],
        ['/lib.js', '/lib2.js', [['*', {local: '*', isWeak: true}]], null],
      ],
    );
  });

  it('dependency with * imports everything', async () => {
    // prettier-ignore
    await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [['a', {local: 'lib1$foo'}], ['b', {local: 'lib1$b'}]], true, ['*']],
        ['/lib1.js', [['b', {local: 'v'}]], true, ['b']],
        ['/lib2.js', [['c', {local: 'v'}]], true, ['*']],
      ],
      [
        ['/index.js', '/lib.js', [['*', {local: 'lib', isWeak: false}]], [['*']]],
        ['/lib.js', '/lib1.js', [['b', {local: 'lib1$foo', isWeak: true}]], [['b']]],
        // TODO should usedSymbolsUp actually list the individual symbols instead of '*'?
        ['/lib.js', '/lib2.js', [['*', {local: '*', isWeak: true}]], [['*']]],
      ],
    );
  });

  it('dependency with cleared symbols imports side-effect-full parts', async () => {
    // prettier-ignore
    await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [['a', {local: 'lib1$foo'}], ['b', {local: 'lib$b'}]], true, ['b']],
        ['/lib1.js', [['b', {local: 'v'}]], true, ['b']],
        ['/lib2.js', [['c', {local: 'v'}]], false, ['*']],
      ],
      [
        ['/index.js', '/lib.js', null, []],
        ['/lib.js', '/lib1.js', [['b', {local: 'lib1$foo', isWeak: true}]], [['b']]],
        ['/lib.js', '/lib2.js', [['*', {local: '*', isWeak: true}]], [['*']]],
      ],
    );
  });

  it('dependency with cleared symbols imports side-effect-free package', async () => {
    // prettier-ignore
    await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/lib.js', [['a', {local: 'lib$a'}], ['b', {local: 'lib1$b'}], ['c', {local: 'lib2$c'}]], false, ['a']],
        ['/lib1.js', [['b', {local: 'v'}]], false, ['b']],
        ['/lib2.js', [['c', {local: 'v'}]], false, ['c']],
        ['/lib3.js', [['d', {local: 'v'}]], false, ['*']],
      ],
      [
        ['/index.js', '/lib.js', null, []],
        ['/lib.js', '/lib1.js', [['b', {local: 'lib1$b', isWeak: true}]], [['b']]],
        ['/lib.js', '/lib2.js', [['c', {local: 'lib2$c', isWeak: true}]], [['c']]],
        ['/lib.js', '/lib3.js', [['*', {local: '*', isWeak: true}]], [['*']]],
      ],
    );
  });

  it('library build with entry dependency', async () => {
    // prettier-ignore
    await testPropagation(
      [
        ['/index.js', [["foo", {local: "foo"}], ['b', {local: 'b$b'}]], true, ['*']],
      ],
      [],
      true
    );
  });

  it('library build with entry dependency and reexport', async () => {
    // prettier-ignore
    await testPropagation(
      [
        ['/index.js', [["foo", {local: "foo"}], ['b', {local: 'b$b'}]], true, ['*']],
        ['/b.js', [['b', {local: 'b'}]], true, ['b']],
      ],
      [
        ['/index.js', '/b.js', [['b', {local: 'b$b', isWeak: false}]], [['b']]],
      ],
      true
    );
  });

  it('cyclic dependency', async () => {
    // prettier-ignore
    await testPropagation(
      [
        ['/index.js', [], true, []],
        ['/a.js', [['a', {local: 'b$b'}], ['real', {local: 'real'}]], true, ['real']],
        ['/b.js', [['b', {local: 'c$c'}]], true, []],
        ['/c.js', [['c', {local: 'a$real'}]], true, []],
      ],
      [
        ['/index.js', '/a.js', [['a', {local: 'a', isWeak: false}]], [['a']]],
        ['/a.js', '/b.js', [['b', {local: 'b$b', isWeak: true}]], [['b']]],
        ['/b.js', '/c.js', [['c', {local: 'c$c', isWeak: true}]], [['c']]],
        ['/c.js', '/a.js', [['real', {local: 'a$real', isWeak: true}]], [['real']]],
      ],
    );
  });

  it('visits assets in a stable order on a graph with cycles', () => {
    // A seeded linear congruential generator, so the graph is the same on every run.
    let seed = 42;
    let random = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };

    let count = 40;
    let name = (i: number) => (i === 0 ? '/index.js' : `/m${i}.js`);
    let assets: Array<[FilePath, any, boolean]> = [[name(0), [], true]];
    for (let i = 1; i < count; i++) {
      assets.push([
        name(i),
        [
          ['x', {local: 'x'}],
          ['y', {local: 'y'}],
        ],
        i % 2 === 0,
      ]);
    }
    let edges = new Set<string>();
    let dependencies: Array<[FilePath, FilePath, any]> = [];
    let addDependency = (from: number, to: number) => {
      let key = `${from}:${to}`;
      if (from === to || to === 0 || edges.has(key)) return;
      edges.add(key);
      let symbol = random(2) === 0 ? 'x' : 'y';
      dependencies.push([
        name(from),
        name(to),
        [[symbol, {local: symbol, isWeak: false}]],
      ]);
    };
    // A spanning tree from the entry, then extra edges that form cycles.
    for (let i = 1; i < count; i++) {
      addDependency(random(i), i);
    }
    for (let i = 0; i < 60; i++) {
      addDependency(random(count), random(count));
    }

    let {graph, changedAssets} = createAssetGraph(assets, dependencies);

    // Each asset visit looks up the asset's incoming dependencies, so this
    // records the order in which assets are visited. With
    // symbolPropagationIncomingDepsOnce, the down traversal looks them up once
    // per asset, so only its first visit of each asset shows.
    let visits: Array<string> = [];
    let getIncomingDependencies = graph.getIncomingDependencies.bind(graph);
    graph.getIncomingDependencies = (asset: Asset) => {
      visits.push(fromProjectPathUnix(asset.filePath));
      return getIncomingDependencies(asset);
    };
    let takeVisits = () =>
      visits
        .splice(0)
        .map((f: any) => (f === '/index.js' ? '0' : f.slice(2, -3)))
        .join(' ');

    handlePropagationErrors(
      propagateSymbols({
        options: DEFAULT_OPTIONS,
        assetGraph: graph,
        changedAssetsPropagation: new Set(changedAssets.keys()),
        assetGroupsWithRemovedParents: new Set(),
        previousErrors: undefined,
      }),
    );
    let initialVisits = takeVisits();

    // An incremental change to a few assets takes the queue-only path of the
    // up traversal instead of the full pass.
    let [from, to] = dependencies[7];
    let changed = [
      ...changeDependency(graph, from.slice(1), to, (symbols: any) => {
        symbols.set('y', {local: 'y', isWeak: false, loc: undefined});
      }),
      ...changeAsset(graph, 'm11.js', (symbols: any) => {
        symbols.set('z', {local: 'z', loc: undefined});
      }),
    ];
    handlePropagationErrors(
      propagateSymbols({
        options: DEFAULT_OPTIONS,
        assetGraph: graph,
        changedAssetsPropagation: new Set(new Map(changed).keys()),
        assetGroupsWithRemovedParents: new Set(),
      }),
    );
    let incrementalVisits = takeVisits();

    // Recorded before the worklists were changed to pop through a live
    // iterator. The order decides which nodes are revisited, so it must not move.
    // The down traversal's part differs only by the revisits that reuse the
    // incoming dependency list.
    let initialDownVisits = symbolPropagationIncomingDepsOnce
      ? '0 1 2 4 8 16 24 32 3 6 12 14 9 15 17 25 20 39 5 7 10 19 21 22 18 34 ' +
        '27 28 13 23 29 35 11 26 33 37 30 31 36 38 '
      : '0 1 2 4 8 16 24 32 3 6 12 14 9 15 17 25 32 16 24 20 39 8 5 7 10 19 21 ' +
        '22 18 34 27 28 13 23 29 35 11 26 33 37 30 31 36 38 ';
    assert.equal(
      initialVisits,
      initialDownVisits +
        '1 13 23 5 3 29 35 ' +
        '7 11 10 19 6 2 21 22 12 38 26 33 18 34 14 4 37 27 9 15 17 25 30 31 ' +
        '36 28 20 39 24 16 32 8 0 0 5 3 2 7 6 10 12 4 26 18 14 27 9 8 28 20 16 ' +
        '24 32 32 24',
    );
    assert.equal(incrementalVisits, '0 8 11 8 0 11 0');
  });

  it('creates a Set iterator per worklist pop only without symbolPropagationLiveSetPop', () => {
    let assets: Array<[FilePath, any, boolean]> = [['/index.js', [], true]];
    let dependencies: Array<[FilePath, FilePath, any]> = [];
    for (let i = 1; i < 30; i++) {
      assets.push([`/m${i}.js`, [['x', {local: 'x'}]], false]);
      dependencies.push([
        i === 1 ? '/index.js' : `/m${i - 1}.js`,
        `/m${i}.js`,
        [['x', {local: 'x', isWeak: false}]],
      ]);
    }
    let {graph, changedAssets} = createAssetGraph(assets, dependencies);

    // Each setPop() call creates a new iterator through Set.prototype.values.
    let values = Set.prototype.values;
    let iterators = 0;
    Set.prototype.values = function (this: Set<unknown>) {
      iterators++;
      return values.call(this);
    } as any;
    try {
      handlePropagationErrors(
        propagateSymbols({
          options: DEFAULT_OPTIONS,
          assetGraph: graph,
          changedAssetsPropagation: new Set(changedAssets.keys()),
          assetGroupsWithRemovedParents: new Set(),
          previousErrors: undefined,
        }),
      );
    } finally {
      Set.prototype.values = values;
    }

    if (symbolPropagationLiveSetPop) {
      assert(iterators < 10, `${iterators} iterators`);
    } else {
      assert(iterators >= 30, `${iterators} iterators`);
    }
  });
};

const FLAG_STATES: Array<{
  symbolPropagationLiveSetPop: boolean;
  symbolPropagationIncomingDepsOnce: boolean;
}> = [false, true].flatMap((symbolPropagationLiveSetPop) =>
  [false, true].map((symbolPropagationIncomingDepsOnce) => ({
    symbolPropagationLiveSetPop,
    symbolPropagationIncomingDepsOnce,
  })),
);

// Runs `fn` in a describe block with the given feature flags set.
function describeWithFlags(
  title: string,
  flags: (typeof FLAG_STATES)[number],
  fn: () => void,
) {
  describe(`${title} (${JSON.stringify(flags)})`, () => {
    beforeEach(() => {
      setFeatureFlags({...DEFAULT_FEATURE_FLAGS, ...flags});
    });

    afterEach(() => {
      setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
    });

    fn();
  });
}

for (let flags of FLAG_STATES) {
  describeWithFlags('SymbolPropagation', flags, () =>
    symbolPropagationTests(
      flags.symbolPropagationLiveSetPop,
      flags.symbolPropagationIncomingDepsOnce,
    ),
  );
}

describe('createSetPopper', () => {
  // The old way to pop the first entry of a Set.
  function setPop<T>(set: Set<T>): T {
    let v = nullthrows(set.values().next().value);
    set.delete(v);
    return v;
  }

  it('pops entries in insertion order, including entries added while popping', () => {
    let set = new Set([1, 2, 3]);
    let pop = createSetPopper(set);
    assert.equal(pop(), 1);
    set.add(4);
    set.add(1);
    set.delete(3);
    assert.deepEqual([pop(), pop(), pop()], [2, 4, 1]);
    assert.equal(set.size, 0);
  });

  it('keeps popping after the set was drained and refilled', () => {
    let set = new Set([1]);
    let pop = createSetPopper(set);
    assert.equal(pop(), 1);
    assert.throws(() => pop());
    set.add(2);
    set.add(1);
    assert.deepEqual([pop(), pop()], [2, 1]);
    assert.throws(() => pop());
  });

  it('pops the same sequence as values().next() on random scripts', () => {
    let seed = 7;
    let random = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };

    for (let script = 0; script < 300; script++) {
      let domain = [4, 32, 1000][script % 3];
      let initial = Array.from({length: random(domain)}, () => random(domain));
      let expected = new Set(initial);
      let actual = new Set(initial);
      let pop = createSetPopper(actual);
      let expectedPops: Array<number> = [];
      let actualPops: Array<number> = [];

      for (let step = 0; step < 400; step++) {
        let op = random(10);
        if (op < 4) {
          let v = random(domain);
          expected.add(v);
          actual.add(v);
        } else if (op < 5) {
          let v = random(domain);
          expected.delete(v);
          actual.delete(v);
        } else if (op < 9) {
          if (expected.size > 0) {
            expectedPops.push(setPop(expected));
            actualPops.push(pop());
          }
        } else {
          while (expected.size > 0) {
            expectedPops.push(setPop(expected));
            actualPops.push(pop());
          }
        }
      }

      assert.deepEqual(actualPops, expectedPops);
      assert.deepEqual([...actual], [...expected]);
    }
  });
});

type AssetSpec = [
  FilePath,
  Array<[symbol, {local: symbol}]> | null | undefined,
  boolean,
];
type DependencySpec = [
  FilePath,
  FilePath,
  Array<[symbol, {local: symbol; isWeak: boolean}]> | null | undefined,
];

// Deterministic PRNG so that every run builds the same graphs.
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A random graph with shared assets (several parents), reexports, namespace
// imports, cleared symbols, missing symbols and cycles.
function randomGraphSpec(seed: number): {
  assets: Array<AssetSpec>;
  dependencies: Array<DependencySpec>;
} {
  let random = mulberry32(seed);
  let count = 4 + Math.floor(random() * 10);
  let names = ['index'];
  for (let i = 1; i < count; i++) names.push('m' + i);

  let assetSymbols: Array<Array<[symbol, {local: symbol}]> | null> = names.map(
    (name, i) => {
      if (i === 0) return [];
      if (random() < 0.1) return null;
      let exports: Array<[symbol, {local: symbol}]> = [];
      let exportCount = Math.floor(random() * 4);
      for (let j = 0; j < exportCount; j++) {
        exports.push(['e' + j, {local: `${name}$e${j}`}]);
      }
      if (random() < 0.3) exports.push(['default', {local: `${name}$default`}]);
      return exports;
    },
  );

  let edges = new Set<string>();
  let edgeList: Array<[number, number]> = [];
  let addEdge = (from: number, to: number) => {
    let key = from + ':' + to;
    if (from === to || edges.has(key)) return;
    edges.add(key);
    edgeList.push([from, to]);
  };
  for (let to = 1; to < count; to++) {
    // At least one parent, so that every asset is reachable from the entry.
    addEdge(Math.floor(random() * to), to);
    let extra = Math.floor(random() * 3);
    for (let k = 0; k < extra; k++) {
      let from = Math.floor(random() * count);
      addEdge(from, to);
    }
  }

  let dependencies: Array<DependencySpec> = edgeList.map(([from, to]) => {
    let fromPath = '/' + names[from] + '.js';
    let toPath = '/' + names[to] + '.js';
    if (random() < 0.1) return [fromPath, toPath, null];
    let symbols: Array<[symbol, {local: symbol; isWeak: boolean}]> = [];
    for (let [exported] of assetSymbols[to] ?? []) {
      if (random() < 0.5) continue;
      let local = `${names[from]}$${names[to]}$${exported}`;
      let isWeak = random() < 0.5;
      symbols.push([exported, {local, isWeak}]);
      let sourceSymbols = assetSymbols[from];
      if (isWeak && from !== 0 && sourceSymbols && random() < 0.5) {
        sourceSymbols.push([`re_${names[to]}_${exported}`, {local}]);
      }
    }
    if (random() < 0.1) {
      symbols.push([
        '*',
        {local: `${names[from]}$${names[to]}$ns`, isWeak: false},
      ]);
    }
    if (random() < 0.05) {
      symbols.push([
        'missing',
        {local: `${names[from]}$missing`, isWeak: false},
      ]);
    }
    return [fromPath, toPath, symbols];
  });

  let assets: Array<AssetSpec> = names.map((name, i) => [
    '/' + name + '.js',
    assetSymbols[i],
    i === 0 || random() < 0.3,
  ]);
  return {assets, dependencies};
}

// Everything symbol propagation writes, in the order packagers iterate it.
function dumpSymbolState(
  graph: AssetGraph,
  errors: Map<NodeId, Array<Diagnostic>>,
): string {
  let nodes: Array<unknown> = [];
  for (let node of graph.nodes) {
    if (node?.type === 'asset') {
      nodes.push([
        'asset',
        fromProjectPathUnix(node.value.filePath),
        [...node.usedSymbols],
        node.value.symbols ? [...node.value.symbols.keys()] : null,
      ]);
    } else if (node?.type === 'dependency') {
      nodes.push([
        'dependency',
        node.value.sourcePath ?? null,
        node.value.specifier,
        [...node.usedSymbolsDown],
        [...node.usedSymbolsUp].map(([s, resolved]: [any, any]) => [
          s,
          resolved ? [resolved.asset, resolved.symbol ?? null] : null,
        ]),
        node.excluded,
      ]);
    }
  }
  let errorList = [...errors].map(([nodeId, diagnostics]: [any, any]) => [
    nodeId,
    diagnostics.map((d: Diagnostic) => d.message),
  ]);
  return JSON.stringify([nodes, errorList]);
}

for (let flags of FLAG_STATES) {
  describeWithFlags('propagateSymbols output', flags, () => {
    // Digests of the full symbol state after propagating over random graphs. They
    // pin the exact data and iteration order that packagers read.
    it('is unchanged for random graphs', () => {
      let digests = [];
      for (let seed = 1; seed <= 40; seed++) {
        let {assets, dependencies} = randomGraphSpec(seed);
        let {graph, changedAssets} = createAssetGraph(assets, dependencies);
        let errors = propagateSymbols({
          options: DEFAULT_OPTIONS,
          assetGraph: graph,
          changedAssetsPropagation: new Set(changedAssets.keys()),
          assetGroupsWithRemovedParents: new Set(),
          previousErrors: undefined,
        });
        digests.push(
          createHash('sha256')
            .update(dumpSymbolState(graph, errors))
            .digest('hex')
            .slice(0, 12),
        );
      }
      assert.deepEqual(digests, EXPECTED_RANDOM_GRAPH_DIGESTS);
    });
  });
}

// prettier-ignore
const EXPECTED_RANDOM_GRAPH_DIGESTS: Array<string> = [
  '4f0b52a4dfba', '64156e91fe67', 'be12077710cd', '9619044ca084', '9ebcd984176c',
  'dd692d12bd6f', '2088ba56e825', '9a64a8e4b74e', '1aba7e4c38fe', 'ccf2fe05d2e7',
  '11a4b94d977a', '6ae1bcc1c6b4', 'e4462fca735b', '0ed4dd02d020', '02f9e6f449d4',
  'eb3dc5c01153', '6a279131bc08', '47f6f0f5bc25', '15808f5ddf84', '90a5dd2539df',
  '225b92aa006c', '7345712ed881', '6b8fd553ff6c', 'd363847c5f7e', '712968da7ced',
  '9ad0cb92d2b0', '5116c8c96f79', '627e4f8d2b2d', 'da575b6d8553', '6108e2f13141',
  '6a7f981a2af7', '9d9d20c490aa', 'b5cc371e32c2', '77ed0fcda34d', 'ce62e9d69377',
  '4c80a44d398e', 'a0ac029edf54', '37f346a1a607', '517cf5c4c452', '1732d5bb9233',
];
