import assert from 'assert';
import nullthrows from 'nullthrows';
import {ContentGraph} from '@atlaspack/graph';
import BundleGraph, {bundleGraphEdgeTypes} from '../src/BundleGraph';
import type {BundleGraphEdgeType} from '../src/BundleGraph';
import type {Asset, Bundle, BundleGraphNode, Dependency} from '../src/types';
import {Priority, SpecifierType} from '../src/types';
import {createEnvironment} from '../src/Environment';
import {fromEnvironmentId} from '../src/EnvironmentManager';
import {getBundleGroupId} from '../src/utils';
import {DEFAULT_ENV, DEFAULT_TARGETS} from './test-utils';
import AssetGraph, {nodeFromAssetGroup} from '../src/AssetGraph';
import {createAsset as _createAsset, AssetOptions} from '../src/assetUtils';
import {createDependency as _createDependency} from '../src/Dependency';
import {toProjectPath} from '../src/projectPath';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';

function createAsset(opts: AssetOptions) {
  return _createAsset('/', opts);
}

function createDependency(opts: any) {
  return _createDependency('/', opts);
}

const id1 = '0123456789abcdef0123456789abcdef';
const id2 = '9876543210fedcba9876543210fedcba';

describe('BundleGraph', () => {
  it('assigns publicIds to assets', () => {
    let bundleGraph = BundleGraph.fromAssetGraph(
      createMockAssetGraph([id1, id2]),
      false,
    );
    assert.deepEqual(
      getAssets(bundleGraph).map((a: any) => bundleGraph.getAssetPublicId(a)),
      ['296TI', '4DGUq'],
    );
  });

  it('uses a longer publicId if there is a collision', () => {
    let bundleGraph = BundleGraph.fromAssetGraph(
      createMockAssetGraph([id1, id1.slice(0, 16) + '7' + id1.slice(17)]),
      false,
    );
    assert.deepEqual(
      getAssets(bundleGraph).map((a: any) => bundleGraph.getAssetPublicId(a)),
      ['296TI', '296TII'],
    );
  });

  for (let referencedAssetsByBundle of [false, true]) {
    describe(`getReferencedAssets (referencedAssetsByBundle: ${referencedAssetsByBundle})`, () => {
      beforeEach(() => {
        setFeatureFlags({...DEFAULT_FEATURE_FLAGS, referencedAssetsByBundle});
      });

      afterEach(() => {
        setFeatureFlags(DEFAULT_FEATURE_FLAGS);
      });

      it('uses the implementation selected by the flag', () => {
        let g = new TestBundleGraphBuilder();
        let x = g.asset('x');
        let depX = g.dependency('dep-x', x);
        let a = g.bundle('a', {assets: [x]});
        let b = g.bundle('b', {dependencies: [depX]});
        g.group('a', [a]);
        g.childGroup(a, 'b', [b]);
        let bundleGraph: any = g.build();
        let calls: Array<string> = [];
        for (let name of [
          '_getReferencedAssetsByBundle',
          '_getReferencedAssetsByScan',
        ]) {
          let original = bundleGraph[name];
          bundleGraph[name] = (...args: any) => {
            calls.push(name);
            return original.apply(bundleGraph, args);
          };
        }
        assert.deepEqual(ids(bundleGraph.getReferencedAssets(a)), ['x']);
        assert.deepEqual(calls, [
          referencedAssetsByBundle
            ? '_getReferencedAssetsByBundle'
            : '_getReferencedAssetsByScan',
        ]);
      });

      it('finds assets whose dependency is in a reachable bundle of the same type and context', () => {
        // a (js) -> group -> c (css) -> group -> b (js): b has the dependency on x but not x.
        let g = new TestBundleGraphBuilder();
        let x = g.asset('x');
        let y = g.asset('y');
        let depX = g.dependency('dep-x', x);
        let depY = g.dependency('dep-y', y);
        let a = g.bundle('a', {assets: [x, y]});
        let c = g.bundle('c', {type: 'css'});
        let b = g.bundle('b', {dependencies: [depX]});
        let w = g.bundle('w', {
          dependencies: [depY],
          env: g.workerEnv,
        });
        g.group('a', [a]);
        g.childGroup(a, 'c', [c, w]);
        g.childGroup(c, 'b', [b]);

        let bundleGraph = g.build();
        assert.deepEqual(ids(bundleGraph.getReferencedAssets(a)), ['x']);
        assert.deepEqual(ids(referenceGetReferencedAssets(bundleGraph, a)), [
          'x',
        ]);
      });

      it('does not count a bundle that also contains the asset', () => {
        let g = new TestBundleGraphBuilder();
        let x = g.asset('x');
        let depX = g.dependency('dep-x', x);
        let a = g.bundle('a', {assets: [x]});
        let b = g.bundle('b', {dependencies: [depX]});
        g.group('a', [a]);
        g.childGroup(a, 'b', [b]);
        assert.deepEqual(ids(g.build().getReferencedAssets(a)), ['x']);

        let h = new TestBundleGraphBuilder();
        let x2 = h.asset('x');
        let depX2 = h.dependency('dep-x', x2);
        let a2 = h.bundle('a', {assets: [x2], targetIndex: 0});
        // Same asset in a bundle of another target, so the fast check does not apply.
        let b2 = h.bundle('b', {
          assets: [x2],
          dependencies: [depX2],
          targetIndex: 1,
        });
        h.group('a', [a2]);
        h.childGroup(a2, 'b', [b2]);
        assert.deepEqual(ids(h.build().getReferencedAssets(a2)), []);
      });

      it('matches the bundle-by-bundle scan on random bundle graphs', () => {
        let expensiveHits = 0;
        let expensiveMisses = 0;
        for (let seed = 1; seed <= 400; seed++) {
          let {bundleGraph, bundles} = createRandomBundleGraph(seed);
          for (let bundle of bundles) {
            let expected = referenceGetReferencedAssets(bundleGraph, bundle);
            let actual = bundleGraph.getReferencedAssets(bundle);
            assert.deepEqual(
              ids(actual),
              ids(expected),
              `seed ${seed}, bundle ${bundle.id}`,
            );

            bundleGraph.traverseAssets(bundle, (asset) => {
              if (
                bundleGraph.isAssetReferencedFastCheck(bundle, asset) == null
              ) {
                if (actual.has(asset)) {
                  expensiveHits++;
                } else {
                  expensiveMisses++;
                }
              }
            });
          }
        }
        // The graphs exercise both outcomes of the expensive check.
        assert(expensiveHits > 100, `expensive hits: ${expensiveHits}`);
        assert(expensiveMisses > 100, `expensive misses: ${expensiveMisses}`);
      });
    });
  }
});

