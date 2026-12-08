---
'@atlaspack/bundler-default': patch
'@atlaspack/feature-flags': patch
---

Record an inline constant module's parents once in `createIdealGraph` instead of on every bundle root that reaches it, behind the new `idealGraphSetWorkCuts` feature flag (off by default). The ideal graph is unchanged.
