---
'@atlaspack/bundler-default': patch
---

Run the bundle reuse check in `createIdealGraph` over the ids of the reachable non-entry roots instead of intersecting a set as wide as the asset count for every candidate, behind the `idealGraphSetWorkCuts` feature flag (off by default). The ideal graph is unchanged.