function getAssets(bundleGraph: any) {
  let assets: Array<any> = [];
  bundleGraph.traverse((node: any) => {
    if (node.type === 'asset') {
      assets.push(node.value);
    }
  });
  return assets;
}

const stats = {size: 0, time: 0} as const;
function createMockAssetGraph(ids: [string, string]) {
  let graph = new AssetGraph();
  graph.setRootConnections({entries: [toProjectPath('/', '/index')]});

  graph.resolveEntry(
    toProjectPath('/', '/index'),
    [
      {
        filePath: toProjectPath('/', '/path/to/index/src/main.js'),
        packagePath: toProjectPath('/', '/path/to/index'),
      },
    ],
    '1',
  );
  graph.resolveTargets(
    {
      filePath: toProjectPath('/', '/path/to/index/src/main.js'),
      packagePath: toProjectPath('/', '/path/to/index'),
    },
    DEFAULT_TARGETS,
    '2',
  );

  let dep = createDependency({
    specifier: 'path/to/index/src/main.js',
    specifierType: 'url',
    env: DEFAULT_ENV,
    target: DEFAULT_TARGETS[0],
  });
  let sourcePath = '/index.js';
  let filePath = toProjectPath('/', sourcePath);
  let req = {filePath, env: DEFAULT_ENV};
  graph.resolveDependency(dep, nodeFromAssetGroup(req).value, '3');

  let dep1 = createDependency({
    specifier: 'dependent-asset-1',
    specifierType: 'esm',
    env: DEFAULT_ENV,
    sourcePath,
  });

  let assets = [
    createAsset({
      id: ids[0],
      code: null,
      filePath,
      type: 'js',
      isSource: true,
      stats,
      dependencies: new Map([['dep1', dep1]]),
      env: DEFAULT_ENV,
    }),
    createAsset({
      id: ids[1],
      code: null,
      filePath,
      type: 'js',
      isSource: true,
      stats,
      dependencies: new Map([['dep1', dep1]]),
      env: DEFAULT_ENV,
    }),
  ];
  graph.resolveAssetGroup(req, assets, '4');

  return graph;
}

function ids(assets: Set<Asset>): Array<string> {
  return [...assets].map((asset) => asset.id).sort();
}

const TEST_TARGETS = [
  {...DEFAULT_TARGETS[0], name: 'a', distDir: toProjectPath('/', '/dist-a')},
  {...DEFAULT_TARGETS[0], name: 'b', distDir: toProjectPath('/', '/dist-b')},
];

