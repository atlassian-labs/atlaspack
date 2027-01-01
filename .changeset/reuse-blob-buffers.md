---
'@atlaspack/cache': patch
'@atlaspack/core': patch
'@atlaspack/feature-flags': patch
'@atlaspack/rust': patch
---

Read bundle and source map blobs into reused buffers while writing bundles, instead of allocating a new buffer for every blob read. Blobs are read just before they are written, one at a time, while fewer than 1 GiB of blob bytes are held (`ATLASPACK_WRITE_BYTE_BUDGET_MB` overrides the limit). This adds `getSizeSync`/`getIntoSync` to the native LMDB binding and `getBlobSize`/`getBlobInto` to `LMDBLiteCache`. The written bytes are unchanged. Behind the `writeReuseBlobBuffers` feature flag, off by default.
