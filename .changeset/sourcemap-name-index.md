---
'@atlaspack/rust': patch
'@atlaspack/source-map': patch
'@atlaspack/feature-flags': patch
---

Index source map names and sources with a hash map instead of scanning the vector on every insert, which was quadratic in the number of names per map. Output is unchanged. The index is behind the `sourceMapNameIndex` feature flag, which is off by default.
