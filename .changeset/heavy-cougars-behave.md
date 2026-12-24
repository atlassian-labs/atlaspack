---
'@atlaspack/feature-flags': major
'@atlaspack/rust': major
'@atlaspack/transformer-js': major
'@atlaspack/transformer-css': patch
'@atlaspack/transformer-tokens': patch
---

Remove the deprecated Compiled SWC transformer, its migration reporter, and the `compiledCssInJsTransformer` and `coreTokensAndCompiledCssInJsTransform` flags. Replace `@atlaspack/transformer-compiled-css-in-js` with `@atlaspack/transformer-compiled` in your transformer pipeline.

The core JavaScript transformer no longer processes tokens. To transform tokens, configure `@atlaspack/transformer-tokens` before the JavaScript transformer and enable `enableTokensTransformer`.
