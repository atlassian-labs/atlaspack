---
'@atlaspack/rust': patch
---

Unused bindings removal now treats `X.displayName = "..."` as part of `X`'s declaration, so components that are otherwise unused (and their imports) are removed when `addReactDisplayName` is enabled.