/**
 * Builds a BundleGraph directly from nodes and edges, with only the fields
 * that getReferencedAssets reads.
 */
class TestBundleGraphBuilder {
  graph: ContentGraph<BundleGraphNode, BundleGraphEdgeType> =
    new ContentGraph();
  browserEnv = createEnvironment({context: 'browser'});
  workerEnv = createEnvironment({context: 'web-worker'});

  asset(id: string): Asset {
    let asset: any = {id};
    this.graph.addNodeByContentKey(asset.id, {
      id: asset.id,
      type: 'asset',
      value: asset,
    } as any);
    return asset;
  }

  // A dependency that resolves to `asset`.
  dependency(
    id: string,
    asset: Asset,
    opts: {
      priority?: number;
      specifierType?: number;
      references?: boolean;
    } = {},
  ): Dependency {
    let dependency: any = {
      id: 'dependency:' + id,
      priority: opts.priority ?? Priority.sync,
      specifierType: opts.specifierType ?? SpecifierType.esm,
    };
    let nodeId = this.graph.addNodeByContentKey(dependency.id, {
      id: dependency.id,
      type: 'dependency',
      value: dependency,
    } as any);
    let assetNodeId = this.graph.getNodeIdByContentKey(asset.id);
    this.graph.addEdge(nodeId, assetNodeId);
    if (opts.references) {
      this.graph.addEdge(nodeId, assetNodeId, bundleGraphEdgeTypes.references);
    }
    return dependency;
  }

  // An asset -> dependency edge: `dependency` is imported by `asset`.
  imports(asset: Asset, dependency: Dependency) {
    this.graph.addEdge(
      this.graph.getNodeIdByContentKey(asset.id),
      this.graph.getNodeIdByContentKey(dependency.id),
    );
  }

  bundle(
    id: string,
    opts: {
      type?: string;
      env?: any;
      targetIndex?: number;
      assets?: Array<Asset>;
      dependencies?: Array<Dependency>;
    } = {},
  ): Bundle {
    let bundle: any = {
      id: 'bundle:' + id,
      type: opts.type ?? 'js',
      env: opts.env ?? this.browserEnv,
      target: TEST_TARGETS[opts.targetIndex ?? 0],
      bundleBehavior: null,
      entryAssetIds: [],
    };
    let nodeId = this.graph.addNodeByContentKey(bundle.id, {
      id: bundle.id,
      type: 'bundle',
      value: bundle,
    } as any);
    for (let asset of opts.assets ?? []) {
      let assetNodeId = this.graph.getNodeIdByContentKey(asset.id);
      this.graph.addEdge(nodeId, assetNodeId);
      this.graph.addEdge(nodeId, assetNodeId, bundleGraphEdgeTypes.contains);
    }
    for (let dependency of opts.dependencies ?? []) {
      this.contains(bundle, dependency);
    }
    return bundle;
  }

  contains(bundle: Bundle, node: Asset | Dependency) {
    this.graph.addEdge(
      this.graph.getNodeIdByContentKey(bundle.id),
      this.graph.getNodeIdByContentKey(node.id),
      bundleGraphEdgeTypes.contains,
    );
  }

  group(id: string, bundles: Array<Bundle>): number {
    let bundleGroup = {target: TEST_TARGETS[0], entryAssetId: 'group:' + id};
    let groupId = getBundleGroupId(bundleGroup as any);
    let nodeId = this.graph.addNodeByContentKey(groupId, {
      id: groupId,
      type: 'bundle_group',
      value: bundleGroup,
    } as any);
    for (let bundle of bundles) {
      this.graph.addEdge(
        nodeId,
        this.graph.getNodeIdByContentKey(bundle.id),
        bundleGraphEdgeTypes.bundle,
      );
    }
    return nodeId;
  }

  // A bundle group loaded by `parent`.
  childGroup(parent: Bundle, id: string, bundles: Array<Bundle>) {
    let groupNodeId = this.group(id, bundles);
    this.graph.addEdge(
      this.graph.getNodeIdByContentKey(parent.id),
      groupNodeId,
      bundleGraphEdgeTypes.bundle,
    );
  }

  references(from: Bundle, to: Bundle) {
    this.graph.addEdge(
      this.graph.getNodeIdByContentKey(from.id),
      this.graph.getNodeIdByContentKey(to.id),
      bundleGraphEdgeTypes.references,
    );
  }

  build(): BundleGraph {
    return new BundleGraph({
      graph: this.graph,
      publicIdByAssetId: new Map(),
      assetPublicIds: new Set(),
      bundleContentHashes: new Map(),
      conditions: new Map(),
    });
  }
}

