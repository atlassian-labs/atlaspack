export type ConsistencyCheckFeatureFlagValue =
  (typeof CONSISTENCY_CHECK_VALUES)[number];

export const CONSISTENCY_CHECK_VALUES: ReadonlyArray<string> = Object.freeze([
  'NEW',
  'OLD',
  'NEW_AND_CHECK',
  'OLD_AND_CHECK',
]);

export const DEFAULT_FEATURE_FLAGS = {
  // This feature flag mostly exists to test the feature flag system, and doesn't have any build/runtime effect
  exampleFeature: false,
  exampleConsistencyCheckFeature: 'OLD' as ConsistencyCheckFeatureFlagValue,

  /**
   * Rust backed requests
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2024-05-01
   */
  atlaspackV3: false,

  /**
   * Enable Rust symbol tracker results in the AssetGraphRequest.
   *
   * This is used to gate the new Rust-side symbol tracking work.
   *
   * @author Ben Jervis <bjervis@atlassian.com>
   * @since 2026-02-05
   */
  rustSymbolTracker: false,

  /**
   * Use node.js implementation of @parcel/watcher watchman backend
   *
   * @author Pedro Tacla Yamada <pyamada@atlassian.com>
   * @since 2024-08-09
   */
  useWatchmanWatcher: false,

  /**
   * Configure runtime to enable retriable dynamic imports
   *
   * @author David Alsh <dalsh@atlassian.com>
   * @since 2024-08-21
   */
  importRetry: false,

  /**
   * Fixes quadratic cache invalidation issue
   *
   * @author Pedro Tacla Yamada <pyamada@atlassian.com>
   * @since 2024-10-21
   */
  fixQuadraticCacheInvalidation: 'OLD' as ConsistencyCheckFeatureFlagValue,

  /**
   * Enables an experimental "conditional bundling" API - this allows the use of `importCond` syntax
   * in order to have (consumer) feature flag driven bundling. This feature is very experimental,
   * and requires server-side support.
   *
   * @author Jake Lane <jlane2@atlassian.com>
   * @since 2024-09-11
   */
  conditionalBundlingApi: false,

  /**
   * Enable VCS mode. Expected values are:
   * - OLD - default value, return watchman result
   * - NEW_AND_CHECK - Return VCS result but still call watchman
   * - NEW: Return VCS result, but don't call watchman
   *
   * @author Celeste Carloni <ccarloni@atlassian.com>
   * @since 2025-02-04
   */
  vcsMode: 'OLD' as ConsistencyCheckFeatureFlagValue,

  /**
   * Restore omitted Yarn resolutions when comparing VCS snapshots.
   *
   * @author Jake Lane <jlane2@atlassian.com>
   * @since 2026-12-23
   */
  vcsCompactYarnLock: false,

  /**
   * Deduplicates environments across cache / memory entities
   *
   * @author Pedro Tacla Yamada <pyamada@atlassian.com>
   * @since 2025-06-11
   */
  environmentDeduplication: false,

  /**
   * Enable scanning for the presence of loadable to determine side effects
   *
   * @author Ben Jervis <bjervis@atlassian.com>
   * @since 2025-03-07
   */
  loadableSideEffects: false,

  /**
   * Enable performance optimization for the resolver specifier to_string
   * conversions
   *
   * @author Pedro Tacla Yamada <pyamada@atlassian.com>
   * @since 2025-03-13
   */
  reduceResolverStringCreation: false,

  /**
   * Fixes source maps for inline bundles
   *
   * @author Pedro Tacla Yamada <pyamada@atlassian.com>
   * @since 2025-04-08
   */
  inlineBundlesSourceMapFixes: false,

  /** Enable patch project paths. This will patch the project paths to be relative to the project root.
   * This feature is experimental and should not be used in production. It will used to test downloadble cache artefacts.
   *
   * @author Celeste Carloni <ccarloni@atlassian.com>
   * @since 2025-04-10
   */
  patchProjectPaths: false,

  /**
   * Enable resolution of bundler config starting from the CWD
   *
   * @author Ben Jervis <bjervis@atlassian.com>
   * @since 2025-05-29
   */
  resolveBundlerConfigFromCwd: false,

  /**
   * Enable a setting that allows for more assets to be scope hoisted, if
   * they're safe to do so.
   *
   * @author Ben Jervis <bjervis@atlassian.com>
   * @since 2025-06-17
   */
  applyScopeHoistingImprovement: false,

  /**
   * Enable a change where a constant module only have the namespacing object added in bundles where it is required
   *
   * @author Marcin Szczepanski <mszczepanski@atlassian.com>
   * @since 2025-06-19
   */
  inlineConstOptimisationFix: false,

  /**
   * When enabled, HMR uses a single incrementing bundle version token for all
   * refreshed asset URLs in a given update cycle, instead of generating a fresh
   * timestamp per asset fetch.
   *
   * @author Alex Zherdev <azherdev@atlassian.com>
   * @since 2026-03-30
   */
  hmrBundleVersioning: false,

  /**
   * Enables the new packaging progress CLI experience
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2025-07-02
   */
  cliProgressReportingImprovements: false,

  /**
   * Adds support for `webpackChunkName` comments in dynamic imports.
   * Imports with the same `webpackChunkName` will be bundled together.
   *
   * @author Ben Jervis <bjervis@atlassian.com>
   * @since 2025-07-08
   */
  supportWebpackChunkName: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * Enable a change to the conditional bundling loader to use a fallback bundle loading if the expected scripts aren't found
   *
   * Split into two flags, to allow usage in the dev or prod packagers separately
   *
   * @author Jake Lane <jlane2@atlassian.com>
   * @since 2025-07-08
   */
  condbDevFallbackDev: false,
  /**
   *
   * @author Jake Lane <jlane2@atlassian.com>
   * @since 2025-07-08
   */
  condbDevFallbackProd: false,

  /**
   * Remove redundant shared bundles that are no longer required after merging
   * async bundles.
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2025-08-20
   */
  removeRedundantSharedBundles: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * When enabled, single file output bundles have a stable name
   *
   * @author Marcin Szczepanski <mszczepanski@atlassian.com>
   * @since 2025-08-21
   */
  singleFileOutputStableName: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * Enable optimised prelude for the ScopeHoistingPackager.
   *
   * @author Jake Lane <jlane2@atlassian.com>
   * @since 2025-08-22
   */
  useNewPrelude: false,

  /**
   * Enable a fix for applyScopeHoistingImprovement that allows assets to still
   * be at the top level of the bundle.
   *
   * @author Ben Jervis <bjervis@atlassian.com>
   * @since 2025-08-27
   */
  applyScopeHoistingImprovementV2: false,

  /**
   * When enabled, if both explicit entries and explicit targets are specified,
   * the source properties of those targets are used as filters against the base entries.
   * This allows building only specific entries for specific targets.
   *
   * @author Marcin Szczepanski <mszczepanski@atlassian.com>
   * @since 2025-09-03
   */
  allowExplicitTargetEntries: process.env.ATLASPACK_BUILD_ENV === 'test',
  /**
   * When enabled, the packager will avoid using the binding helper for exports where possible.
   *
   * @author Jake Lane <jlane2@atlassian.com>
   * @since 2025-09-08
   */
  exportsRebindingOptimisation: false,

  /**
   * When enabled, ensures the `unstableSingleFileOutput` environment property is preserved during CSS transformation
   *
   * @author Marcin Szczepanski <mszczepanski@atlassian.com>
   * @since 2025-09-09
   */
  preserveUnstableSingleFileOutputInCss:
    process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * When enabled, fixes handling of symbol locations when source maps contain
   * project relative paths
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2025-09-18
   */
  symbolLocationFix: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * When enabled, avoid retaining sourcesContent in memory during transformation.
   * Source contents will be inlined only during final map stringify if needed.
   * @author Shanon Jackson <sjackson3@atlassian.com>
   * @since 2025-09-22
   */
  omitSourcesContentInMemory: false,

  /**
   * Fixes an issue in BundleGraph.fromAssetGraph where Dependency.sourceAssetId
   * diverging from Asset.id can cause it to fail. The fix to to stop using Dependency.sourceAssetId
   * all together and use graph.getNodeIdsConnectedTo instead.
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2025-09-29
   */
  sourceAssetIdBundleGraphFix: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**

   * When _disabled_, will early exit from the @atlaspack/transformer-tokens transformation
   *
   * @author Marcin Szczepanski <mszczepanski@atlassian.com>
   * @since 2025-10-17
   */
  enableTokensTransformer: process.env.ATLASPACK_BUILD_ENV === 'test',

  /*
   * When enabled, applies the SWC compiled CSS in JS transformer to the codebase.
   *
   * This is a temporary feature flag for the migration state. We eventually will remove this transformer plugin and directly use the SWC visitor in the JS transform.
   *
   * @author Jake Lane <jlane2@atlassian.com>
   * @since 2025-10-16
   */
  compiledCssInJsTransformer: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * Fixes an issue where nested Promise.resolve chains mixed with dynamic
   * imports could cause build errors.
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2025-11-05
   */
  nestedPromiseImportFix: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * Disallows circular package aliases during resolution.
   * This fixes cases where package A aliases to package B, but package B
   * imports package A, causing infinite loops during resolution. Instead,
   * we disable the alias allow package B to import the real package A.
   *
   * This is useful in cases where you create wrapper packages that re-export
   * another package under a different name.
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2025-11-27
   */
  disallowCircularPackageAliases: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * When enabled, applies the tokens and SWC compiled CSS in JS transformer to the codebase in the core pass
   *
   * @author Jake Lane <jlane2@atlassian.com>
   * @since 2025-12-02
   */
  coreTokensAndCompiledCssInJsTransform:
    process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * Enables experimental mode for runtimes that skips symbol prop in favour of
   * the symbol data added to each runtime asset
   *
   * @author Ben Jervis <bjervis@atlassian.com>
   * @since 2025-12-09
   */
  skipRuntimeSymbolProp: false,

  /**
   * Enable new JSX config loading.
   * The new config is a top-level "react" key in the `@atlaspack/transformer-js` config.
   * When enabled, we no longer use package.json react deps and tsconfig to infer the JSX config.
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2025-12-09
   */
  newJsxConfig:
    // Enable for tests only in v3 mode
    process.env.ATLASPACK_BUILD_ENV === 'test' &&
    process.env.ATLASPACK_V3 === 'true',

  /**
   * Enable V3 Rust caching
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2025-12-15
   */
  v3Caching: false,

  /**
   * Use LargeMap in build cache serializer to work around Node 24's Map size limit.
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2026-01-16
   */
  useLargeMapInBuildCache: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * Enables native packaging. By itself, this feature flag will only ensure that
   * the native code is ready for a bundle graph, but does not enable any native packaging features.
   *
   * @author Marcin Szczepanski <mszczepanski@atlassian.com>
   * @since 2026-01-21
   */
  nativePackager: false,

  /**
   * Enables native packaging for SSR development. This flag is used in conjuction with runtime checks to enable the
   * setup and use of the native packager when building bundles in development mode for the `tesseract` target.
   *
   * @author Marcin Szczepanski <mszczepanski@atlassian.com>
   * @since 2026-01-21
   */
  nativePackagerSSRDev: false,

  /**
   * Enables native bundling. When enabled, the bundle graph is built in Rust
   * instead of JavaScript.
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2026-01-27
   */
  nativeBundling: false,

  /**
   * Enables the full native build pipeline. When enabled, the entire build
   * (asset graph, bundle graph, packaging, and writing) runs natively in Rust
   * via a single NAPI call, bypassing the JS request tracker.
   *
   * @author Matt Jones <mjones4@atlassian.com>
   * @since 2026-03-04
   */
  fullNative: false,

  /**
   * When enabled, tracks HASH_REF replacements during bundle write and adjusts
   * the source map column offsets so mappings remain correct after placeholder
   * replacement.
   *
   * @since 2025-02-10
   * @author Marcin Szczepanski <mszczepanski@atlassian.com>
   */
  fixSourceMapHashRefs: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * When enabled, improves the reliability of the Rust/JS asset graph
   * synchronization layer in Atlaspack V3:
   * - Stores the asset graph result even when downstream errors occur
   *   (symbol propagation, commit_assets), preventing Rust/JS divergence
   * - Gracefully handles content key collisions ("Graph already has content key")
   *   and missing update nodes ("undefined == true") by healing the divergence
   *   and reporting to devmetrics via trackableEvent
   * - Clones the previous asset graph data instead of sharing references,
   *   preventing accidental mutation of stored results
   *
   * @author Matt Koko <mkokolich@atlassian.com>
   * @since 2026-03-25
   */
  v3AssetGraphSyncImprovements:
    process.env.ATLASPACK_BUILD_ENV === 'test' &&
    process.env.ATLASPACK_V3 === 'true',

  /**
   * Fix scope hoisting crash when a module has both `import * as ns from 'x'`
   * and `export * from 'x'` for the same specifier. Without this fix, the
   * wildcard re-export overwrites the namespace import binding on the shared
   * dependency, causing a ReferenceError in the bundled output.
   *
   * @see https://github.com/parcel-bundler/parcel/issues/10175
   * @since 2026-04-02
   * @author mattcompiles <mjones4@atlassian.com>
   */
  fixExportStarNamespaceOverwrite: process.env.ATLASPACK_BUILD_ENV === 'test',

  /**
   * Pop symbol propagation worklists through one live Set iterator instead of
   * creating a new iterator per pop, which is quadratic on large graphs. The
   * pop order is unchanged.
   *
   * @author Prageeth Silva <psilva2@atlassian.com>
   * @since 2026-12-08
   */
  symbolPropagationLiveSetPop: false,

  /**
   * Compute bundle content hashes in getBundleGraphHash without per-node allocations.
   *
   * @author Prageeth Silva <psilva2@atlassian.com>
   * @since 2026-12-08
   */
  bundleGraphHashFast: false,

  /**
   * Skip redundant BitSet work in the default bundler's createIdealGraph.
   *
   * @author Prageeth Silva <psilva2@atlassian.com>
   * @since 2026-12-08
   */
  idealGraphSetWorkCuts: false,

  /**
   * Intern source map names and sources through a hash index instead of a linear scan.
   *
   * @author Prageeth Silva <psilva2@atlassian.com>
   * @since 2026-12-08
   */
  sourceMapNameIndex: false,

  /**
   * Set a cache key on the inline-requires optimizer's shared bundle config.
   *
   * @author Prageeth Silva <psilva2@atlassian.com>
   * @since 2026-12-08
   */
  inlineRequiresConfigCacheKey: false,

  /**
   * Graph traversals (dfs, dfsFast, postOrderDfsFast) keep a free list of
   * visited sets, so a traversal nested inside another traversal of the same
   * graph reuses a set instead of allocating a new one each time.
   *
   * @author Prageeth Silva <psilva2@atlassian.com>
   * @since 2026-12-08
   */
  graphReuseVisitedSets: false,

  /**
   * Write single-chunk bundles as slices in replaceStream and stop copying chunks in TapStream.
   *
   * @author Prageeth Silva <psilva2@atlassian.com>
   * @since 2026-12-08
   */
  writeZeroCopy: false,
};

