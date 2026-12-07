---
'@atlaspack/rust': patch
---

Index source map names and sources with a hash map instead of scanning the vector on every insert, which was quadratic in the number of names per map. Output is unchanged.
