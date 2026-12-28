---
'@atlaspack/core': patch
'@atlaspack/feature-flags': patch
'@atlaspack/fs': patch
'@atlaspack/rust': patch
---

Enable `vcsCompactYarnLock` to restore VCS build caches when compact Yarn lockfiles omit npm or workspace resolutions. The flag also includes the underlying error in cache-load warnings.
