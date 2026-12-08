---
'@atlaspack/core': patch
'@atlaspack/feature-flags': patch
---

Share one environment object per distinct environment when converting the v3 asset graph, instead of parsing a separate copy for every asset and dependency node. This lowers memory use when `environmentDeduplication` is off. Environment contents and ids are unchanged. The change is behind the `v3ShareEnvironments` feature flag, which is off by default.
