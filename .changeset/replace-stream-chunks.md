---
'@atlaspack/core': patch
---

Fix bundles written from a multi-chunk stream sometimes containing bytes from a later chunk. `replaceStream` reused one buffer for every chunk, so a chunk still queued for writing could be overwritten by the next one. Single-chunk bundles are unaffected.
