---
'@atlaspack/feature-flags': patch
'@atlaspack/rust': patch
'@atlaspack/source-map': patch
'@atlaspack/optimizer-inline-requires': patch
'@atlaspack/optimizer-swc': patch
---

Add the `optimizerNativeHandoff` feature flag. With it on, the inline-requires and swc optimizers build their output source maps in native code on the rayon pool instead of on the worker thread, and inline-requires builds its ignore set once per worker.
