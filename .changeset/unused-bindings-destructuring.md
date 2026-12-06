---
'@atlaspack/rust': patch
---

Fix unused bindings removal deleting declarations that are still referenced. A binding read only in a nested or array destructuring pattern (a default value, computed key or member expression target), or assigned only by a destructuring assignment or a `for...in`/`for...of` head, was removed and left a dangling reference that threw a `ReferenceError` at runtime.
