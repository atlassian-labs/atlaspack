---
'@atlaspack/bundler-default': patch
---

Track whether an availability pass in `createIdealGraph` changed any set while intersecting, instead of cloning every availability set before the pass and comparing them after it. The ideal graph is unchanged.
