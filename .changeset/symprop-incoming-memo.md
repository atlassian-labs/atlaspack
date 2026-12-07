---
'@atlaspack/core': patch
---

Build each asset's incoming dependency list once per down pass of symbol propagation instead of once per visit. Shared assets with many importers were revisited once per importer. Symbol data is unchanged.