// Mulberry32: a small seeded PRNG so failures are reproducible by seed.
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createRandomBundleGraph(seed: number): {
  bundleGraph: BundleGraph;
  bundles: Array<Bundle>;
} {
  let random = createRandom(seed);
  let int = (min: number, max: number) =>
    min + Math.floor(random() * (max - min + 1));
  let pick = <T>(items: Array<T>): T => items[int(0, items.length - 1)];
  let g = new TestBundleGraphBuilder();

  let assets = Array.from({length: int(3, 24)}, (_, i) => g.asset(String(i)));
  let dependencies = Array.from({length: int(3, 30)}, (_, i) => {
    let asyncDependency = random() < 0.1;
    let dependency = g.dependency(String(i), pick(assets), {
      priority: asyncDependency
        ? pick([Priority.lazy, Priority.conditional])
        : pick([Priority.sync, Priority.parallel]),
      specifierType: random() < 0.2 ? SpecifierType.url : SpecifierType.esm,
      references: random() < 0.3,
    });
    if (random() < 0.8) {
      g.imports(pick(assets), dependency);
    }
    return dependency;
  });

  let bundles = Array.from({length: int(2, 14)}, (_, i) =>
    g.bundle(String(i), {
      type: random() < 0.75 ? 'js' : 'css',
      env: random() < 0.8 ? g.browserEnv : g.workerEnv,
      targetIndex: random() < 0.85 ? 0 : 1,
      assets: assets.filter(() => random() < 0.25),
    }),
  );
  for (let bundle of bundles) {
    for (let dependency of dependencies) {
      if (random() < 0.3) {
        g.contains(bundle, dependency);
      }
    }
  }

  let groupCount = int(1, 6);
  for (let i = 0; i < groupCount; i++) {
    let members = bundles.filter(() => random() < 0.3);
    if (members.length === 0) {
      members = [pick(bundles)];
    }
    if (i === 0 || random() < 0.2) {
      g.group(String(i), members);
    } else {
      g.childGroup(pick(bundles), String(i), members);
    }
  }
  for (let from of bundles) {
    for (let to of bundles) {
      if (from !== to && random() < 0.08) {
        g.references(from, to);
      }
    }
  }

  return {bundleGraph: g.build(), bundles};
}

// The previous getReferencedAssets: scans every reachable bundle and tests
// every pending asset against it. Kept as the reference for the result.
function referenceGetReferencedAssets(
  bundleGraph: BundleGraph,
  bundle: Bundle,
): Set<Asset> {
  let graph = bundleGraph._graph;
  let referencedAssets = new Set<Asset>();
  let assetDependenciesMap = new Map<Asset, Array<Dependency>>();

  bundleGraph.traverseAssets(bundle, (asset) => {
    if (bundleGraph.isAssetReferencedFastCheck(bundle, asset) === true) {
      referencedAssets.add(asset);
      return;
    }
    let dependencies = graph
      .getNodeIdsConnectedTo(nullthrows(graph.getNodeIdByContentKey(asset.id)))
      .map((id) => nullthrows(graph.getNode(id)))
      .filter((node) => node.type === 'dependency')
      .map((node: any) => node.value);
    if (dependencies.length > 0) {
      assetDependenciesMap.set(asset, dependencies);
    }
  });

  let siblingBundles = new Set(
    bundleGraph
      .getBundleGroupsContainingBundle(bundle)
      .flatMap((bundleGroup) =>
        bundleGraph.getBundlesInBundleGroup(bundleGroup, {includeInline: true}),
      ),
  );
  let visitedBundles: Set<Bundle> = new Set();
  for (let referencer of siblingBundles) {
    bundleGraph.traverseBundles((descendant, _, actions) => {
      if (descendant.id === bundle.id) {
        return;
      }
      if (visitedBundles.has(descendant)) {
        actions.skipChildren();
        return;
      }
      visitedBundles.add(descendant);
      if (
        descendant.type !== bundle.type ||
        fromEnvironmentId(descendant.env).context !==
          fromEnvironmentId(bundle.env).context
      ) {
        return;
      }
      for (let [asset, dependencies] of assetDependenciesMap) {
        if (
          !referencedAssets.has(asset) &&
          !bundleGraph.bundleHasAsset(descendant, asset) &&
          dependencies.some((dependency) =>
            bundleGraph.bundleHasDependency(descendant, dependency),
          )
        ) {
          referencedAssets.add(asset);
        }
      }
    }, referencer);
  }

  return referencedAssets;
}
