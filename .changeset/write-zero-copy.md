---
'@atlaspack/core': patch
'@atlaspack/utils': patch
'@atlaspack/feature-flags': patch
---

Write single-chunk bundles without copying in `replaceStream`, skip line and column tracking when no source map replacements are requested, and stop copying Buffer chunks in `TapStream`. Written bytes are unchanged. The change is behind the `writeZeroCopy` feature flag, off by default.
