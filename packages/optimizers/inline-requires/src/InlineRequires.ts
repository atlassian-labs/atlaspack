import {Optimizer} from '@atlaspack/plugin';
import {getFeatureFlag} from '@atlaspack/feature-flags';
import {
  hashString,
  InlineRequiresIgnoreSet,
  runInlineRequiresOptimizerAsync,
  runInlineRequiresOptimizerWithIgnoreSetAsync,
} from '@atlaspack/rust';
import nullthrows from 'nullthrows';
import SourceMap from '@atlaspack/source-map';
import type {BundleGraph, NamedBundle, PluginTracer} from '@atlaspack/types';

// Computed for the first bundle and shared by every bundle in the build.
let assetPublicIdsWithSideEffects: Set<string> | null = null;
// Without a cache key, the bundle config result (a Set with an id for every
// side-effecting asset) is serialized for every bundle to compute its cache key.
// Hashed from the Set the first time a bundle needs it.
let assetPublicIdsWithSideEffectsKey: string | null = null;

// The native copy of assetPublicIdsWithSideEffects, built from the Set it was made for.
// Used with the optimizerNativeHandoff feature flag.
let ignoreSet: {
  ids: Set<string>;
  native: InlineRequiresIgnoreSet;
} | null = null;

function getIgnoreSet(ids: Set<string>): InlineRequiresIgnoreSet {
  if (ignoreSet === null || ignoreSet.ids !== ids) {
    ignoreSet = {ids, native: new InlineRequiresIgnoreSet(Array.from(ids))};
  }
  return ignoreSet.native;
}

type BundleConfig = {
  assetPublicIdsWithSideEffects: Set<string>;
};

type LoadBundleConfigOpts = {
  bundle: NamedBundle;
  bundleGraph: BundleGraph<NamedBundle>;
  tracer: PluginTracer;
};

// The bundle config without a cache key, used when the
// inlineRequiresConfigCacheKey feature flag is off.
function loadBundleConfigWithoutCacheKey({
  bundle,
  bundleGraph,
  tracer,
}: LoadBundleConfigOpts): BundleConfig {
  if (assetPublicIdsWithSideEffects !== null) {
    return {assetPublicIdsWithSideEffects};
  }

  assetPublicIdsWithSideEffects = new Set<string>();

  if (!bundle.env.shouldOptimize) {
    return {assetPublicIdsWithSideEffects};
  }

  const measurement = tracer.createMeasurement(
    '@atlaspack/optimizer-inline-requires',
    'generatePublicIdToAssetSideEffects',
    bundle.name,
  );

  bundleGraph.traverse((node) => {
    if (node.type === 'asset' && node.value.sideEffects) {
      const publicId = bundleGraph.getAssetPublicId(node.value);
      let sideEffectsMap = nullthrows(assetPublicIdsWithSideEffects);
      sideEffectsMap.add(publicId);
    }
  });

  measurement && measurement.end();

  return {assetPublicIdsWithSideEffects};
}

module.exports = new Optimizer<never, BundleConfig>({
  loadBundleConfig(opts): BundleConfig {
    if (!getFeatureFlag('inlineRequiresConfigCacheKey')) {
      return loadBundleConfigWithoutCacheKey(opts);
    }

    let {bundle, bundleGraph, config, tracer} = opts;
    if (assetPublicIdsWithSideEffects === null) {
      let publicIds = new Set<string>();

      if (bundle.env.shouldOptimize) {
        const measurement = tracer.createMeasurement(
          '@atlaspack/optimizer-inline-requires',
          'generatePublicIdToAssetSideEffects',
          bundle.name,
        );

        bundleGraph.traverse((node) => {
          if (node.type === 'asset' && node.value.sideEffects) {
            publicIds.add(bundleGraph.getAssetPublicId(node.value));
          }
        });

        measurement && measurement.end();
      }

      assetPublicIdsWithSideEffects = publicIds;
    }

    if (assetPublicIdsWithSideEffectsKey === null) {
      assetPublicIdsWithSideEffectsKey = hashString(
        Array.from(assetPublicIdsWithSideEffects).join('\n'),
      );
    }

    config.setCacheKey(assetPublicIdsWithSideEffectsKey);
    return {assetPublicIdsWithSideEffects};
  },

  async optimize({
    bundle,
    contents,
    map: originalMap,
    logger,
    bundleConfig,
    options,
  }) {
    if (!bundle.env.shouldOptimize) {
      return {contents, map: originalMap};
    }

    if (getFeatureFlag('optimizerNativeHandoff')) {
      try {
        let sourceMap = null;
        const result = await runInlineRequiresOptimizerWithIgnoreSetAsync(
          contents.toString(),
          !!bundle.env.sourceMap,
          getIgnoreSet(bundleConfig.assetPublicIdsWithSideEffects),
          options.projectRoot,
          getFeatureFlag('sourceMapNameIndex'),
        );

        const {sourceMapInstance, sourceMap: sourceMapResult} = result;
        if (sourceMapInstance != null) {
          sourceMap = SourceMap.fromNativeInstance(
            options.projectRoot,
            sourceMapInstance,
          );
        } else if (sourceMapResult != null) {
          sourceMap = new SourceMap(options.projectRoot);
          sourceMap.addVLQMap(JSON.parse(sourceMapResult));
        }
        if (sourceMap != null && originalMap) {
          sourceMap.extends(originalMap);
        }
        return {contents: result.code, map: sourceMap};
      } catch (err: any) {
        logger.warn({
          origin: 'atlaspack-optimizer-experimental-inline-requires',
          message: `Unable to optimise requires for ${bundle.name}: ${err.message}`,
          stack: err.stack,
        });
      }
      return {contents, map: originalMap};
    }

    try {
      let sourceMap = null;
      const result = await runInlineRequiresOptimizerAsync({
        code: contents.toString(),
        sourceMaps: !!bundle.env.sourceMap,
        ignoreModuleIds: Array.from(bundleConfig.assetPublicIdsWithSideEffects),
      });

      // @ts-expect-error TS2339
      const sourceMapResult = result.sourceMap;
      if (sourceMapResult != null) {
        sourceMap = new SourceMap(options.projectRoot);
        sourceMap.addVLQMap(JSON.parse(sourceMapResult));
        if (originalMap) {
          sourceMap.extends(originalMap);
        }
      }
      // @ts-expect-error TS2339
      return {contents: result.code, map: sourceMap};
    } catch (err: any) {
      logger.warn({
        origin: 'atlaspack-optimizer-experimental-inline-requires',
        message: `Unable to optimise requires for ${bundle.name}: ${err.message}`,
        stack: err.stack,
      });
    }
    return {contents, map: originalMap};
  },
});