export type FeatureFlags = typeof DEFAULT_FEATURE_FLAGS;

let featureFlagValues: FeatureFlags = {...DEFAULT_FEATURE_FLAGS};

export function setFeatureFlags(flags: FeatureFlags) {
  featureFlagValues = flags;
}

export function getFeatureFlag(flagName: keyof FeatureFlags): boolean {
  const value = featureFlagValues[flagName];
  return value === true || value === 'NEW';
}

export function getFeatureFlagValue(
  flagName: keyof FeatureFlags,
): boolean | string | number {
  return featureFlagValues[flagName];
}

export type DiffResult<CustomDiagnostic> = {
  isDifferent: boolean;
  custom: CustomDiagnostic;
};

export type Diagnostic<CustomDiagnostic> = {
  isDifferent: boolean;
  oldExecutionTimeMs: number;
  newExecutionTimeMs: number;
  custom: CustomDiagnostic;
};

/**
 * Run a function with a consistency check.
 */
export function runWithConsistencyCheck<Result, CustomDiagnostic>(
  flag: keyof FeatureFlags,
  oldFn: () => Result,
  newFn: () => Result,
  diffFn: (
    oldResult: Result,
    newResult: Result,
  ) => DiffResult<CustomDiagnostic>,
  report: (
    diagnostic: Diagnostic<CustomDiagnostic>,
    oldResult: Result,
    newResult: Result,
  ) => void,
): Result {
  const value = featureFlagValues[flag];
  if (value === false || value === '' || value === 'OLD') {
    return oldFn();
  }
  if (value === true || value === 'NEW') {
    return newFn();
  }

  const oldStartTime = performance.now();
  const oldResult = oldFn();
  const oldExecutionTimeMs = performance.now() - oldStartTime;

  const newStartTime = performance.now();
  const newResult = newFn();
  const newExecutionTimeMs = performance.now() - newStartTime;

  const diff = diffFn(oldResult, newResult);

  report(
    {
      isDifferent: diff.isDifferent,
      oldExecutionTimeMs,
      newExecutionTimeMs,
      custom: diff.custom,
    },
    oldResult,
    newResult,
  );

  if (value === 'NEW_AND_CHECK') {
    return newResult;
  }

  return oldResult;
}
