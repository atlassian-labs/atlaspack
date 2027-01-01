import assert from 'assert';
import BundleGraph, {bundleGraphEdgeTypes} from '../src/BundleGraph';
import {ContentGraph} from '@atlaspack/graph';
import {Hash, hashString} from '@atlaspack/rust';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';
import {DEFAULT_ENV, DEFAULT_OPTIONS, DEFAULT_TARGETS} from './test-utils';
import PublicBundleGraph from '../src/public/BundleGraph';
import {
  Bundle as PublicBundle,
  bundleToInternalBundle,
} from '../src/public/Bundle';
import {getPublicDependency} from '../src/public/Dependency';
import {bundleGroupToInternalBundleGroup} from '../src/public/BundleGroup';
import {assetToAssetValue} from '../src/public/Asset';
import {Priority} from '../src/types';
import {getBundleGroupId} from '../src/utils';
import AssetGraph, {nodeFromAssetGroup} from '../src/AssetGraph';
import {createAsset as _createAsset, AssetOptions} from '../src/assetUtils';
import {createDependency as _createDependency} from '../src/Dependency';
import {toProjectPath} from '../src/projectPath';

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

  describe('getContentHash', () => {
    [false, true].forEach((bundleGraphHashFast) => {
      describe(`bundleGraphHashFast ${String(bundleGraphHashFast)}`, () => {
        beforeEach(() => {
          setFeatureFlags({...DEFAULT_FEATURE_FLAGS, bundleGraphHashFast});
        });

        afterEach(() => {
          setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
        });

        it('uses the fast walk only when the flag is on', () => {
          let g = new ContentGraphBuilder();
          let bundle = g.bundle('b', []);
          let a1 = g.asset('a1', 'h1');
          g.edge(bundle, a1);
          g.edge(bundle, a1, bundleGraphEdgeTypes.contains);
          let bundleGraph = g.build();

          assert.equal(
            bundleGraph.getContentHash(g.bundles[0]),
            hashString('p1:a1:h1'),
          );
          assert.equal(
            bundleGraph._contentHashEpoch,
            bundleGraphHashFast ? 1 : 0,
          );
        });

        it('hashes contained assets in entry order, then depth-first', () => {
          let g = new ContentGraphBuilder();
          let [a1, a2, a3, a4, a5, a6, a7] = [1, 2, 3, 4, 5, 6, 7].map((i) =>
            g.asset(`a${i}`, i === 1 ? null : `h${i}`),
          );
          let [d1, d2, d3, d4, d5] = [1, 2, 3, 4, 5].map((i) =>
            g.dependency(`d${i}`),
          );
          let bundle = g.bundle('b', ['a2', 'a1']);
          g.edge(bundle, a1);
          g.edge(bundle, a3);
          g.edge(bundle, a2);
          g.edge(a1, d1);
          g.edge(d1, a4);
          g.edge(a2, d2);
          g.edge(a2, d5);
          g.edge(d2, a4);
          g.edge(a4, d3);
          g.edge(d3, a5);
          g.edge(a5, d4);
          g.edge(d4, a6);
          g.edge(d5, a7);
          for (let node of [a1, a2, a3, a4, a6, a7, d1, d2, d3, d4]) {
            g.edge(bundle, node, bundleGraphEdgeTypes.contains);
          }

          let bundleGraph = g.build();
          let parts = ['p2:a2:h2', 'p4:a4:h4', 'p1:a1:', 'p3:a3:h3'];
          let streamed = new Hash();
          for (let part of parts) {
            streamed.writeString(part);
          }
          let expected = streamed.finish();

          assert.equal(hashString(parts.join('')), expected);
          assert.equal(bundleGraph.getContentHash(g.bundles[0]), expected);
          assert.equal(stockContentHash(bundleGraph, g.bundles[0]), expected);
        });

        it('matches the traverseAssets definition on random graphs', () => {
          let random = mulberry32(0x5eed);
          for (let round = 0; round < 300; round++) {
            let g = randomGraph(random, round % 3 === 0 ? 3 : 30);
            let bundleGraph = g.build();
            let check = () => {
              for (let bundle of g.bundles) {
                assert.equal(
                  bundleGraph.getContentHash(bundle),
                  stockContentHash(bundleGraph, bundle),
                  `round ${round}, bundle ${bundle.id}`,
                );
              }
            };
            check();

            // Grow the graph after the scratch arrays were sized, then hash again.
            extendRandomGraph(random, g, 20);
            bundleGraph._bundleContentHashes.clear();
            check();
          }
        });

        it('returns the cached hash until it is invalidated', () => {
          let g = new ContentGraphBuilder();
          let bundle = g.bundle('b', []);
          let a1 = g.asset('a1', 'h1');
          g.edge(bundle, a1);
          g.edge(bundle, a1, bundleGraphEdgeTypes.contains);
          let bundleGraph = g.build();

          let first = bundleGraph.getContentHash(g.bundles[0]);
          g.asset('a2', 'h2');
          g.edge(bundle, g.graph.getNodeIdByContentKey('a2'));
          g.edge(
            bundle,
            g.graph.getNodeIdByContentKey('a2'),
            bundleGraphEdgeTypes.contains,
          );
          assert.equal(bundleGraph.getContentHash(g.bundles[0]), first);

          bundleGraph._bundleContentHashes.delete('b');
          assert.equal(
            hashString('p1:a1:h1p2:a2:h2'),
            bundleGraph.getContentHash(g.bundles[0]),
          );
        });
      });
    });
  });
});

