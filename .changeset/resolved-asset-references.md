---
'@atlaspack/feature-flags': patch
'@atlaspack/core': patch
---

When a dependency has no asset in the bundle graph, `getResolvedAsset` falls back to its referenced assets. Read them from the dependency's reference edges instead of running a traversal for each call, when no referenced asset has reference edges of its own (the traversal is still used otherwise). The result is the same. The change is behind the `resolvedAssetDirectReferences` feature flag, off by default.
