import type {ContentKey, NodeId} from '@atlaspack/graph';
import type {Meta, Symbol} from '@atlaspack/types';
import type {Diagnostic} from '@atlaspack/diagnostic';
import type {
  AssetNode,
  DependencyNode,
  InternalSourceLocation,
  AtlaspackOptions,
} from './types';
import {default as AssetGraph} from './AssetGraph';

import invariant from 'assert';
import nullthrows from 'nullthrows';
import {setEqual} from '@atlaspack/utils';
import logger from '@atlaspack/logger';
import {md, convertSourceLocationToHighlight} from '@atlaspack/diagnostic';
import {instrument} from '@atlaspack/logger';
import {getFeatureFlag} from '@atlaspack/feature-flags';
import {BundleBehavior, Priority, SpecifierType} from './types';
import {fromProjectPathRelative, fromProjectPath} from './projectPath';

export function propagateSymbols({
  options,
  assetGraph,
  changedAssetsPropagation,
  assetGroupsWithRemovedParents,
  previousErrors,
}: {
  options: AtlaspackOptions;
  assetGraph: AssetGraph;
  changedAssetsPropagation: Set<string>;
  assetGroupsWithRemovedParents: Set<NodeId>;
  previousErrors?: Map<NodeId, Array<Diagnostic>> | null | undefined;
}): Map<NodeId, Array<Diagnostic>> {
  return instrument('propagateSymbols', () => {
    let changedAssets = new Set(
      [...changedAssetsPropagation].map((id) =>
        assetGraph.getNodeIdByContentKey(id),
      ),
    );

    // To reorder once at the end
    let changedDeps = new Set<DependencyNode>();

    // For the down traversal, the nodes with `usedSymbolsDownDirty = true` are exactly
    // `changedAssetsPropagation` (= asset and therefore potentially dependencies changed) or the
    // asset children of `assetGroupsWithRemovedParents` (= fewer incoming dependencies causing less
    // used symbols).
    //
    // The up traversal has to consider all nodes that changed in the down traversal
    // (`useSymbolsUpDirtyDown = true`) which are listed in `changedDepsUsedSymbolsUpDirtyDown`
    // (more or less requested symbols) and in `changedAssetsPropagation` (changing an asset might
    // change exports).

    // The dependencies that changed in the down traversal causing an update in the up traversal.
    let changedDepsUsedSymbolsUpDirtyDown = new Set<ContentKey>();

    // Propagate the requested symbols down from the root to the leaves
    propagateSymbolsDown(
      assetGraph,
      changedAssets,
      assetGroupsWithRemovedParents,
      (assetNode, incomingDeps, outgoingDeps) => {
        if (
          assetNode.value.meta.emptyFileStarReexport &&
          incomingDeps.every((d) => d.value.specifierType === SpecifierType.esm)
        ) {
          assetNode.value.symbols?.delete('*');
        }

        // exportSymbol -> identifier
        let assetSymbols:
          | ReadonlyMap<
              Symbol,
              {
                local: Symbol;
                loc: InternalSourceLocation | null | undefined;
                meta?: Meta | null | undefined;
              }
            >
          | null
          | undefined = assetNode.value.symbols;
        // identifier -> exportSymbol
        let assetSymbolsInverse;
        if (assetSymbols) {
          assetSymbolsInverse = new Map<Symbol, Set<Symbol>>();
          for (let [s, {local}] of assetSymbols) {
            let set = assetSymbolsInverse.get(local);

            if (!set) {
              set = new Set();
              assetSymbolsInverse.set(local, set);
            }
            set.add(s);
          }
        }
        let hasNamespaceOutgoingDeps = outgoingDeps.some(
          (d) =>
            d.value.symbols?.get('*')?.local === '*' ||
            d.value.meta?.hasExportStar,
        );

        // 1) Determine what the incomingDeps requests from the asset
        // ----------------------------------------------------------

        let isEntry = false;
        let addAll = false;

        // Used symbols that are exported or reexported (symbol will be removed again later) by asset.
        assetNode.usedSymbols = new Set();

        // Symbols that have to be namespace reexported by outgoingDeps.
        let namespaceReexportedSymbols = new Set<Symbol>();

        if (incomingDeps.length === 0) {
          // Root in the runtimes Graph
          assetNode.usedSymbols.add('*');
          namespaceReexportedSymbols.add('*');
        } else {
          for (let incomingDep of incomingDeps) {
            if (
              incomingDep.value.symbols == null ||
              incomingDep.value.priority === Priority.conditional
            ) {
              if (incomingDep.value.sourceAssetId == null) {
                // The root dependency on non-library builds
                isEntry = true;
              } else {
                // A regular dependency with cleared symbols
                addAll = true;
              }
              continue;
            }

            for (let exportSymbol of incomingDep.usedSymbolsDown) {
              if (exportSymbol === '*') {
                assetNode.usedSymbols.add('*');
                namespaceReexportedSymbols.add('*');
              }
              if (
                !assetSymbols ||
                assetSymbols.has(exportSymbol) ||
                assetSymbols.has('*')
              ) {
                // An own symbol or a non-namespace reexport
                assetNode.usedSymbols.add(exportSymbol);
              }
              // A namespace reexport
              // (but only if we actually have namespace-exporting outgoing dependencies,
              // This usually happens with a reexporting asset with many namespace exports which means that
              // we cannot match up the correct asset with the used symbol at this level.)
              else if (hasNamespaceOutgoingDeps && exportSymbol !== 'default') {
                namespaceReexportedSymbols.add(exportSymbol);
              }
            }
          }
        }

        // Incomding dependency with cleared symbols, add everything
        if (addAll) {
          assetSymbols?.forEach(
            (
              _: {
                loc: InternalSourceLocation | null | undefined;
                local: Symbol;
                meta?: Meta | null | undefined;
              },
              exportSymbol: Symbol,
            ) => assetNode.usedSymbols.add(exportSymbol),
          );
        }

        // 2) Distribute the symbols to the outgoing dependencies
        // ----------------------------------------------------------
        for (let dep of outgoingDeps) {
          let depUsedSymbolsDownOld = dep.usedSymbolsDown;
          let depUsedSymbolsDown = new Set();
          // @ts-expect-error TS2322
          dep.usedSymbolsDown = depUsedSymbolsDown;
          if (
            assetNode.value.sideEffects ||
            // Incoming dependency with cleared symbols
            addAll ||
            // For entries, we still need to add dep.value.symbols of the entry (which are "used" but not according to the symbols data)
            isEntry ||
            // If not a single symbol is used, we can say the entire subgraph is not used.
            // This is e.g. needed when some symbol is imported and then used for a export which isn't used (= "semi-weak" reexport)
            //    index.js:     `import {bar} from "./lib"; ...`
            //    lib/index.js: `export * from "./foo.js"; export * from "./bar.js";`
            //    lib/foo.js:   `import { data } from "./bar.js"; export const foo = data + " esm2";`
            assetNode.usedSymbols.size > 0 ||
            namespaceReexportedSymbols.size > 0
          ) {
            let depSymbols = dep.value.symbols;
            if (!depSymbols) continue;

            if (
              depSymbols.get('*')?.local === '*' ||
              dep.value.meta?.hasExportStar
            ) {
              if (addAll) {
                depUsedSymbolsDown.add('*');
              } else {
                for (let s of namespaceReexportedSymbols) {
                  // We need to propagate the namespaceReexportedSymbols to all namespace dependencies (= even wrong ones because we don't know yet)
                  depUsedSymbolsDown.add(s);
                }
              }
            }

            for (let [symbol, {local}] of depSymbols) {
              // Was already handled above
              if (local === '*') continue;

              if (!assetSymbolsInverse || !depSymbols.get(symbol)?.isWeak) {
                // Bailout or non-weak symbol (= used in the asset itself = not a reexport)
                depUsedSymbolsDown.add(symbol);
              } else {
                let reexportedExportSymbols = assetSymbolsInverse.get(local);
                if (reexportedExportSymbols == null) {
                  // not reexported = used in asset itself
                  depUsedSymbolsDown.add(symbol);
                } else if (assetNode.usedSymbols.has('*')) {
                  // we need everything
                  depUsedSymbolsDown.add(symbol);

                  [...reexportedExportSymbols].forEach((s) =>
                    assetNode.usedSymbols.delete(s),
                  );
                } else {
                  let usedReexportedExportSymbols = [
                    ...reexportedExportSymbols,
                  ].filter((s) => assetNode.usedSymbols.has(s));
                  if (usedReexportedExportSymbols.length > 0) {
                    // The symbol is indeed a reexport, so it's not used from the asset itself
                    depUsedSymbolsDown.add(symbol);

                    usedReexportedExportSymbols.forEach((s) =>
                      assetNode.usedSymbols.delete(s),
                    );
                  }
                }
              }
            }
          } else {
            depUsedSymbolsDown.clear();
          }
          if (!setEqual(depUsedSymbolsDownOld, depUsedSymbolsDown)) {
            dep.usedSymbolsDownDirty = true;
            dep.usedSymbolsUpDirtyDown = true;
            changedDepsUsedSymbolsUpDirtyDown.add(dep.id);
          }
          if (dep.usedSymbolsUpDirtyDown) {
            // Set on node creation
            changedDepsUsedSymbolsUpDirtyDown.add(dep.id);
          }
        }
      },
    );

    const logFallbackNamespaceInsertion = (
      assetNode: AssetNode,
      symbol: Symbol,
      depNode1: DependencyNode,
      depNode2: DependencyNode,
    ) => {
      if (options.logLevel === 'verbose') {
        logger.warn({
          message: `${fromProjectPathRelative(
            assetNode.value.filePath,
          )} reexports "${symbol}", which could be resolved either to the dependency "${
            depNode1.value.specifier
          }" or "${
            depNode2.value.specifier
          }" at runtime. Adding a namespace object to fall back on.`,
          origin: '@atlaspack/core',
        });
      }
    };

    // Because namespace reexports introduce ambiguity, go up the graph from the leaves to the
    // root and remove requested symbols that aren't actually exported
    let errors = propagateSymbolsUp(
      assetGraph,
      changedAssets,
      changedDepsUsedSymbolsUpDirtyDown,
      previousErrors,
      (assetNode, incomingDeps, outgoingDeps) => {
        let assetSymbols:
          | ReadonlyMap<
              Symbol,
              {
                local: Symbol;
                loc: InternalSourceLocation | null | undefined;
                meta?: Meta | null | undefined;
              }
            >
          | null
          | undefined = assetNode.value.symbols;

        let assetSymbolsInverse = null;
        if (assetSymbols) {
          assetSymbolsInverse = new Map<Symbol, Set<Symbol>>();
          for (let [s, {local}] of assetSymbols) {
            let set = assetSymbolsInverse.get(local);
            if (!set) {
              set = new Set();
              assetSymbolsInverse.set(local, set);
            }
            set.add(s);
          }
        }

        // the symbols that are reexported (not used in `asset`) -> asset they resolved to
        let reexportedSymbols = new Map<
          Symbol,
          | {
              asset: ContentKey;
              symbol: Symbol | null | undefined;
            }
          | null
          | undefined
        >();
        // the symbols that are reexported (not used in `asset`) -> the corresponding outgoingDep(s)
        // To generate the diagnostic when there are multiple dependencies with non-statically
        // analyzable exports
        let reexportedSymbolsSource = new Map<Symbol, DependencyNode>();
        for (let outgoingDep of outgoingDeps) {
          let outgoingDepSymbols = outgoingDep.value.symbols;
          if (!outgoingDepSymbols) continue;

          let isExcluded =
            assetGraph.getNodeIdsConnectedFrom(
              assetGraph.getNodeIdByContentKey(outgoingDep.id),
            ).length === 0;
          // excluded, assume everything that is requested exists
          if (isExcluded) {
            outgoingDep.usedSymbolsDown.forEach((_, s) =>
              outgoingDep.usedSymbolsUp.set(s, null),
            );
          }

          if (
            outgoingDepSymbols.get('*')?.local === '*' ||
            outgoingDep.value.meta?.hasExportStar
          ) {
            outgoingDep.usedSymbolsUp.forEach((sResolved, s) => {
              if (s === 'default') {
                return;
              }

              // If the symbol could come from multiple assets at runtime, assetNode's
              // namespace will be needed at runtime to perform the lookup on.
              if (reexportedSymbols.has(s)) {
                if (!assetNode.usedSymbols.has('*')) {
                  logFallbackNamespaceInsertion(
                    assetNode,
                    s,
                    nullthrows(reexportedSymbolsSource.get(s)),
                    outgoingDep,
                  );
                }
                assetNode.usedSymbols.add('*');
                reexportedSymbols.set(s, {asset: assetNode.id, symbol: s});
              } else {
                reexportedSymbols.set(s, sResolved);
                reexportedSymbolsSource.set(s, outgoingDep);
              }
            });
          }

          for (let [s, sResolved] of outgoingDep.usedSymbolsUp) {
            if (!outgoingDep.usedSymbolsDown.has(s)) {
              // usedSymbolsDown is a superset of usedSymbolsUp
              continue;
            }

            let local = outgoingDepSymbols.get(s)?.local;

            if (local == null) {
              // Caused by '*' => '*', already handled
              continue;
            }

            let reexported = assetSymbolsInverse?.get(local);
            if (reexported != null) {
              reexported.forEach((s) => {
                // see same code above
                if (reexportedSymbols.has(s)) {
                  if (!assetNode.usedSymbols.has('*')) {
                    logFallbackNamespaceInsertion(
                      assetNode,
                      s,
                      nullthrows(reexportedSymbolsSource.get(s)),
                      outgoingDep,
                    );
                  }
                  assetNode.usedSymbols.add('*');
                  reexportedSymbols.set(s, {asset: assetNode.id, symbol: s});
                } else {
                  reexportedSymbols.set(s, sResolved);
                  reexportedSymbolsSource.set(s, outgoingDep);
                }
              });
            }
          }
        }

        let errors: Array<Diagnostic> = [];

        function usedSymbolsUpAmbiguous(
          old: Map<
            Symbol,
            | {
                asset: ContentKey;
                symbol: Symbol | null | undefined;
              }
            | null
            | undefined
          >,
          current: Map<
            Symbol,
            | {
                asset: ContentKey;
                symbol: Symbol | null | undefined;
              }
            | null
            | undefined
          >,
          s: Symbol,
          value:
            | {
                asset: ContentKey;
                symbol: Symbol;
              }
            | {
                asset: ContentKey;
                symbol: Symbol | null | undefined;
              },
        ) {
          if (old.has(s)) {
            let valueOld = old.get(s);
            if (
              valueOld !== value &&
              !(
                valueOld?.asset === value.asset &&
                valueOld?.symbol === value.symbol
              )
            ) {
              // The dependency points to multiple assets (via an asset group).
              current.set(s, undefined);
              return;
            }
          }
          current.set(s, value);
        }

        for (let incomingDep of incomingDeps) {
          let incomingDepUsedSymbolsUpOld = incomingDep.usedSymbolsUp;
          incomingDep.usedSymbolsUp = new Map();
          let incomingDepSymbols = incomingDep.value.symbols;
          if (!incomingDepSymbols) continue;

          let hasNamespaceReexport =
            incomingDepSymbols.get('*')?.local === '*' ||
            incomingDep.value.meta?.hasExportStar;
          for (let s of incomingDep.usedSymbolsDown) {
            if (
              assetSymbols == null || // Assume everything could be provided if symbols are cleared
              assetNode.value.bundleBehavior === BundleBehavior.isolated ||
              assetNode.value.bundleBehavior === BundleBehavior.inline ||
              s === '*' ||
              assetNode.usedSymbols.has(s)
            ) {
              usedSymbolsUpAmbiguous(
                incomingDepUsedSymbolsUpOld,
                incomingDep.usedSymbolsUp,
                s,
                {
                  asset: assetNode.id,
                  symbol: s,
                },
              );
            } else if (reexportedSymbols.has(s)) {
              let reexport = reexportedSymbols.get(s);
              let v =
                // Forward a reexport only if the current asset is side-effect free and not external
                !assetNode.value.sideEffects && reexport != null
                  ? reexport
                  : {
                      asset: assetNode.id,
                      symbol: s,
                    };
              usedSymbolsUpAmbiguous(
                incomingDepUsedSymbolsUpOld,
                incomingDep.usedSymbolsUp,
                s,
                v,
              );
            } else if (!hasNamespaceReexport) {
              let loc = incomingDep.value.symbols?.get(s)?.loc;
              let [resolutionNodeId] = assetGraph.getNodeIdsConnectedFrom(
                assetGraph.getNodeIdByContentKey(incomingDep.id),
              );
              let resolution = nullthrows(assetGraph.getNode(resolutionNodeId));
              invariant(
                resolution &&
                  (resolution.type === 'asset_group' ||
                    resolution.type === 'asset'),
              );

              errors.push({
                message: md`${fromProjectPathRelative(
                  // @ts-expect-error TS2345
                  resolution.value.filePath,
                )} does not export '${s}'`,
                origin: '@atlaspack/core',
                codeFrames: loc
                  ? [
                      {
                        filePath:
                          fromProjectPath(options.projectRoot, loc?.filePath) ??
                          undefined,
                        language:
                          incomingDep.value.sourceAssetType ?? undefined,
                        codeHighlights: [convertSourceLocationToHighlight(loc)],
                      },
                    ]
                  : undefined,
              });
            }
          }

          if (
            !equalMap(incomingDepUsedSymbolsUpOld, incomingDep.usedSymbolsUp)
          ) {
            changedDeps.add(incomingDep);
            incomingDep.usedSymbolsUpDirtyUp = true;
          }

          incomingDep.excluded = false;
          if (
            incomingDep.value.symbols != null &&
            incomingDep.usedSymbolsUp.size === 0
          ) {
            let connectedNodeIds = assetGraph.getNodeIdsConnectedFrom(
              assetGraph.getNodeIdByContentKey(incomingDep.id),
            );

            let sideEffectFree = connectedNodeIds.every((nodeId) => {
              let connectedNode = nullthrows(assetGraph.getNode(nodeId));
              // Dependencies should only connect to asset_groups or assets
              invariant(
                connectedNode.type === 'asset' ||
                  connectedNode.type === 'asset_group',
              );
              return connectedNode.value.sideEffects === false;
            });

            if (sideEffectFree) {
              incomingDep.excluded = true;
            }
          }
        }
        return errors;
      },
    );

    // Sort usedSymbolsUp so they are a consistent order across builds.
    // This ensures a consistent ordering of these symbols when packaging.
    // See https://github.com/parcel-bundler/parcel/pull/8212
    for (let dep of changedDeps) {
      dep.usedSymbolsUp = new Map(
        // @ts-expect-error TS2345
        [...dep.usedSymbolsUp].sort(([a]: [any], [b]: [any]) =>
          a.localeCompare(b),
        ),
      );
    }

    return errors;
  });
}

