---
'@atlaspack/bundler-default': patch
---

Record an inline constant module's parents once in `createIdealGraph` instead of on every bundle root that reaches it. The ideal graph is unchanged.