describe('BundleGraph bundleGraphDependencyLookupCuts', () => {
  afterEach(() => {
    setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
  });

  // Runs the same addAssetToBundle calls on the same graph with the flag off and
  // on, and compares the raw adjacency list buffers.
  it('addAssetToBundle adds the same edges in the same order', () => {
    for (let seed = 1; seed <= 100; seed++) {
      let results = [false, true].map((bundleGraphDependencyLookupCuts) => {
        setFeatureFlags({
          ...DEFAULT_FEATURE_FLAGS,
          bundleGraphDependencyLookupCuts,
        });
        let random = mulberry32(seed);
        let g = lookupGraph(random, 10 + seed);
        let bundleGraph = g.build();
        let assets = g.assets.map((id) => g.graph.getNode(id).value);
        for (let i = 0; i < assets.length * 3; i++) {
          let asset = assets[Math.floor(random() * assets.length)];
          let bundle = g.bundles[Math.floor(random() * g.bundles.length)];
          bundleGraph.addAssetToBundle(asset, bundle);
        }
        let {nodes, edges} = bundleGraph._graph.serialize();
        return {
          nodes: Array.from(new Uint32Array(nodes)),
          edges: Array.from(new Uint32Array(edges)),
          allEdges: [...bundleGraph._graph.getAllEdges()],
        };
      });
      assert.deepEqual(results[1], results[0], `seed ${seed}`);
    }
  });

  // With the memo set, the public lookups must give the stock answers for every
  // (bundle, dependency) pair, including repeated pairs.
  it('memoised runtime lookups match the stock lookups', () => {
    setFeatureFlags({
      ...DEFAULT_FEATURE_FLAGS,
      bundleGraphDependencyLookupCuts: true,
    });
    for (let seed = 1; seed <= 100; seed++) {
      let random = mulberry32(seed);
      let g = lookupGraph(random, 10 + seed);
      let bundleGraph = g.build();
      let publicGraph = new PublicBundleGraph(
        bundleGraph,
        PublicBundle.get.bind(PublicBundle),
        DEFAULT_OPTIONS,
      );
      let bundles = g.bundles.map((b) =>
        PublicBundle.get(b, bundleGraph, DEFAULT_OPTIONS),
      );
      let dependencies = g.dependencies.map((id) =>
        getPublicDependency(g.graph.getNode(id).value, DEFAULT_OPTIONS),
      );
      let pairs = [];
      for (let i = 0; i < 2; i++) {
        for (let bundle of bundles) {
          for (let dependency of dependencies) {
            pairs.push([bundle, dependency]);
          }
        }
      }
      let answer = ([bundle, dependency]: [any, any]) => {
        let referenced = publicGraph.getReferencedBundle(dependency, bundle);
        let resolved = publicGraph.resolveAsyncDependency(dependency, bundle);
        return [
          referenced == null ? referenced : bundleToInternalBundle(referenced),
          resolved == null
            ? resolved
            : resolved.type === 'bundle_group'
              ? bundleGroupToInternalBundleGroup(resolved.value)
              : assetToAssetValue(resolved.value),
        ];
      };

      let stock = pairs.map(answer);
      bundleGraph._runtimeLookupMemo = {
        referencedBundles: new Map(),
        syncResolutions: new Map(),
      };
      let memoised = pairs.map(answer);
      let memo = bundleGraph._runtimeLookupMemo;
      bundleGraph._runtimeLookupMemo = null;

      assert.equal(memoised.length, stock.length);
      for (let i = 0; i < stock.length; i++) {
        assert.strictEqual(memoised[i][0], stock[i][0], `seed ${seed} #${i}`);
        assert.strictEqual(memoised[i][1], stock[i][1], `seed ${seed} #${i}`);
      }
      assert(memo.referencedBundles.size > 0);
      for (let dependency of memo.syncResolutions.keys()) {
        assert.equal(
          (dependency as any).priority,
          'sync',
          'only sync dependencies are cached',
        );
      }
    }
  });
});