function propagateSymbolsDown(
  assetGraph: AssetGraph,
  changedAssets: Set<NodeId>,
  assetGroupsWithRemovedParents: Set<NodeId>,
  visit: (
    assetNode: AssetNode,
    incoming: ReadonlyArray<DependencyNode>,
    outgoing: ReadonlyArray<DependencyNode>,
  ) => void,
) {
  if (changedAssets.size === 0 && assetGroupsWithRemovedParents.size === 0) {
    return;
  }

  // We care about changed assets and their changed dependencies. So start with the first changed
  // asset or dependency and continue while the symbols change. If the queue becomes empty,
  // continue with the next unvisited changed asset.
  //
  // In the end, nodes, which are neither listed in changedAssets nor in
  // assetGroupsWithRemovedParents nor reached via a dirty flag, don't have to be visited at all.
  //
  // In the worst case, some nodes have to be revisited because we don't want to sort the assets
  // into topological order. For example in a diamond graph where the join point is visited twice
  // via each parent (the numbers signifiying the order of re/visiting, `...` being unvisited).
  // However, this only continues as long as there are changes in the used symbols that influence
  // child nodes.
  //
  //             |
  //            ...
  //          /     \
  //          1     4
  //          \     /
  //            2+5
  //             |
  //            3+6
  //             |
  //            ...
  //             |
  //

  let unreachedAssets = new Set([
    ...changedAssets,
    ...assetGroupsWithRemovedParents,
  ]);
  let liveSetPop = getFeatureFlag('symbolPropagationLiveSetPop');
  let popUnreachedAsset = createPopper(unreachedAssets, liveSetPop);
  let queue = new Set([popUnreachedAsset()]);
  let popQueue = createPopper(queue, liveSetPop);

  // An asset is revisited whenever one of its incoming dependencies changes, and a
  // shared asset can have thousands of them. The graph's edges do not change during
  // this traversal, so build each asset's incoming dependency list once.
  let incomingDepsOnce = getFeatureFlag('symbolPropagationIncomingDepsOnce');
  let incomingDepsByAsset = new Map<NodeId, ReadonlyArray<DependencyNode>>();

  while (queue.size > 0) {
    let queuedNodeId = popQueue();
    unreachedAssets.delete(queuedNodeId);

    let outgoing = assetGraph.getNodeIdsConnectedFrom(queuedNodeId);
    let node = nullthrows(assetGraph.getNode(queuedNodeId));

    let wasNodeDirty = false;
    if (node.type === 'dependency' || node.type === 'asset_group') {
      wasNodeDirty = node.usedSymbolsDownDirty;
      node.usedSymbolsDownDirty = false;
    } else if (node.type === 'asset' && node.usedSymbolsDownDirty) {
      if (incomingDepsOnce) {
        let incoming = incomingDepsByAsset.get(queuedNodeId);
        if (incoming == null) {
          incoming = incomingDependencyNodesFromAsset(assetGraph, node.value);
          incomingDepsByAsset.set(queuedNodeId, incoming);
        }
        visit(node, incoming, dependencyNodesFromIds(assetGraph, outgoing));
      } else {
        visit(
          node,
          incomingDependencyNodesFromAsset(assetGraph, node.value),
          dependencyNodesFromIds(assetGraph, outgoing),
        );
      }
      node.usedSymbolsDownDirty = false;
    }

    for (let child of outgoing) {
      let childNode = nullthrows(assetGraph.getNode(child));
      let childDirty = false;
      if (
        (childNode.type === 'asset' || childNode.type === 'asset_group') &&
        wasNodeDirty
      ) {
        childNode.usedSymbolsDownDirty = true;
        childDirty = true;
      } else if (childNode.type === 'dependency') {
        childDirty = childNode.usedSymbolsDownDirty;
      }
      if (childDirty) {
        queue.add(child);
      }
    }

    if (queue.size === 0 && unreachedAssets.size > 0) {
      queue.add(popUnreachedAsset());
    }
  }
}

