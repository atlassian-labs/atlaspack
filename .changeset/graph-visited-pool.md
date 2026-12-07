---
'@atlaspack/graph': patch
---

Reuse visited sets in nested graph traversals instead of allocating a full-size set for every traversal that runs inside another traversal of the same graph. Visit order is unchanged.
