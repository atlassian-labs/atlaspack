---
'@atlaspack/feature-flags': patch
'@atlaspack/core': patch
---

Pop symbol propagation worklists through a live Set iterator instead of creating a new iterator per pop, which was quadratic on large graphs. The visit order is unchanged. The change is behind the `symbolPropagationLiveSetPop` feature flag, off by default.
