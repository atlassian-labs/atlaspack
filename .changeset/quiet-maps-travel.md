---
'@atlaspack/core': patch
'@atlaspack/feature-flags': patch
---

Add the opt-in `writeSourceMapHashRefOffsets` flag. Packaging workers record source-map hash-reference offsets so the zero-copy writer can use them directly.
