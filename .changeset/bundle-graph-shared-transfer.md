---
'@atlaspack/feature-flags': patch
'@atlaspack/workers': patch
---

Send a serialized shared reference, such as the bundle graph, to thread workers as one SharedArrayBuffer instead of cloning the buffer for each worker. Workers copy typed arrays out of the shared buffer while deserializing, so each worker's data stays private, and the main thread drops its cached copy once every worker has been sent it. Process workers keep the old path. Behind the `bundleGraphSharedTransfer` feature flag, off by default.
