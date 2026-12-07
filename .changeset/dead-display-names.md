---
'@atlaspack/rust': patch
---

Unused bindings removal now treats `X.displayName` and `X.preload` assignments of a string or a function as part of `X`'s declaration, so components that are otherwise unused (and their imports) are removed, including the `displayName` added by `addReactDisplayName`.
