---
'@atlaspack/feature-flags': patch
'@atlaspack/rust': patch
---

Add the `assetGraphPrewarm` feature flag. When it is on, the native asset graph starts the transform of the files listed in `ATLASPACK_ASSET_GRAPH_PREWARM_PATHS` as soon as the targets are known, and reuses the result when the file is discovered.