function propagateSymbolsUp(
  assetGraph: AssetGraph,
  changedAssets: Set<NodeId>,
  changedDepsUsedSymbolsUpDirtyDown: Set<ContentKey>,
  previousErrors: Map<NodeId, Array<Diagnostic>> | null | undefined,
  visit: (
    assetNode: AssetNode,
    incoming: ReadonlyArray<DependencyNode>,
    outgoing: ReadonlyArray<DependencyNode>,
  ) => Array<Diagnostic>,
): Map<NodeId, Array<Diagnostic>> {
  // For graphs in general (so with cyclic dependencies), some nodes will have to be revisited. So
  // run a regular queue-based BFS for anything that's still dirty.
  //
  // (Previously, there was first a recursive post-order DFS, with the idea that all children of a
  // node should be processed first. With a tree, this would result in a minimal amount of work by
  // processing every asset exactly once and then the remaining cycles would have been handled
  // with the loop. This was slightly faster for initial builds but had O(project) instead of
  // O(changes).)

  let errors: Map<NodeId, Array<Diagnostic>> = previousErrors
    ? // Some nodes might have been removed since the last build
      // @ts-expect-error TS2769
      new Map([...previousErrors].filter(([n]: [any]) => assetGraph.hasNode(n)))
    : new Map();

  let changedDepsUsedSymbolsUpDirtyDownAssets = new Set([
    ...[...changedDepsUsedSymbolsUpDirtyDown]
      .reverse()
      .flatMap((id) => getDependencyResolution(assetGraph, id)),
    ...changedAssets,
  ]);

  // Do a more efficient full traversal (less recomputations) if more than half of the assets
  // changed.
  let runFullPass =
    // If there are n nodes in the graph, then the asset count is approximately
    // n/6 (for every asset, there are ~4 dependencies and ~1 asset_group).
    assetGraph.nodes.length * (1 / 6) * 0.5 <
    changedDepsUsedSymbolsUpDirtyDownAssets.size;

  // @ts-expect-error TS7034
  let dirtyDeps;
  if (runFullPass) {
    dirtyDeps = new Set<NodeId>();
    let rootNodeId = nullthrows(
      assetGraph.rootNodeId,
      'A root node is required to traverse',
    );

    const nodeVisitor = (nodeId: NodeId) => {
      let node = nullthrows(assetGraph.getNode(nodeId));

      if (node.type === 'asset') {
        let outgoing = outgoingDependencyNodesFromAsset(assetGraph, nodeId);
        for (let child of outgoing) {
          if (child.usedSymbolsUpDirtyUp) {
            node.usedSymbolsUpDirty = true;
            child.usedSymbolsUpDirtyUp = false;
          }
        }
        let incoming = incomingDependencyNodesFromAsset(assetGraph, node.value);
        for (let dep of incoming) {
          if (dep.usedSymbolsUpDirtyDown) {
            dep.usedSymbolsUpDirtyDown = false;
            node.usedSymbolsUpDirty = true;
          }
        }
        if (node.usedSymbolsUpDirty) {
          let e = visit(node, incoming, outgoing);
          if (e.length > 0) {
            node.usedSymbolsUpDirty = true;
            errors.set(nodeId, e);
          } else {
            node.usedSymbolsUpDirty = false;
            errors.delete(nodeId);
          }
        }
      } else {
        if (node.type === 'dependency') {
          if (node.usedSymbolsUpDirtyUp) {
            // @ts-expect-error TS7005
            dirtyDeps.add(nodeId);
          } else {
            // @ts-expect-error TS7005
            dirtyDeps.delete(nodeId);
          }
        }
      }
    };
    // @ts-expect-error TS2345
    assetGraph.postOrderDfsFast(nodeVisitor, rootNodeId);
  }

  let queue = dirtyDeps ?? changedDepsUsedSymbolsUpDirtyDownAssets;
  let popQueue = createPopper(
    queue,
    getFeatureFlag('symbolPropagationLiveSetPop'),
  );
  while (queue.size > 0) {
    let queuedNodeId = popQueue();
    let node = nullthrows(assetGraph.getNode(queuedNodeId));
    if (node.type === 'asset') {
      let incoming = incomingDependencyNodesFromAsset(assetGraph, node.value);
      for (let dep of incoming) {
        if (dep.usedSymbolsUpDirtyDown) {
          dep.usedSymbolsUpDirtyDown = false;
          node.usedSymbolsUpDirty = true;
        }
      }
      let outgoing = outgoingDependencyNodesFromAsset(assetGraph, queuedNodeId);
      for (let dep of outgoing) {
        if (dep.usedSymbolsUpDirtyUp) {
          node.usedSymbolsUpDirty = true;
          dep.usedSymbolsUpDirtyUp = false;
        }
      }

      if (node.usedSymbolsUpDirty) {
        let e = visit(node, incoming, outgoing);
        if (e.length > 0) {
          node.usedSymbolsUpDirty = true;
          errors.set(queuedNodeId, e);
        } else {
          node.usedSymbolsUpDirty = false;
          errors.delete(queuedNodeId);
        }
      }

      for (let i of incoming) {
        if (i.usedSymbolsUpDirtyUp) {
          queue.add(assetGraph.getNodeIdByContentKey(i.id));
        }
      }
    } else {
      let connectedNodes = assetGraph.getNodeIdsConnectedTo(queuedNodeId);
      if (connectedNodes.length > 0) {
        // @ts-expect-error TS2556
        queue.add(...connectedNodes);
      }
    }
  }

  return errors;
}

