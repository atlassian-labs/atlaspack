---
'@atlaspack/core': patch
'@atlaspack/utils': patch
---

Write single-chunk bundles without copying in `replaceStream`, skip line and column tracking when no source map replacements are requested, and stop copying Buffer chunks in `TapStream`. Written bytes are unchanged.
