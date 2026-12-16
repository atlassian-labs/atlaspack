# @atlaspack/reporter-cli

## 2.18.9

### Patch Changes

- Updated dependencies [[`78541c2`](https://github.com/atlassian-labs/atlaspack/commit/78541c2c6b431e9079dc45453be336b8c2d2c47e)]:
  - @atlaspack/utils@3.4.9
  - @atlaspack/plugin@2.14.67
  - @atlaspack/types@2.15.57

## 2.18.8

### Patch Changes

- [#1153](https://github.com/atlassian-labs/atlaspack/pull/1153) [`0de569d`](https://github.com/atlassian-labs/atlaspack/commit/0de569d9e6bff51916f4ed753c4aa93a8549f428) Thanks [@jackbrown](https://github.com/jackbrown)! - Configure package publishing to use the forwarding registry with short-lived credentials.

- Updated dependencies [[`0de569d`](https://github.com/atlassian-labs/atlaspack/commit/0de569d9e6bff51916f4ed753c4aa93a8549f428)]:
  - @atlaspack/plugin@2.14.66
  - @atlaspack/types@2.15.56
  - @atlaspack/utils@3.4.8

## 2.18.7

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.4.7
  - @atlaspack/types@2.15.55
  - @atlaspack/plugin@2.14.65

## 2.18.6

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.4.6
  - @atlaspack/types@2.15.54
  - @atlaspack/plugin@2.14.64

## 2.18.5

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.4.5
  - @atlaspack/plugin@2.14.63
  - @atlaspack/types@2.15.53

## 2.18.4

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.4.4
  - @atlaspack/plugin@2.14.62
  - @atlaspack/types@2.15.52

## 2.18.3

### Patch Changes

- Updated dependencies [[`e898fda`](https://github.com/atlassian-labs/atlaspack/commit/e898fda7511d98e5597d847c4a32c028a8a24d6c)]:
  - @atlaspack/utils@3.4.3
  - @atlaspack/types@2.15.51
  - @atlaspack/plugin@2.14.61

## 2.18.2

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.4.2
  - @atlaspack/types@2.15.50
  - @atlaspack/plugin@2.14.60

## 2.18.1

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.4.1
  - @atlaspack/types@2.15.49
  - @atlaspack/plugin@2.14.59

## 2.18.0

### Minor Changes

- [#1053](https://github.com/atlassian-labs/atlaspack/pull/1053) [`71981ea`](https://github.com/atlassian-labs/atlaspack/commit/71981eac258f7e6dfb40ec4b202d194f71c64ff1) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add native build progress reporting.

  Fires `BuildProgressEvent` from Rust requests back to JS reporters via a fire-and-forget
  `ThreadsafeFunction` callback. Works in both `atlaspackV3` and `fullNative` build paths.

  Events:
  - `building` — per-asset progress from AssetGraphRequest (completeAssets / totalAssets)
  - `bundling` — once from BuildRequest before bundle graph creation
  - `packagingAndOptimizing` — ready for when native packaging is wired up

  Adds `BuildingProgressEvent` type and CLI reporter handling.

### Patch Changes

- Updated dependencies [[`71981ea`](https://github.com/atlassian-labs/atlaspack/commit/71981eac258f7e6dfb40ec4b202d194f71c64ff1)]:
  - @atlaspack/utils@3.4.0
  - @atlaspack/plugin@2.14.58
  - @atlaspack/types@2.15.48

## 2.17.39

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.3.9
  - @atlaspack/plugin@2.14.57
  - @atlaspack/types@2.15.47

## 2.17.38

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.3.8
  - @atlaspack/plugin@2.14.56
  - @atlaspack/types@2.15.46

## 2.17.37

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.3.7
  - @atlaspack/plugin@2.14.55
  - @atlaspack/types@2.15.45

## 2.17.36

### Patch Changes

- Updated dependencies [[`d8e984b`](https://github.com/atlassian-labs/atlaspack/commit/d8e984b7f6d04fa03707fa299bfd8b8bf9f58280)]:
  - @atlaspack/utils@3.3.6
  - @atlaspack/plugin@2.14.54
  - @atlaspack/types@2.15.44

## 2.17.35

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.3.5
  - @atlaspack/plugin@2.14.53
  - @atlaspack/types@2.15.43

## 2.17.34

### Patch Changes

- Updated dependencies []:
  - @atlaspack/plugin@2.14.52
  - @atlaspack/types@2.15.42
  - @atlaspack/utils@3.3.4

## 2.17.33

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.3.3
  - @atlaspack/types@2.15.41
  - @atlaspack/plugin@2.14.51

## 2.17.32

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.3.2
  - @atlaspack/plugin@2.14.50
  - @atlaspack/types@2.15.40

## 2.17.31

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.3.1
  - @atlaspack/plugin@2.14.49
  - @atlaspack/types@2.15.39

## 2.17.30

### Patch Changes

- Updated dependencies [[`47aa84e`](https://github.com/atlassian-labs/atlaspack/commit/47aa84e44c61066072a5bf3d57678565b9d2c5a3)]:
  - @atlaspack/utils@3.3.0
  - @atlaspack/types@2.15.38
  - @atlaspack/plugin@2.14.48

## 2.17.29

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.2.8
  - @atlaspack/types@2.15.37
  - @atlaspack/plugin@2.14.47

## 2.17.28

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.2.7
  - @atlaspack/plugin@2.14.46
  - @atlaspack/types@2.15.36

## 2.17.27

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.2.6
  - @atlaspack/plugin@2.14.45
  - @atlaspack/types@2.15.35

## 2.17.26

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.2.5
  - @atlaspack/plugin@2.14.44
  - @atlaspack/types@2.15.34

## 2.17.25

### Patch Changes

- Updated dependencies []:
  - @atlaspack/plugin@2.14.43
  - @atlaspack/types@2.15.33
  - @atlaspack/utils@3.2.4

## 2.17.24

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.2.3
  - @atlaspack/plugin@2.14.42
  - @atlaspack/types@2.15.32

## 2.17.23

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.2.2
  - @atlaspack/plugin@2.14.41
  - @atlaspack/types@2.15.31

## 2.17.22

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.2.1
  - @atlaspack/plugin@2.14.40
  - @atlaspack/types@2.15.30

## 2.17.21

### Patch Changes

- Updated dependencies [[`73168c2`](https://github.com/atlassian-labs/atlaspack/commit/73168c275a5d9abff9907bcf536b340bca1ed5f0), [`617a318`](https://github.com/atlassian-labs/atlaspack/commit/617a318ddc9419b38360257353fec50b9051ee13)]:
  - @atlaspack/utils@3.2.0
  - @atlaspack/plugin@2.14.39
  - @atlaspack/types@2.15.29

## 2.17.20

### Patch Changes

- Updated dependencies [[`7d7a55d`](https://github.com/atlassian-labs/atlaspack/commit/7d7a55dd6395ec391a2e4c33b3dec0d1ea477d4c)]:
  - @atlaspack/utils@3.1.2
  - @atlaspack/plugin@2.14.38
  - @atlaspack/types@2.15.28

## 2.17.19

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.1.1
  - @atlaspack/plugin@2.14.37
  - @atlaspack/types@2.15.27

## 2.17.18

### Patch Changes

- Updated dependencies [[`5776be2`](https://github.com/atlassian-labs/atlaspack/commit/5776be21f70a3f2b9471ba33da3ba1a883f21f1a)]:
  - @atlaspack/utils@3.1.0
  - @atlaspack/plugin@2.14.36
  - @atlaspack/types@2.15.26

## 2.17.17

### Patch Changes

- [#810](https://github.com/atlassian-labs/atlaspack/pull/810) [`c372f3f`](https://github.com/atlassian-labs/atlaspack/commit/c372f3fd6fce8200d5cf47f41bc7895c6cbb5558) Thanks [@benjervis](https://github.com/benjervis)! - Add the `scope-hosting-stats` debug tool to report on the percentage of assets that were able to be scope hoisted during the build.

- Updated dependencies [[`c372f3f`](https://github.com/atlassian-labs/atlaspack/commit/c372f3fd6fce8200d5cf47f41bc7895c6cbb5558), [`17dfea9`](https://github.com/atlassian-labs/atlaspack/commit/17dfea9e9f3169807808520df9c09ebf70dc8b10)]:
  - @atlaspack/utils@3.0.3
  - @atlaspack/plugin@2.14.35
  - @atlaspack/types@2.15.25

## 2.17.16

### Patch Changes

- Updated dependencies []:
  - @atlaspack/types@2.15.24
  - @atlaspack/utils@3.0.2
  - @atlaspack/plugin@2.14.34

## 2.17.15

### Patch Changes

- Updated dependencies [[`236e546`](https://github.com/atlassian-labs/atlaspack/commit/236e5465863dca6044a7191e05260a5b924c342e)]:
  - @atlaspack/utils@3.0.1
  - @atlaspack/types@2.15.23
  - @atlaspack/plugin@2.14.33

## 2.17.14

### Patch Changes

- [#793](https://github.com/atlassian-labs/atlaspack/pull/793) [`a4f887b`](https://github.com/atlassian-labs/atlaspack/commit/a4f887b8c45386b058650c41ad38ac675deee27d) Thanks [@benjervis](https://github.com/benjervis)! - Fixes the cliProgressReportingImprovements, which were previously being overwritten by the existing packaging messaging. With this fix, now only the progress messages are shown during packaging.

- Updated dependencies [[`1180103`](https://github.com/atlassian-labs/atlaspack/commit/118010351ed444f8178988afb3f77807154dd933)]:
  - @atlaspack/utils@3.0.0
  - @atlaspack/plugin@2.14.32
  - @atlaspack/types@2.15.22

## 2.17.13

### Patch Changes

- [#785](https://github.com/atlassian-labs/atlaspack/pull/785) [`0e7dd5e`](https://github.com/atlassian-labs/atlaspack/commit/0e7dd5ec6fbe05aa9e0bb5775a9d0975f206a922) Thanks [@matt-koko](https://github.com/matt-koko)! - We need to re-publish every package in Atlaspack with the corrected types field.

- Updated dependencies [[`0e7dd5e`](https://github.com/atlassian-labs/atlaspack/commit/0e7dd5ec6fbe05aa9e0bb5775a9d0975f206a922)]:
  - @atlaspack/plugin@2.14.31
  - @atlaspack/types@2.15.21
  - @atlaspack/utils@2.19.3

## 2.17.12

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.19.2
  - @atlaspack/plugin@2.14.30
  - @atlaspack/types@2.15.20

## 2.17.11

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.19.1
  - @atlaspack/plugin@2.14.29
  - @atlaspack/types@2.15.19

## 2.17.10

### Patch Changes

- Updated dependencies [[`f0349a6`](https://github.com/atlassian-labs/atlaspack/commit/f0349a6b9b04755088f121095ca6301a2ada3767)]:
  - @atlaspack/utils@2.19.0
  - @atlaspack/plugin@2.14.28
  - @atlaspack/types@2.15.18

## 2.17.9

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.18.4
  - @atlaspack/plugin@2.14.27
  - @atlaspack/types@2.15.17

## 2.17.8

### Patch Changes

- [#742](https://github.com/atlassian-labs/atlaspack/pull/742) [`ee040bb`](https://github.com/atlassian-labs/atlaspack/commit/ee040bb6428f29b57d892ddd8107e29077d08ffd) Thanks [@yamadapc](https://github.com/yamadapc)! - Internal changes and bug fixes to environmentDeduplication flag

- Updated dependencies [[`ee040bb`](https://github.com/atlassian-labs/atlaspack/commit/ee040bb6428f29b57d892ddd8107e29077d08ffd), [`889c65c`](https://github.com/atlassian-labs/atlaspack/commit/889c65cd25b811045e26a117e7404f694dde77a2)]:
  - @atlaspack/plugin@2.14.26
  - @atlaspack/types@2.15.16
  - @atlaspack/utils@2.18.3

## 2.17.7

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.18.2
  - @atlaspack/plugin@2.14.25
  - @atlaspack/types@2.15.15

## 2.17.6

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.18.1
  - @atlaspack/plugin@2.14.24
  - @atlaspack/types@2.15.14

## 2.17.5

### Patch Changes

- Updated dependencies [[`23d561e`](https://github.com/atlassian-labs/atlaspack/commit/23d561e51e68b0c38fd1ff4e4fb173e5e7b01cf2)]:
  - @atlaspack/utils@2.18.0
  - @atlaspack/types@2.15.13
  - @atlaspack/plugin@2.14.23

## 2.17.4

### Patch Changes

- [#720](https://github.com/atlassian-labs/atlaspack/pull/720) [`d2fd849`](https://github.com/atlassian-labs/atlaspack/commit/d2fd849770fe6305e9c694bd97b1bd905abd9d94) Thanks [@alshdavid](https://github.com/alshdavid)! - Migrate to TypeScript

- Updated dependencies [[`d2fd849`](https://github.com/atlassian-labs/atlaspack/commit/d2fd849770fe6305e9c694bd97b1bd905abd9d94)]:
  - @atlaspack/plugin@2.14.22
  - @atlaspack/types@2.15.12
  - @atlaspack/utils@2.17.4

## 2.17.3

### Patch Changes

- Updated dependencies []:
  - @atlaspack/types@2.15.11
  - @atlaspack/utils@2.17.3
  - @atlaspack/plugin@2.14.21

## 2.17.2

### Patch Changes

- Updated dependencies [[`daaa768`](https://github.com/atlassian-labs/atlaspack/commit/daaa7688786772d7e3713b71c5bba6b89ec704aa)]:
  - @atlaspack/plugin@2.14.20
  - @atlaspack/utils@2.17.2
  - @atlaspack/types@2.15.10

## 2.17.1

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.17.1
  - @atlaspack/types@2.15.9
  - @atlaspack/plugin@2.14.19

## 2.17.0

### Minor Changes

- [#693](https://github.com/atlassian-labs/atlaspack/pull/693) [`18a57cf`](https://github.com/atlassian-labs/atlaspack/commit/18a57cf8a4789b2de5ad8e2676f317a26cc91417) Thanks [@mattcompiles](https://github.com/mattcompiles)! - These packages should have been bumped in [pull request 691](https://github.com/atlassian-labs/atlaspack/pull/691).

  Rectifying by creating a new changeset now.

### Patch Changes

- [#645](https://github.com/atlassian-labs/atlaspack/pull/645) [`de23e0c`](https://github.com/atlassian-labs/atlaspack/commit/de23e0ce49d5504fe3947ac26640a3d951087da3) Thanks [@alshdavid](https://github.com/alshdavid)! - Updated build system and added some extra test-specific code

- [#682](https://github.com/atlassian-labs/atlaspack/pull/682) [`a5ed1b4`](https://github.com/atlassian-labs/atlaspack/commit/a5ed1b414498560f393ff491af4da25b6e8dde56) Thanks [@alshdavid](https://github.com/alshdavid)! - Updating build system

- Updated dependencies [[`dbb4072`](https://github.com/atlassian-labs/atlaspack/commit/dbb40721ebeb45990a14ba04e6b44e7f836fb32d), [`de23e0c`](https://github.com/atlassian-labs/atlaspack/commit/de23e0ce49d5504fe3947ac26640a3d951087da3), [`18a57cf`](https://github.com/atlassian-labs/atlaspack/commit/18a57cf8a4789b2de5ad8e2676f317a26cc91417), [`a5ed1b4`](https://github.com/atlassian-labs/atlaspack/commit/a5ed1b414498560f393ff491af4da25b6e8dde56)]:
  - @atlaspack/utils@2.17.0
  - @atlaspack/types@2.15.8
  - @atlaspack/plugin@2.14.18

## 2.16.1

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.16.1
  - @atlaspack/types@2.15.7
  - @atlaspack/plugin@2.14.17

## 2.16.0

### Minor Changes

- [#659](https://github.com/atlassian-labs/atlaspack/pull/659) [`30ee2cf`](https://github.com/atlassian-labs/atlaspack/commit/30ee2cfcd34cf2646ded0eda13fdb80a2a5de529) Thanks [@benjervis](https://github.com/benjervis)! - Add the `simple-cli-reporter` debug tool, which turns off the "print every bundle" output of the CLI reporter.

### Patch Changes

- Updated dependencies [[`30ee2cf`](https://github.com/atlassian-labs/atlaspack/commit/30ee2cfcd34cf2646ded0eda13fdb80a2a5de529)]:
  - @atlaspack/utils@2.16.0
  - @atlaspack/types@2.15.6
  - @atlaspack/plugin@2.14.16

## 2.15.11

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.15.3
  - @atlaspack/types@2.15.5
  - @atlaspack/plugin@2.14.15

## 2.15.10

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.15.2
  - @atlaspack/types@2.15.4
  - @atlaspack/plugin@2.14.14

## 2.15.9

### Patch Changes

- Updated dependencies []:
  - @atlaspack/types@2.15.3
  - @atlaspack/utils@2.15.1
  - @atlaspack/plugin@2.14.13

## 2.15.8

### Patch Changes

- Updated dependencies [[`e39c6cf`](https://github.com/atlassian-labs/atlaspack/commit/e39c6cf05f7e95ce5420dbcea66f401b1cbd397c)]:
  - @atlaspack/utils@2.15.0
  - @atlaspack/types@2.15.2
  - @atlaspack/plugin@2.14.12

## 2.15.7

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.11
  - @atlaspack/types@2.15.1
  - @atlaspack/plugin@2.14.11

## 2.15.6

### Patch Changes

- Updated dependencies [[`51aba5f`](https://github.com/atlassian-labs/atlaspack/commit/51aba5fc0e49235ee06bbc3c376f48c3e7da5c4b), [`1e32d4e`](https://github.com/atlassian-labs/atlaspack/commit/1e32d4eae6b3af3968e8a0ef97d35b4347fd4196)]:
  - @atlaspack/types@2.15.0
  - @atlaspack/plugin@2.14.10
  - @atlaspack/utils@2.14.10

## 2.15.5

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.9
  - @atlaspack/types@2.14.9
  - @atlaspack/plugin@2.14.9

## 2.15.4

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.8
  - @atlaspack/types@2.14.8
  - @atlaspack/plugin@2.14.8

## 2.15.3

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.7
  - @atlaspack/types@2.14.7
  - @atlaspack/plugin@2.14.7

## 2.15.2

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.6
  - @atlaspack/types@2.14.6
  - @atlaspack/plugin@2.14.6

## 2.15.1

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.5
  - @atlaspack/types@2.14.5
  - @atlaspack/plugin@2.14.5

## 2.15.0

### Minor Changes

- [#524](https://github.com/atlassian-labs/atlaspack/pull/524) [`41f62c4`](https://github.com/atlassian-labs/atlaspack/commit/41f62c4479595808d8426c1e674d69fbe1bf0d5e) Thanks [@yamadapc](https://github.com/yamadapc)! - Log the time it takes to write the cache

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.4
  - @atlaspack/types@2.14.4
  - @atlaspack/plugin@2.14.4

## 2.14.3

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.3
  - @atlaspack/types@2.14.3
  - @atlaspack/plugin@2.14.3

## 2.14.2

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@2.14.2
  - @atlaspack/types@2.14.2
  - @atlaspack/plugin@2.14.2

## 2.14.1

### Patch Changes

- [#450](https://github.com/atlassian-labs/atlaspack/pull/450) [`b9d41b1`](https://github.com/atlassian-labs/atlaspack/commit/b9d41b175ad5771651a5b0278a5a0147e669234a) Thanks [@benjervis](https://github.com/benjervis)! - Remove the Atlaspack engines compatibility check

- [#478](https://github.com/atlassian-labs/atlaspack/pull/478) [`570493b`](https://github.com/atlassian-labs/atlaspack/commit/570493beaf754e7985aebc7daaaf6dfcfa8fe56b) Thanks [@yamadapc](https://github.com/yamadapc)! - The first attempt at Version Packages didn't include the built artifacts.
  This has hopefully been fixed, so this change will force those packages to re-release.
- Updated dependencies [[`ce13d5e`](https://github.com/atlassian-labs/atlaspack/commit/ce13d5e885d55518ee6318e7a72e3a6e4e5126f2), [`570493b`](https://github.com/atlassian-labs/atlaspack/commit/570493beaf754e7985aebc7daaaf6dfcfa8fe56b)]:
  - @atlaspack/utils@2.14.1
  - @atlaspack/plugin@2.14.1
  - @atlaspack/types@2.14.1

## 2.14.0

### Minor Changes

- [#339](https://github.com/atlassian-labs/atlaspack/pull/339) [`bfe81e5`](https://github.com/atlassian-labs/atlaspack/commit/bfe81e551c4e4bb2cac7fc4745222e66962c1728) Thanks [@yamadapc](https://github.com/yamadapc)! - Update cache invalidation metrics with build type

### Patch Changes

- [#414](https://github.com/atlassian-labs/atlaspack/pull/414) [`eff9809`](https://github.com/atlassian-labs/atlaspack/commit/eff98093703b9999a511b87a19562f5aaccfcb53) Thanks [@alshdavid](https://github.com/alshdavid)! - Added type:commonjs to package.json files

- [#366](https://github.com/atlassian-labs/atlaspack/pull/366) [`4812d0f`](https://github.com/atlassian-labs/atlaspack/commit/4812d0f7400af0f8416f1b7175ecb87700860a68) Thanks [@alshdavid](https://github.com/alshdavid)! - Added NapiWorkerPool

- Updated dependencies [[`bfe81e5`](https://github.com/atlassian-labs/atlaspack/commit/bfe81e551c4e4bb2cac7fc4745222e66962c1728), [`4837b69`](https://github.com/atlassian-labs/atlaspack/commit/4837b6988e56ca842a24797b796160964d3696ce), [`eff9809`](https://github.com/atlassian-labs/atlaspack/commit/eff98093703b9999a511b87a19562f5aaccfcb53)]:
  - @atlaspack/plugin@2.14.0
  - @atlaspack/types@2.14.0
  - @atlaspack/utils@2.14.0

## 2.13.1

### Patch Changes

- [`3ddd868`](https://github.com/atlassian-labs/atlaspack/commit/3ddd8682a6edb5c6a35357cfa3ade5741aff5f06) Thanks [@yamadapc](https://github.com/yamadapc)! - Add identifier registry and VCS tracing

- Updated dependencies [[`3ddd868`](https://github.com/atlassian-labs/atlaspack/commit/3ddd8682a6edb5c6a35357cfa3ade5741aff5f06)]:
  - @atlaspack/plugin@2.13.1
  - @atlaspack/types@2.13.1
  - @atlaspack/utils@2.13.1

## 2.13.0

### Minor Changes

- [#335](https://github.com/atlassian-labs/atlaspack/pull/335) [`b4dbd4d`](https://github.com/atlassian-labs/atlaspack/commit/b4dbd4d5b23d1b7aa3fcdf59cc7bc8bedd3a59cf) Thanks [@yamadapc](https://github.com/yamadapc)! - Initial changeset release

### Patch Changes

- Updated dependencies [[`b4dbd4d`](https://github.com/atlassian-labs/atlaspack/commit/b4dbd4d5b23d1b7aa3fcdf59cc7bc8bedd3a59cf)]:
  - @atlaspack/plugin@2.13.0
  - @atlaspack/types@2.13.0
  - @atlaspack/utils@2.13.0