function getDependencyResolution(
  graph: AssetGraph,
  depId: ContentKey,
): Array<NodeId> {
  let depNodeId = graph.getNodeIdByContentKey(depId);
  let connected = graph.getNodeIdsConnectedFrom(depNodeId);

  let resolvedNodeIds: Array<NodeId> = [];

  // If any of the resolved nodes is an asset_group, we need to resolve its
  // assets here.
  for (let child of connected) {
    if (!child) {
      continue;
    }

    let childNode = nullthrows(graph.getNode(child));
    if (childNode.type === 'asset_group') {
      resolvedNodeIds.push(...graph.getNodeIdsConnectedFrom(child));
    } else {
      resolvedNodeIds.push(child);
    }
  }

  return resolvedNodeIds;
}

function equalMap<K>(
  a: ReadonlyMap<
    K,
    | {
        asset: ContentKey;
        symbol: Symbol | null | undefined;
      }
    | null
    | undefined
  >,
  b: ReadonlyMap<
    K,
    | {
        asset: ContentKey;
        symbol: Symbol | null | undefined;
      }
    | null
    | undefined
  >,
) {
  if (a.size !== b.size) return false;
  for (let [k, v] of a) {
    if (!b.has(k)) return false;
    let vB = b.get(k);
    if (vB?.asset !== v?.asset || vB?.symbol !== v?.symbol) return false;
  }
  return true;
}

