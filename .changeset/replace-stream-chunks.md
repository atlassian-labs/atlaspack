---
'@atlaspack/core': patch
---

Fix bundles written from a multi-chunk stream sometimes containing bytes from a later chunk. `replaceStream` reused one buffer for every chunk, so a chunk still queued for writing could be overwritten by the next one. It also left a hash reference unreplaced, and recorded wrong source map offsets, when the reference was split by a chunk shorter than itself. Single-chunk bundles are unaffected.
