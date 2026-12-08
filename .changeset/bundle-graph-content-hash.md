---
'@atlaspack/core': patch
'@atlaspack/feature-flags': patch
---

Compute bundle content hashes by walking the adjacency list directly instead of through `traverseAssets`, which allocated for every visited node. Hashes are unchanged. Behind the `bundleGraphHashFast` feature flag, off by default.
