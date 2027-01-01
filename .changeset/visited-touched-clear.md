---
'@atlaspack/feature-flags': patch
'@atlaspack/graph': patch
---

Clear reused traversal visited sets in time proportional to the words a traversal set, instead of zeroing a set the size of the graph before every traversal. Most traversals of a large graph visit a few nodes, so the clear dominated their cost. Visit order is unchanged. The change is behind the `graphVisitedTouchedClear` feature flag, off by default, and only applies when `graphReuseVisitedSets` is on.
