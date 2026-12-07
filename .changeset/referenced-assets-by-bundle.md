---
'@atlaspack/core': patch
---

Invert the reachability check in `BundleGraph.getReferencedAssets`: collect the reachable candidate bundles once, then start from the bundles that contain each dependency, instead of testing every pending asset against every reachable bundle. The result is unchanged.
