import assert from 'assert';
import sinon from 'sinon';
import type {TraversalActions} from '@atlaspack/types-internal';
import {DEFAULT_FEATURE_FLAGS, setFeatureFlags} from '@atlaspack/feature-flags';

import Graph from '../src/Graph';
import {toNodeId, NodeId} from '../src/types';

describe('Graph', () => {
  it('constructor should initialize an empty graph', () => {
    let graph = new Graph();
    assert.deepEqual(graph.nodes, []);
    assert.deepEqual([...graph.getAllEdges()], []);
  });

  it('addNode should add a node to the graph', () => {
    let graph = new Graph();
    let node: Record<string, any> = {};
    let id = graph.addNode(node);
    assert.equal(graph.getNode(id), node);
  });

  it('errors when traversing a graph with no root', () => {
    let graph = new Graph();

    assert.throws(() => {
      graph.traverse(() => {});
    }, /A start node is required to traverse/);
  });

  it("errors when traversing a graph with a startNode that doesn't belong", () => {
    let graph = new Graph();

    assert.throws(() => {
      graph.traverse(() => {}, toNodeId(-1));
    }, /Does not have node/);
  });

  it("errors when adding an edge to a node that doesn't exist", () => {
    let graph = new Graph();
    let node = graph.addNode({});
    assert.throws(() => {
      graph.addEdge(node, toNodeId(-1));
    }, /"to" node '-1' not found/);
  });

  it("errors when adding an edge from a node that doesn't exist", () => {
    let graph = new Graph();
    let node = graph.addNode({});
    assert.throws(() => {
      graph.addEdge(toNodeId(-1), node);
    }, /"from" node '-1' not found/);
  });

  it('hasNode should return a boolean based on whether the node exists in the graph', () => {
    let graph = new Graph();
    let node = graph.addNode({});
    assert(graph.hasNode(node));
    assert(!graph.hasNode(toNodeId(-1)));
  });

  it('addEdge should add an edge to the graph', () => {
    let graph = new Graph();
    let nodeA = graph.addNode('a');
    let nodeB = graph.addNode('b');
    graph.addEdge(nodeA, nodeB);
    assert(graph.hasEdge(nodeA, nodeB));
  });

  it('isOrphanedNode should return true or false if the node is orphaned or not', () => {
    let graph = new Graph();
    let rootNode = graph.addNode('root');
    graph.setRootNodeId(rootNode);

    let nodeA = graph.addNode('a');
    let nodeB = graph.addNode('b');
    let nodeC = graph.addNode('c');
    graph.addEdge(rootNode, nodeB);
    graph.addEdge(nodeB, nodeC, 1);
    assert(graph.isOrphanedNode(nodeA));
    assert(!graph.isOrphanedNode(nodeB));
    assert(!graph.isOrphanedNode(nodeC));
  });

  it("removeEdge should throw if the edge doesn't exist", () => {
    let graph = new Graph();
    let nodeA = graph.addNode('a');
    let nodeB = graph.addNode('b');

    assert.throws(() => {
      graph.removeEdge(nodeA, nodeB);
    }, /Edge from 0 to 1 not found!/);
  });

  it('removeEdge should prune the graph at that edge', () => {
    //         a
    //        / \
    //       b - d
    //      /
    //     c
    let graph = new Graph();
    let nodeA = graph.addNode('a');
    graph.setRootNodeId(nodeA);
    let nodeB = graph.addNode('b');
    let nodeC = graph.addNode('c');
    let nodeD = graph.addNode('d');
    graph.addEdge(nodeA, nodeB);
    graph.addEdge(nodeA, nodeD);
    graph.addEdge(nodeB, nodeC);
    graph.addEdge(nodeB, nodeD);

    graph.removeEdge(nodeA, nodeB);
    assert(graph.hasNode(nodeA));
    assert(graph.hasNode(nodeD));
    assert(!graph.hasNode(nodeB));
    assert(!graph.hasNode(nodeC));
    assert.deepEqual(
      [...graph.getAllEdges()],
      [{from: nodeA, to: nodeD, type: 1}],
    );
  });

  it('removing a node recursively deletes orphaned nodes', () => {
    // before:
    //       a
    //      / \
    //     b   c
    //    / \    \
    //   d   e    f
    //  /
    // g
    //

    // after:
    //      a
    //       \
    //        c
    //         \
    //          f

    let graph = new Graph();
    let nodeA = graph.addNode('a');
    graph.setRootNodeId(nodeA);
    let nodeB = graph.addNode('b');
    let nodeC = graph.addNode('c');
    let nodeD = graph.addNode('d');
    let nodeE = graph.addNode('e');
    let nodeF = graph.addNode('f');
    let nodeG = graph.addNode('g');

    graph.addEdge(nodeA, nodeB);
    graph.addEdge(nodeA, nodeC);
    graph.addEdge(nodeB, nodeD);
    graph.addEdge(nodeB, nodeE);
    graph.addEdge(nodeC, nodeF);
    graph.addEdge(nodeD, nodeG);

    graph.removeNode(nodeB);

    assert.deepEqual(graph.nodes.filter(Boolean), ['a', 'c', 'f']);
    assert.deepEqual(Array.from(graph.getAllEdges()), [
      {from: nodeA, to: nodeC, type: 1},
      {from: nodeC, to: nodeF, type: 1},
    ]);
  });

  it('removing a node recursively deletes orphaned nodes if there is no path to the root', () => {
    // before:
    //       a
    //      / \
    //     b   c
    //    / \    \
    // |-d   e    f
    // |/
    // g
    //

    // after:
    //      a
    //       \
    //        c
    //         \
    //          f

    let graph = new Graph();
    let nodeA = graph.addNode('a');
    let nodeB = graph.addNode('b');
    let nodeC = graph.addNode('c');
    let nodeD = graph.addNode('d');
    let nodeE = graph.addNode('e');
    let nodeF = graph.addNode('f');
    let nodeG = graph.addNode('g');
    graph.setRootNodeId(nodeA);

    graph.addEdge(nodeA, nodeB);
    graph.addEdge(nodeA, nodeC);
    graph.addEdge(nodeB, nodeD);
    graph.addEdge(nodeG, nodeD);
    graph.addEdge(nodeB, nodeE);
    graph.addEdge(nodeC, nodeF);
    graph.addEdge(nodeD, nodeG);

    graph.removeNode(nodeB);

    assert.deepEqual(graph.nodes.filter(Boolean), ['a', 'c', 'f']);
    assert.deepEqual(Array.from(graph.getAllEdges()), [
      {from: nodeA, to: nodeC, type: 1},
      {from: nodeC, to: nodeF, type: 1},
    ]);
  });

  it('removing an edge to a node that cycles does not remove it if there is a path to the root', () => {
    //        a
    //        |
    //        b <----
    //       / \    |
    //      c   d   |
    //       \ /    |
    //        e -----
    let graph = new Graph();
    let nodeA = graph.addNode('a');
    let nodeB = graph.addNode('b');
    let nodeC = graph.addNode('c');
    let nodeD = graph.addNode('d');
    let nodeE = graph.addNode('e');
    graph.setRootNodeId(nodeA);

    graph.addEdge(nodeA, nodeB);
    graph.addEdge(nodeB, nodeC);
    graph.addEdge(nodeB, nodeD);
    graph.addEdge(nodeC, nodeE);
    graph.addEdge(nodeD, nodeE);
    graph.addEdge(nodeE, nodeB);

    const getNodeIds = () => [...graph.nodes.keys()];
    let nodesBefore = getNodeIds();

    graph.removeEdge(nodeC, nodeE);

    assert.deepEqual(nodesBefore, getNodeIds());
    assert.deepEqual(Array.from(graph.getAllEdges()), [
      {from: nodeA, to: nodeB, type: 1},
      {from: nodeB, to: nodeC, type: 1},
      {from: nodeB, to: nodeD, type: 1},
      {from: nodeD, to: nodeE, type: 1},
      {from: nodeE, to: nodeB, type: 1},
    ]);
  });

  it('removing a node with only one inbound edge does not cause it to be removed as an orphan', () => {
    let graph = new Graph();

    let nodeA = graph.addNode('a');
    let nodeB = graph.addNode('b');
    graph.setRootNodeId(nodeA);

    graph.addEdge(nodeA, nodeB);

    let spy = sinon.spy(graph, 'removeNode');
    try {
      graph.removeNode(nodeB);

      assert(spy.calledOnceWithExactly(nodeB));
    } finally {
      spy.restore();
    }
  });

  describe('replaceNodeIdsConnectedTo', () => {
    it("errors if replaceNodeIdsConnectedTo is called with a node that doesn't belong", () => {
      let graph = new Graph();
      assert.throws(() => {
        graph.replaceNodeIdsConnectedTo(toNodeId(-1), []);
      }, /Does not have node/);
    });

    it("replaceNodeIdsConnectedTo should update a node's downstream nodes", () => {
      let graph = new Graph();
      let nodeA = graph.addNode('a');
      graph.setRootNodeId(nodeA);
      let nodeB = graph.addNode('b');
      let nodeC = graph.addNode('c');
      graph.addEdge(nodeA, nodeB);
      graph.addEdge(nodeA, nodeC);

      let nodeD = graph.addNode('d');
      graph.replaceNodeIdsConnectedTo(nodeA, [nodeB, nodeD]);

      assert(graph.hasNode(nodeA));
      assert(graph.hasNode(nodeB));
      assert(!graph.hasNode(nodeC)); // orphan removed
      assert(graph.hasNode(nodeD));
      assert.deepEqual(Array.from(graph.getAllEdges()), [
        {from: nodeA, to: nodeB, type: 1},
        {from: nodeA, to: nodeD, type: 1},
      ]);
    });

    it('replaceNodeIdsConnectedTo does not remove orphan nodes if flag is false', () => {
      let graph = new Graph();
      let nodeA = graph.addNode('a');
      graph.setRootNodeId(nodeA);
      let nodeB = graph.addNode('b');
      let nodeC = graph.addNode('c');
      graph.addEdge(nodeA, nodeB);
      graph.addEdge(nodeA, nodeC);

      let nodeD = graph.addNode('d');
      graph.replaceNodeIdsConnectedTo(
        nodeA,
        [nodeB, nodeD],
        () => true,
        1,
        false,
      );

      assert(graph.hasNode(nodeA));
      assert(graph.hasNode(nodeB));
      assert(graph.hasNode(nodeC)); // orphan kept
      assert(graph.hasNode(nodeD));
      assert.deepEqual(Array.from(graph.getAllEdges()), [
        {from: nodeA, to: nodeB, type: 1},
        {from: nodeA, to: nodeD, type: 1},
      ]);
    });
  });

  it('traverses along edge types if a filter is given', () => {
    let graph = new Graph();
    let nodeA = graph.addNode('a');
    let nodeB = graph.addNode('b');
    let nodeC = graph.addNode('c');
    let nodeD = graph.addNode('d');

    graph.addEdge(nodeA, nodeB, 2);
    graph.addEdge(nodeA, nodeD);
    graph.addEdge(nodeB, nodeC);
    graph.addEdge(nodeB, nodeD, 2);

    graph.setRootNodeId(nodeA);

    let visited: Array<any> = [];
    graph.traverse(
      (nodeId: any) => {
        visited.push(nodeId);
      },
      null, // use root as startNode
      2,
    );

    assert.deepEqual(visited, [nodeA, nodeB, nodeD]);
  });

  it('correctly removes non-tree subgraphs', () => {
    let graph = new Graph();
    let nodeRoot = graph.addNode('root');
    let node1 = graph.addNode('1');
    let node2 = graph.addNode('2');
    let node3 = graph.addNode('3');

    graph.addEdge(nodeRoot, node1);
    graph.addEdge(node1, node2);
    graph.addEdge(node1, node3);
    graph.addEdge(node2, node3);

    graph.setRootNodeId(nodeRoot);

    graph.removeNode(node1);

    assert.deepEqual(graph.nodes.filter(Boolean), ['root']);
    assert.deepStrictEqual(Array.from(graph.getAllEdges()), []);
  });

  describe('dfs(...)', () => {
    it(`throws if the graph is empty`, () => {
      const graph = new Graph();
      const visit = sinon.stub();
      const getChildren = sinon.stub();
      assert.throws(() => {
        graph.dfs({
          visit,
          startNodeId: 0,
          getChildren,
        });
      }, /Does not have node 0/);
    });

    it(`visits a single node`, () => {
      const graph = new Graph();
      graph.addNode('root');
      const visit = sinon.stub();
      const getChildren = () => [];
      graph.dfs({
        visit,
        startNodeId: 0,
        getChildren,
      });

      assert(visit.calledOnce);
    });

    it(`visits all connected nodes in DFS order`, () => {
      const graph = new Graph();
      graph.addNode('0');
      graph.addNode('1');
      graph.addNode('2');
      graph.addNode('3');
      graph.addNode('disconnected-1');
      graph.addNode('disconnected-2');
      graph.addEdge(0, 1);
      graph.addEdge(0, 2);
      graph.addEdge(1, 3);
      graph.addEdge(2, 3);

      const order: Array<any> = [];
      const visit = (node: NodeId) => {
        order.push(node);
      };
      const getChildren = (node: NodeId) => graph.getNodeIdsConnectedFrom(node);
      graph.dfs({
        visit,
        startNodeId: 0,
        getChildren,
      });

      assert.deepEqual(order, [0, 1, 3, 2]);
    });

    describe(`actions tests`, () => {
      it(`skips children if skip is called on a node`, () => {
        const graph = new Graph();
        graph.addNode('0');
        graph.addNode('1');
        graph.addNode('2');
        graph.addNode('3');
        graph.addNode('disconnected-1');
        graph.addNode('disconnected-2');
        graph.addEdge(0, 1);
        graph.addEdge(1, 2);
        graph.addEdge(0, 3);

        const order: Array<any> = [];
        const visit = (
          node: NodeId,
          context: unknown | null,
          actions: TraversalActions,
        ) => {
          if (node === 1) actions.skipChildren();
          order.push(node);
        };
        const getChildren = (node: NodeId) =>
          graph.getNodeIdsConnectedFrom(node);
        graph.dfs({
          visit,
          startNodeId: 0,
          getChildren,
        });

        assert.deepEqual(order, [0, 1, 3]);
      });

      it(`stops the traversal if stop is called`, () => {
        const graph = new Graph();
        graph.addNode('0');
        graph.addNode('1');
        graph.addNode('2');
        graph.addNode('3');
        graph.addNode('disconnected-1');
        graph.addNode('disconnected-2');
        graph.addEdge(0, 1);
        graph.addEdge(1, 2);
        graph.addEdge(1, 3);
        graph.addEdge(0, 2);
        graph.addEdge(2, 3);

        const order: Array<any> = [];
        const visit = (
          node: NodeId,
          context: unknown | null,
          actions: TraversalActions,
        ) => {
          order.push(node);
          if (node === 1) {
            actions.stop();
            return 'result';
          }
          return 'other';
        };
        const getChildren = (node: NodeId) =>
          graph.getNodeIdsConnectedFrom(node);
        const result = graph.dfs({
          visit,
          startNodeId: 0,
          getChildren,
        });

        assert.deepEqual(order, [0, 1]);
        assert.equal(result, 'result');
      });
    });

    describe(`context tests`, () => {
      it(`passes the context between visitors`, () => {
        const graph = new Graph();
        graph.addNode('0');
        graph.addNode('1');
        graph.addNode('2');
        graph.addNode('3');
        graph.addNode('disconnected-1');
        graph.addNode('disconnected-2');
        graph.addEdge(0, 1);
        graph.addEdge(1, 2);
        graph.addEdge(1, 3);
        graph.addEdge(0, 2);
        graph.addEdge(2, 3);

        const contexts: Array<any> = [];
        const visit = (node: NodeId, context: unknown | null) => {
          contexts.push([node, context]);
          return `node-${node}-created-context`;
        };
        const getChildren = (node: NodeId) =>
          graph.getNodeIdsConnectedFrom(node);
        const result = graph.dfs({
          visit,
          startNodeId: 0,
          getChildren,
        });

        assert.deepEqual(
          contexts.map((values: any) =>
            values.map((v: any) => (v != null ? v : undefined)),
          ),
          [
            [0, undefined],
            [1, 'node-0-created-context'],
            [2, 'node-1-created-context'],
            [3, 'node-2-created-context'],
          ],
        );
        assert.equal(result, undefined);
      });
    });

    describe(`exit visitor tests`, () => {
      it(`calls the exit visitor`, () => {
        const graph = new Graph();
        graph.addNode('0');
        graph.addNode('1');
        graph.addNode('2');
        graph.addNode('3');
        graph.addNode('disconnected-1');
        graph.addNode('disconnected-2');
        graph.addEdge(0, 1);
        graph.addEdge(1, 2);
        graph.addEdge(1, 3);
        graph.addEdge(0, 2);

        const contexts: Array<any> = [];
        const visit = (node: NodeId, context: unknown | null) => {
          contexts.push([node, context]);
          return `node-${node}-created-context`;
        };
        const visitExit = (node: NodeId, context: unknown | null) => {
          contexts.push(['exit', node, context]);
          return `node-exit-${node}-created-context`;
        };
        const getChildren = (node: NodeId) =>
          graph.getNodeIdsConnectedFrom(node);
        const result = graph.dfs({
          visit: {
            enter: visit,
            exit: visitExit,
          },
          startNodeId: 0,
          getChildren,
        });

        assert.deepEqual(
          contexts.map((values: any) =>
            values.map((v: any) => (v != null ? v : undefined)),
          ),
          [
            [0, undefined],
            [1, 'node-0-created-context'],
            [2, 'node-1-created-context'],
            ['exit', 2, 'node-2-created-context'],
            [3, 'node-1-created-context'],
            ['exit', 3, 'node-3-created-context'],
            ['exit', 1, 'node-1-created-context'],
            ['exit', 0, 'node-0-created-context'],
          ],
        );
        assert.equal(result, undefined);
      });
    });
  });

  describe('forEachNodeConnectedTo', () => {
    it('calls the callback for each node connected to the given node', () => {
      const graph = new Graph();
      const a = graph.addNode('0');
      const b = graph.addNode('1');
      const c = graph.addNode('2');
      const d = graph.addNode('3');
      graph.addNode('disconnected-1');
      graph.addNode('disconnected-2');
      graph.addEdge(a, b);
      graph.addEdge(b, c);
      graph.addEdge(b, d);
      graph.addEdge(a, c);
      graph.addEdge(c, d);

      const order: Array<any> = [];
      graph.forEachNodeIdConnectedTo(d, (node: any) => {
        order.push(node);
      });

      assert.deepEqual(order, [b, c]);
    });
  });

  describe('forEachNodeConnectedFrom', () => {
    it('calls the callback for each node connected from the given node', () => {
      const graph = new Graph();
      const a = graph.addNode('0');
      const b = graph.addNode('1');
      const c = graph.addNode('2');
      const d = graph.addNode('3');
      graph.addNode('disconnected-1');
      graph.addNode('disconnected-2');
      graph.addEdge(a, b);
      graph.addEdge(b, c);
      graph.addEdge(b, d);
      graph.addEdge(a, c);
      graph.addEdge(c, d);

      const order: Array<any> = [];
      graph.forEachNodeIdConnectedFrom(a, (node: any) => {
        order.push(node);
      });

      assert.deepEqual(order, [c, b]);
    });
  });

  const VISITED_FLAG_STATES = [
    {graphReuseVisitedSets: false, graphVisitedTouchedClear: false},
    {graphReuseVisitedSets: false, graphVisitedTouchedClear: true},
    {graphReuseVisitedSets: true, graphVisitedTouchedClear: false},
    {graphReuseVisitedSets: true, graphVisitedTouchedClear: true},
  ];
  for (const flags of VISITED_FLAG_STATES) {
    const {graphReuseVisitedSets, graphVisitedTouchedClear} = flags;
    describe(`nested traversals (graphReuseVisitedSets: ${String(
      graphReuseVisitedSets,
    )}, graphVisitedTouchedClear: ${String(graphVisitedTouchedClear)})`, () => {
      beforeEach(() => {
        setFeatureFlags({...DEFAULT_FEATURE_FLAGS, ...flags});
      });

      afterEach(() => {
        setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
      });

      it('reads the flag', () => {
        const graph = new Graph<string>();
        graph.setRootNodeId(graph.addNode('a'));
        graph.traverse(() => {});
        const touched = graphReuseVisitedSets && graphVisitedTouchedClear;
        assert.equal(
          graph._visitedPool != null,
          graphReuseVisitedSets && !touched,
        );
        assert.equal(graph._visitedTouchedPool != null, touched);
        assert.equal(graph._visited != null, !graphReuseVisitedSets);
      });

      // Deterministic PRNG so failures are reproducible.
      function makeRandom(seed: number): () => number {
        let state = seed >>> 0;
        return () => {
          state = (state + 0x6d2b79f5) >>> 0;
          let t = state;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      function makeRandomGraph(random: () => number): Graph<string, 1 | 2> {
        const graph = new Graph<string, 1 | 2>();
        const count = 2 + Math.floor(random() * 40);
        for (let i = 0; i < count; i++) {
          graph.addNode(String(i));
        }
        const edges = Math.floor(random() * count * 3);
        for (let i = 0; i < edges; i++) {
          const from = toNodeId(Math.floor(random() * count));
          const to = toNodeId(Math.floor(random() * count));
          const type = random() < 0.7 ? 1 : 2;
          if (!graph.hasEdge(from, to, type)) {
            graph.addEdge(from, to, type);
          }
        }
        // Removed nodes leave holes that every traversal must skip.
        if (count > 4 && random() < 0.5) {
          graph.removeNode(toNodeId(count - 1), false);
        }
        graph.setRootNodeId(toNodeId(0));
        return graph;
      }

      type Kind =
        | 'dfs'
        | 'dfsExit'
        | 'dfsFast'
        | 'postOrderDfsFast'
        | 'traverseAncestors';
      const KINDS: Array<Kind> = [
        'dfs',
        'dfsExit',
        'dfsFast',
        'postOrderDfsFast',
        'traverseAncestors',
      ];

      type Plan = {
        kind: Kind;
        start: NodeId;
        // Visit index -> action taken at that visit.
        stopAt: number;
        skipAt: number;
        // Visit index -> nested traversal started from inside that visit.
        nested: Map<number, Plan>;
      };

      function makePlan(
        graph: Graph<string, 1 | 2>,
        random: () => number,
        depth: number,
      ): Plan {
        const ids = graph.nodes
          .map((node, id) => (node == null ? -1 : id))
          .filter((id) => id >= 0);
        const kind = KINDS[Math.floor(random() * KINDS.length)];
        const nested = new Map();
        if (depth > 0) {
          for (let i = 0; i < 6; i++) {
            if (random() < 0.5) {
              nested.set(
                Math.floor(random() * 10),
                makePlan(graph, random, depth - 1),
              );
            }
          }
        }
        return {
          kind,
          start: toNodeId(ids[Math.floor(random() * ids.length)]),
          stopAt: random() < 0.3 ? Math.floor(random() * 10) : -1,
          // skipChildren is not allowed in a post-order traversal.
          skipAt:
            kind !== 'postOrderDfsFast' && random() < 0.3
              ? Math.floor(random() * 10)
              : -1,
          nested,
        };
      }

      // Runs `plan` and returns the visit log of this traversal only. When
      // `runNested` is true the nested plans run inside the visitor and their logs
      // are collected into `nestedLogs`.
      function run(
        graph: Graph<string, 1 | 2>,
        plan: Plan,
        runNested: boolean,
        nestedLogs: Array<Array<unknown>>,
      ): Array<unknown> {
        const log: Array<unknown> = [];
        let index = 0;
        const enter = (
          nodeId: NodeId,
          context: unknown,
          actions: TraversalActions,
        ) => {
          const i = index++;
          log.push(['enter', nodeId, context]);
          const child = plan.nested.get(i);
          if (runNested && child) {
            nestedLogs.push(run(graph, child, true, nestedLogs));
          }
          if (i === plan.skipAt) actions.skipChildren();
          if (i === plan.stopAt) actions.stop();
          return `ctx-${nodeId}`;
        };

        let result;
        switch (plan.kind) {
          case 'dfs':
            result = graph.dfs({
              visit: enter,
              startNodeId: plan.start,
              getChildren: (nodeId) => graph.getNodeIdsConnectedFrom(nodeId, 1),
            });
            break;
          case 'dfsExit':
            result = graph.dfs({
              visit: {
                enter,
                exit: (nodeId: NodeId, context: unknown) => {
                  log.push(['exit', nodeId, context]);
                },
              },
              startNodeId: plan.start,
              getChildren: (nodeId) =>
                graph.getNodeIdsConnectedFrom(nodeId, [1, 2]),
            });
            break;
          case 'dfsFast':
            result = graph.dfsFast(enter, plan.start);
            break;
          case 'postOrderDfsFast':
            graph.postOrderDfsFast(enter, plan.start);
            break;
          case 'traverseAncestors':
            result = graph.traverseAncestors(plan.start, enter, 1);
            break;
        }
        log.push(['result', result]);
        return log;
      }

      // Logs of every traversal in `plan`, each run on its own, in the order a
      // nested run reports them: a nested traversal when it finishes, the
      // outermost last.
      function runStandalone(
        graph: Graph<string, 1 | 2>,
        plan: Plan,
        out: Array<Array<unknown>>,
      ) {
        const log = run(graph, {...plan, nested: new Map()}, false, []);
        const enters = log.filter(
          (entry) => (entry as Array<unknown>)[0] === 'enter',
        ).length;
        for (let i = 0; i < enters; i++) {
          const child = plan.nested.get(i);
          if (child) runStandalone(graph, child, out);
        }
        out.push(log);
      }

      it('visit order of each traversal does not depend on nesting', () => {
        let nestedRuns = 0;
        for (let seed = 1; seed <= 500; seed++) {
          const random = makeRandom(seed);
          const graph = makeRandomGraph(random);
          const plan = makePlan(graph, random, 3);

          const expected: Array<Array<unknown>> = [];
          runStandalone(graph, plan, expected);

          const actual: Array<Array<unknown>> = [];
          actual.push(run(graph, plan, true, actual));
          nestedRuns += actual.length - 1;

          assert.deepEqual(actual, expected, `seed ${seed}`);
        }
        // The random plans must actually exercise nesting.
        assert(nestedRuns > 500, `only ${nestedRuns} nested traversals ran`);
      });

      it('visits in the same order as with every visited-set flag off', () => {
        for (let seed = 1; seed <= 300; seed++) {
          const random = makeRandom(seed);
          const graph = makeRandomGraph(random);
          const plans = [];
          for (let i = 0; i < 4; i++) {
            plans.push(makePlan(graph, random, 3));
          }

          // Several plans on one graph, so later traversals take sets that
          // earlier ones filled.
          const actual: Array<Array<unknown>> = [];
          for (const plan of plans) {
            actual.push(run(graph, plan, true, actual));
          }

          setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
          const fresh = new Graph<string, 1 | 2>({
            nodes: graph.nodes.slice(),
            adjacencyList: graph.adjacencyList,
            rootNodeId: graph.rootNodeId,
          });
          const expected: Array<Array<unknown>> = [];
          for (const plan of plans) {
            expected.push(run(fresh, plan, true, expected));
          }
          setFeatureFlags({...DEFAULT_FEATURE_FLAGS, ...flags});

          assert.deepEqual(actual, expected, `seed ${seed}`);
        }
      });

      it('visits in the same order as with every flag off on a large sparse graph', () => {
        // Large enough that short traversals clear a reused set word by word.
        const random = makeRandom(42);
        const graph = new Graph<string, 1 | 2>();
        const count = 20000;
        for (let i = 0; i < count; i++) {
          graph.addNode(String(i));
        }
        for (let i = 0; i < count * 1.5; i++) {
          const from = toNodeId(Math.floor(random() * count));
          const to = toNodeId(Math.floor(random() * count));
          const type = random() < 0.7 ? 1 : 2;
          if (!graph.hasEdge(from, to, type)) {
            graph.addEdge(from, to, type);
          }
        }
        graph.setRootNodeId(toNodeId(0));
        // Stop early in most traversals, so they stay short.
        const shorten = (plan: Plan) => {
          if (random() < 0.9) plan.stopAt = Math.floor(random() * 30);
          plan.nested.forEach(shorten);
        };
        const plans = [];
        for (let i = 0; i < 300; i++) {
          const plan = makePlan(graph, random, 2);
          shorten(plan);
          plans.push(plan);
        }

        const actual: Array<Array<unknown>> = [];
        for (const plan of plans) {
          actual.push(run(graph, plan, true, actual));
        }

        setFeatureFlags({...DEFAULT_FEATURE_FLAGS});
        const fresh = new Graph<string, 1 | 2>({
          nodes: graph.nodes.slice(),
          adjacencyList: graph.adjacencyList,
          rootNodeId: graph.rootNodeId,
        });
        const expected: Array<Array<unknown>> = [];
        for (const plan of plans) {
          expected.push(run(fresh, plan, true, expected));
        }
        setFeatureFlags({...DEFAULT_FEATURE_FLAGS, ...flags});

        assert.deepEqual(actual, expected);
      });

      it('clears a reused set after a large and a small traversal', () => {
        // A chain long enough that the touched list overflows into a full
        // fill, then short traversals that must not see stale bits.
        const graph = new Graph<string>();
        const ids: Array<NodeId> = [];
        for (let i = 0; i < 2000; i++) {
          ids.push(graph.addNode(String(i)));
          if (i > 0) graph.addEdge(ids[i - 1], ids[i]);
        }
        graph.setRootNodeId(ids[0]);
        for (let round = 0; round < 3; round++) {
          let all = 0;
          graph.traverse(() => {
            all++;
          });
          assert.equal(all, 2000);
          for (let start = 1990; start < 2000; start++) {
            const seen: Array<NodeId> = [];
            graph.traverse((n: NodeId) => {
              seen.push(n);
            }, ids[start]);
            assert.deepEqual(seen, ids.slice(start));
          }
        }
      });

      it('gives a nested traversal a cleared set', () => {
        const graph = new Graph<string>();
        const a = graph.addNode('a');
        const b = graph.addNode('b');
        const c = graph.addNode('c');
        graph.addEdge(a, b);
        graph.addEdge(b, c);
        graph.setRootNodeId(a);

        // Leave a populated set in the pool, then nest twice.
        graph.traverse(() => {});
        const inner: Array<NodeId> = [];
        graph.traverse((nodeId: NodeId) => {
          if (nodeId === c) {
            graph.traverse((n: NodeId) => {
              inner.push(n);
            }, a);
          }
        });
        assert.deepEqual(inner, [a, b, c]);
      });

      it('uses a larger set after the graph grows', () => {
        const graph = new Graph<string>();
        let prev = graph.addNode('0');
        graph.setRootNodeId(prev);
        graph.traverse(() => {});
        for (let i = 1; i < 100; i++) {
          const next = graph.addNode(String(i));
          graph.addEdge(prev, next);
          prev = next;
        }

        const visited: Array<NodeId> = [];
        graph.traverse((nodeId: NodeId) => {
          visited.push(nodeId);
        });
        assert.equal(visited.length, 100);
      });

      it('keeps working after a visitor throws', () => {
        const graph = new Graph<string>();
        const a = graph.addNode('a');
        const b = graph.addNode('b');
        graph.addEdge(a, b);
        graph.setRootNodeId(a);

        assert.throws(() => {
          graph.traverse((nodeId: NodeId) => {
            graph.traverse(() => {
              throw new Error('boom');
            }, nodeId);
          });
        }, /boom/);

        const visited: Array<NodeId> = [];
        graph.traverse((nodeId: NodeId) => {
          visited.push(nodeId);
          graph.traverse(() => {}, nodeId);
        });
        assert.deepEqual(visited, [a, b]);
      });
    });
  }
});
