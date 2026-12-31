---
'@atlaspack/feature-flags': patch
'@atlaspack/core': patch
---

Cut repeated dependency lookups in the bundle graph phase. `BundleGraph.addAssetToBundle` takes dependency node ids from the asset's adjacency list instead of a content key lookup per dependency, and `getReferencedBundle` and `resolveAsyncDependency` (sync dependencies only) are memoised while runtime plugins run in `applyRuntimes`. The bundle graph and the runtime results are unchanged. Behind the `bundleGraphDependencyLookupCuts` feature flag, which is off by default.