function setPop<T>(set: Set<T>): T {
  let v = nullthrows(set.values().next().value);
  set.delete(v);
  return v;
}

/**
 * Returns a function that pops the first entry of `set`: through a live
 * iterator (`createSetPopper`) when `live` is set, otherwise with `setPop`.
 */
function createPopper<T>(set: Set<T>, live: boolean): () => T {
  return live ? createSetPopper(set) : () => setPop(set);
}

/**
 * Returns a function that removes and returns the first entry of `set` in
 * insertion order, the same entry as `set.values().next().value`.
 *
 * Creating a new iterator for every pop is O(n) once entries have been deleted
 * from the front: deleted slots stay in the backing table until it is rehashed,
 * and a new iterator scans past all of them. Draining a large Set that way is
 * quadratic.
 *
 * Set iterators are live. They skip entries deleted after they were created and
 * yield entries added later. Every entry before the iterator's position has been
 * popped or deleted, and adding a value again appends it at the end, so the
 * iterator's next entry is always the first entry of the Set. An iterator that
 * has reported done stays done, so it is recreated then.
 */
export function createSetPopper<T>(set: Set<T>): () => T {
  let iterator = set.values();
  return () => {
    let next = iterator.next();
    if (next.done) {
      iterator = set.values();
      next = iterator.next();
    }
    let v = nullthrows(next.value);
    set.delete(v);
    return v;
  };
}

function outgoingDependencyNodesFromAsset(
  assetGraph: AssetGraph,
  assetNode: NodeId,
) {
  return dependencyNodesFromIds(
    assetGraph,
    assetGraph.getNodeIdsConnectedFrom(assetNode),
  );
}

function dependencyNodesFromIds(
  assetGraph: AssetGraph,
  dependencyIds: Array<NodeId>,
) {
  return dependencyIds.map((depNodeId) => {
    let depNode = nullthrows(assetGraph.getNode(depNodeId));
    invariant(depNode.type === 'dependency');
    return depNode;
  });
}

function incomingDependencyNodesFromAsset(
  assetGraph: AssetGraph,
  // @ts-expect-error TS2552
  assetNodeValue: Asset,
) {
  return assetGraph.getIncomingDependencies(assetNodeValue).map((d) => {
    let n = assetGraph.getNodeByContentKey(d.id);
    invariant(n && n.type === 'dependency');
    return n;
  });
}