// Assets, sync and async dependencies, bundle groups, bundles of two types with
// references, and internalized async dependencies.
function lookupGraph(random: () => number, size: number): ContentGraphBuilder {
  let g = new ContentGraphBuilder();
  let pick = (list: Array<number>) => list[Math.floor(random() * list.length)];
  let priorities = [
    Priority.sync,
    Priority.sync,
    Priority.lazy,
    Priority.parallel,
  ];
  let groups: Array<number> = [];
  for (let i = 0; i < size; i++) {
    g.asset(`a${i}`, `h${i}`);
  }
  for (let i = 0; i < size * 2; i++) {
    let id = `d${i}`;
    g.dependencies.push(
      g.graph.addNodeByContentKey(id, {
        id,
        type: 'dependency',
        value: {id, priority: pick(priorities), specifierType: 0},
      }),
    );
  }
  for (let i = 0; i < Math.max(2, size / 3); i++) {
    let value = {
      id: `b${i}`,
      type: random() < 0.7 ? 'js' : 'css',
      entryAssetIds: [g.graph.getNode(pick(g.assets)).id],
      bundleBehavior: null,
    };
    g.bundles.push(value);
    g.graph.addNodeByContentKey(value.id, {
      id: value.id,
      type: 'bundle',
      value,
    });
  }
  let bundleNodes = g.bundles.map((b) => g.graph.getNodeIdByContentKey(b.id));
  for (let i = 0; i < Math.max(1, size / 4); i++) {
    let entryAssetId =
      random() < 0.7
        ? pick(g.bundles.map((b) => b.entryAssetIds[0]))
        : g.graph.getNode(pick(g.assets)).id;
    let value = {target: {name: 't'}, entryAssetId};
    let id = getBundleGroupId(value as any);
    if (!g.graph.hasContentKey(id)) {
      groups.push(
        g.graph.addNodeByContentKey(id, {id, type: 'bundle_group', value}),
      );
    }
  }
  for (let asset of g.assets) {
    for (let i = 0; i < 3; i++) {
      g.edge(asset, pick(g.dependencies));
    }
  }
  for (let dependency of g.dependencies) {
    let r = random();
    g.edge(dependency, pick(g.assets));
    if (r < 0.3 && groups.length) {
      g.edge(dependency, pick(groups));
    } else if (r < 0.45) {
      g.edge(dependency, pick(bundleNodes), bundleGraphEdgeTypes.references);
      if (random() < 0.5) {
        g.edge(dependency, pick(bundleNodes), bundleGraphEdgeTypes.references);
      }
    }
    // An internalized dependency references at most one asset.
    if (
      g.graph.getNode(dependency).value.priority !== Priority.sync &&
      r >= 0.45 &&
      random() < 0.3
    ) {
      g.edge(
        pick(bundleNodes),
        dependency,
        bundleGraphEdgeTypes.internal_async,
      );
      if (random() < 0.5) {
        g.edge(dependency, pick(g.assets), bundleGraphEdgeTypes.references);
      }
    }
  }
  for (let group of groups) {
    for (let i = 0; i < 2; i++) {
      g.edge(group, pick(bundleNodes), bundleGraphEdgeTypes.bundle);
    }
  }
  for (let i = 0; i < bundleNodes.length; i++) {
    g.edge(
      pick(bundleNodes),
      pick(bundleNodes),
      bundleGraphEdgeTypes.references,
    );
  }
  return g;
}

