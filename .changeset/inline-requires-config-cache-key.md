---
'@atlaspack/feature-flags': patch
'@atlaspack/optimizer-inline-requires': patch
---

Set a cache key for the inline requires bundle config, so core no longer serializes the set of side-effecting asset ids for every bundle to compute its config hash. This is behind the `inlineRequiresConfigCacheKey` feature flag, which is off by default.