// The content hash as defined by traverseAssets: one streamed part per asset.
function stockContentHash(bundleGraph: BundleGraph, bundle: any): string {
  let hash = new Hash();
  bundleGraph.traverseAssets(bundle, (asset) => {
    hash.writeString(
      [bundleGraph.getAssetPublicId(asset), asset.id, asset.outputHash].join(
        ':',
      ),
    );
  });
  return hash.finish();
}

class ContentGraphBuilder {
  graph: ContentGraph<any, number> = new ContentGraph();
  publicIdByAssetId: Map<string, string> = new Map();
  bundles: Array<any> = [];
  assets: Array<number> = [];
  dependencies: Array<number> = [];
  others: Array<number> = [];

  asset(id: string, outputHash: string | null | undefined): number {
    this.publicIdByAssetId.set(id, 'p' + id.slice(1));
    let nodeId = this.graph.addNodeByContentKey(id, {
      id,
      type: 'asset',
      value: {id, outputHash},
    });
    this.assets.push(nodeId);
    return nodeId;
  }

  dependency(id: string): number {
    let nodeId = this.graph.addNodeByContentKey(id, {
      id,
      type: 'dependency',
      value: {id},
    });
    this.dependencies.push(nodeId);
    return nodeId;
  }

  bundleGroup(id: string): number {
    let nodeId = this.graph.addNodeByContentKey(id, {
      id,
      type: 'bundle_group',
      value: {},
    });
    this.others.push(nodeId);
    return nodeId;
  }

  bundle(id: string, entryAssetIds: Array<string>): number {
    let value = {id, entryAssetIds};
    this.bundles.push(value);
    return this.graph.addNodeByContentKey(id, {id, type: 'bundle', value});
  }

  edge(from: number, to: number, type: number = bundleGraphEdgeTypes.null) {
    this.graph.addEdge(from, to, type);
  }

  build(): BundleGraph {
    return new BundleGraph({
      graph: this.graph,
      publicIdByAssetId: this.publicIdByAssetId,
      assetPublicIds: new Set(this.publicIdByAssetId.values()),
      bundleContentHashes: new Map(),
      conditions: new Map(),
    });
  }
}

function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomGraph(random: () => number, size: number): ContentGraphBuilder {
  let g = new ContentGraphBuilder();
  extendRandomGraph(random, g, size);
  return g;
}

// Adds assets, dependencies, bundle groups and bundles, with edges that may form
// cycles and may point back at nodes added earlier.
function extendRandomGraph(
  random: () => number,
  g: ContentGraphBuilder,
  size: number,
) {
  let pick = (list: Array<number>) => list[Math.floor(random() * list.length)];
  let start = g.assets.length;
  for (let i = 0; i < size; i++) {
    let r = random();
    let n = start + i;
    g.asset(`a${n}`, r < 0.1 ? null : r < 0.2 ? undefined : `h${n}`);
    g.dependency(`d${n}`);
    if (random() < 0.2) {
      g.bundleGroup(`g${n}`);
    }
  }
  for (let i = 0; i < size * 2; i++) {
    g.edge(pick(g.assets), pick(g.dependencies));
    let target = random() < 0.1 && g.others.length ? g.others : g.assets;
    g.edge(pick(g.dependencies), pick(target));
    if (g.others.length) {
      g.edge(pick(g.others), pick(g.assets));
    }
  }
  for (let i = 0; i < Math.max(1, size / 6); i++) {
    let bundle = g.bundle(`b${g.bundles.length}`, []);
    let entryAssetIds = g.bundles[g.bundles.length - 1].entryAssetIds;
    let roots = Math.floor(random() * 5);
    for (let j = 0; j < roots; j++) {
      let asset = pick(g.assets);
      g.edge(bundle, asset);
      if (random() < 0.6) {
        entryAssetIds.push(g.graph.getNode(asset).id);
      }
    }
    if (random() < 0.2) {
      entryAssetIds.push('not-in-graph');
    }
    for (let node of [...g.assets, ...g.dependencies, ...g.others]) {
      if (random() < 0.6) {
        g.edge(bundle, node, bundleGraphEdgeTypes.contains);
      }
    }
  }
}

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
