# @atlaspack/transformer-compiled-css-in-js

## 1.0.2

### Patch Changes

- Updated dependencies [[`5d9961c`](https://github.com/atlassian-labs/atlaspack/commit/5d9961ccb49c23664c01e55a5d38c2108cfcc9f5), [`66af2c5`](https://github.com/atlassian-labs/atlaspack/commit/66af2c51388e884aab7f393bf7ea36a8a7042170), [`4037a5b`](https://github.com/atlassian-labs/atlaspack/commit/4037a5b97bba49e0659289fc39bbd829d553d8ac), [`5ddeefd`](https://github.com/atlassian-labs/atlaspack/commit/5ddeefd853a13647b7c7f7c72caad35a797ac115), [`8d546cd`](https://github.com/atlassian-labs/atlaspack/commit/8d546cdfb3d6f08b140961a357791ff348158505), [`fab58e2`](https://github.com/atlassian-labs/atlaspack/commit/fab58e2b4814429a0a8eb7f8534107198cefff39), [`2f03c9d`](https://github.com/atlassian-labs/atlaspack/commit/2f03c9d0de522fef6c32c7696669eeabeb528fa6), [`78541c2`](https://github.com/atlassian-labs/atlaspack/commit/78541c2c6b431e9079dc45453be336b8c2d2c47e)]:
  - @atlaspack/feature-flags@2.31.5
  - @atlaspack/rust@4.0.2
  - @atlaspack/source-map@3.3.11
  - @atlaspack/utils@3.4.9
  - @atlaspack/transformer-js@20.1.3
  - @atlaspack/plugin@2.14.67

## 1.0.1

### Patch Changes

- [#1153](https://github.com/atlassian-labs/atlaspack/pull/1153) [`0de569d`](https://github.com/atlassian-labs/atlaspack/commit/0de569d9e6bff51916f4ed753c4aa93a8549f428) Thanks [@jackbrown](https://github.com/jackbrown)! - Configure package publishing to use the forwarding registry with short-lived credentials.

- Updated dependencies [[`02f585c`](https://github.com/atlassian-labs/atlaspack/commit/02f585c489d7399f15f2ccf7c3b0510b07438102), [`0de569d`](https://github.com/atlassian-labs/atlaspack/commit/0de569d9e6bff51916f4ed753c4aa93a8549f428), [`e600069`](https://github.com/atlassian-labs/atlaspack/commit/e600069e93943cc63d1febeb40b022713508f72c)]:
  - @atlaspack/feature-flags@2.31.4
  - @atlaspack/transformer-js@20.1.2
  - @atlaspack/rust@4.0.1
  - @atlaspack/diagnostic@2.14.5
  - @atlaspack/plugin@2.14.66
  - @atlaspack/source-map@3.3.10
  - @atlaspack/utils@3.4.8

## 1.0.0

### Major Changes

- [#1115](https://github.com/atlassian-labs/atlaspack/pull/1115) [`91dd26c`](https://github.com/atlassian-labs/atlaspack/commit/91dd26c1ecf6e9045ca08759b60d41707d60de2a) Thanks [@pancaspe87](https://github.com/pancaspe87)! - Remove unused `classNameCompressionMap` option and `ac` runtime helper.

  The `classNameCompressionMap` option was never used in production by any Atlassian product. It has been removed alongside the `ac()` runtime helper and the related `compress-class-names-for-runtime` and `get-runtime-class-name-library` utilities.

  All class name merging now unconditionally uses `ax()`.

  **Breaking change:** If you were setting `classNameCompressionMap` in your transformer config, remove it. The option no longer exists.

### Minor Changes

- [#1119](https://github.com/atlassian-labs/atlaspack/pull/1119) [`b4f16b8`](https://github.com/atlassian-labs/atlaspack/commit/b4f16b83c1759a7b06d0aaf1e6eb3d940dfa46d4) Thanks [@pancaspe87](https://github.com/pancaspe87)! - Add an opt-in `collisionResistantHash` option to the Compiled CSS-in-JS transformer.

  When enabled, atomic class names are generated using a base-62 fixed-width hash (`_<6-char group><4-char value>`, 11 chars) instead of the legacy base-36 truncated hash (`_<4><4>`, 9 chars). This eliminates the group-hash collisions that can cause `ax()` to incorrectly de-duplicate unrelated declarations.

  The option defaults to `false`, so output is byte-for-byte unchanged unless it is explicitly enabled. The two formats are length-disjoint, so legacy (9-char) and new (11-char) classes can safely co-exist on the same page during migration. The base-62 hash matches the reference implementation in `@compiled/css`.

### Patch Changes

- [#1121](https://github.com/atlassian-labs/atlaspack/pull/1121) [`861d54c`](https://github.com/atlassian-labs/atlaspack/commit/861d54c89eb0bcad763cceebaa35c97ea1c511bc) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - Add support for TSSatisfies in css/cssMap

- Updated dependencies [[`b4f16b8`](https://github.com/atlassian-labs/atlaspack/commit/b4f16b83c1759a7b06d0aaf1e6eb3d940dfa46d4), [`9dc423e`](https://github.com/atlassian-labs/atlaspack/commit/9dc423e24e61744b667981b4c4bd2bafc77b47df), [`91dd26c`](https://github.com/atlassian-labs/atlaspack/commit/91dd26c1ecf6e9045ca08759b60d41707d60de2a), [`861d54c`](https://github.com/atlassian-labs/atlaspack/commit/861d54c89eb0bcad763cceebaa35c97ea1c511bc)]:
  - @atlaspack/rust@4.0.0
  - @atlaspack/transformer-js@20.1.1
  - @atlaspack/source-map@3.3.9
  - @atlaspack/utils@3.4.7
  - @atlaspack/plugin@2.14.65

## 0.3.10

### Patch Changes

- Updated dependencies [[`c97de81`](https://github.com/atlassian-labs/atlaspack/commit/c97de81b0b4b866bef4396e9131f37ffd273258d)]:
  - @atlaspack/transformer-js@20.1.0
  - @atlaspack/rust@3.30.0
  - @atlaspack/source-map@3.3.8
  - @atlaspack/utils@3.4.6
  - @atlaspack/plugin@2.14.64

## 0.3.9

### Patch Changes

- Updated dependencies []:
  - @atlaspack/transformer-js@20.0.0

## 0.3.8

### Patch Changes

- Updated dependencies [[`c4a3b39`](https://github.com/atlassian-labs/atlaspack/commit/c4a3b399c70a434625626af3f7e9b666045cdf39), [`ccc18b0`](https://github.com/atlassian-labs/atlaspack/commit/ccc18b02f7fc280995d2fe4698afb66e6e2c2b60)]:
  - @atlaspack/feature-flags@2.31.3
  - @atlaspack/rust@3.29.2
  - @atlaspack/utils@3.4.5
  - @atlaspack/transformer-js@19.0.5
  - @atlaspack/source-map@3.3.7
  - @atlaspack/plugin@2.14.63

## 0.3.7

### Patch Changes

- Updated dependencies [[`39b1fdf`](https://github.com/atlassian-labs/atlaspack/commit/39b1fdf59d317a9e862dceba0495dda9f1fda77c)]:
  - @atlaspack/transformer-js@19.0.4
  - @atlaspack/feature-flags@2.31.2
  - @atlaspack/rust@3.29.1
  - @atlaspack/utils@3.4.4
  - @atlaspack/source-map@3.3.6
  - @atlaspack/plugin@2.14.62

## 0.3.6

### Patch Changes

- Updated dependencies [[`07edc83`](https://github.com/atlassian-labs/atlaspack/commit/07edc83079f6a752b09b28a9fe8b45f6523f0f81), [`e898fda`](https://github.com/atlassian-labs/atlaspack/commit/e898fda7511d98e5597d847c4a32c028a8a24d6c), [`3ff901a`](https://github.com/atlassian-labs/atlaspack/commit/3ff901a222d5e077a3bb96031a89c3b5173ece69), [`e8fe5c0`](https://github.com/atlassian-labs/atlaspack/commit/e8fe5c0070f0d92d68f98902edcc96dc82c1e52d), [`ff7e3f0`](https://github.com/atlassian-labs/atlaspack/commit/ff7e3f08c3977b0d9b9edfe739a8e596abbdd729), [`508e15c`](https://github.com/atlassian-labs/atlaspack/commit/508e15c7acd187703bade4d613ca7f5739ae3af7), [`34c7cec`](https://github.com/atlassian-labs/atlaspack/commit/34c7cecebae240f11f36971b4eeaeaaf579531c9), [`5256d37`](https://github.com/atlassian-labs/atlaspack/commit/5256d37a88334554ae78456622389c97f66a2196)]:
  - @atlaspack/rust@3.29.0
  - @atlaspack/utils@3.4.3
  - @atlaspack/feature-flags@2.31.1
  - @atlaspack/transformer-js@19.0.3
  - @atlaspack/source-map@3.3.5
  - @atlaspack/plugin@2.14.61

## 0.3.5

### Patch Changes

- Updated dependencies [[`7d1839c`](https://github.com/atlassian-labs/atlaspack/commit/7d1839cc7cf0225dd35afecb68109a11fd931f2b)]:
  - @atlaspack/rust@3.28.0
  - @atlaspack/source-map@3.3.4
  - @atlaspack/utils@3.4.2
  - @atlaspack/transformer-js@19.0.2
  - @atlaspack/plugin@2.14.60

## 0.3.4

### Patch Changes

- Updated dependencies [[`a958853`](https://github.com/atlassian-labs/atlaspack/commit/a958853ae3de2812bfd032357e9fa7cab6a1ddb6), [`0f5c1ef`](https://github.com/atlassian-labs/atlaspack/commit/0f5c1eff9138728168231efa66202a8d844c33ef)]:
  - @atlaspack/rust@3.27.0
  - @atlaspack/source-map@3.3.3
  - @atlaspack/utils@3.4.1
  - @atlaspack/transformer-js@19.0.1
  - @atlaspack/plugin@2.14.59

## 0.3.3

### Patch Changes

- Updated dependencies [[`ffa1e42`](https://github.com/atlassian-labs/atlaspack/commit/ffa1e4276c22cc48b6be45ac81df8adde85f2237), [`ea9730d`](https://github.com/atlassian-labs/atlaspack/commit/ea9730dd953d0512c2ab97cbba810e7a297a29a6), [`939d5bd`](https://github.com/atlassian-labs/atlaspack/commit/939d5bd41b3bcb5508f58ca41165d48122762e26), [`71981ea`](https://github.com/atlassian-labs/atlaspack/commit/71981eac258f7e6dfb40ec4b202d194f71c64ff1), [`0bb5830`](https://github.com/atlassian-labs/atlaspack/commit/0bb5830d1a7800e673f21ab020cd86bef873df9c), [`cba96b1`](https://github.com/atlassian-labs/atlaspack/commit/cba96b1a15c07703ee104bf2a2888cc715575cbd)]:
  - @atlaspack/rust@3.26.0
  - @atlaspack/transformer-js@19.0.0
  - @atlaspack/utils@3.4.0
  - @atlaspack/source-map@3.3.2
  - @atlaspack/plugin@2.14.58

## 0.3.2

### Patch Changes

- Updated dependencies [[`c80be61`](https://github.com/atlassian-labs/atlaspack/commit/c80be618e42014208fed60b7a2dccc2e47d53aed), [`2d3c616`](https://github.com/atlassian-labs/atlaspack/commit/2d3c616bb2ebef55d6850e8ca9eedf13c72f5386)]:
  - @atlaspack/feature-flags@2.31.0
  - @atlaspack/rust@3.25.0
  - @atlaspack/utils@3.3.9
  - @atlaspack/transformer-js@18.0.0
  - @atlaspack/source-map@3.3.1
  - @atlaspack/plugin@2.14.57

## 0.3.1

### Patch Changes

- Updated dependencies [[`f7878b2`](https://github.com/atlassian-labs/atlaspack/commit/f7878b2f19a0a3bbd0e79d0b4a4e1479646043b7), [`22bb49c`](https://github.com/atlassian-labs/atlaspack/commit/22bb49c5708798d259f98c8b5c10850b2f4f5f1b), [`bddd21a`](https://github.com/atlassian-labs/atlaspack/commit/bddd21a5313974ca333c02b2da1c6f85d1afaaea), [`de388ff`](https://github.com/atlassian-labs/atlaspack/commit/de388ff76d39dece97ad475fcccdb6efb6283bfc)]:
  - @atlaspack/rust@3.24.1
  - @atlaspack/source-map@3.3.0
  - @atlaspack/utils@3.3.8
  - @atlaspack/transformer-js@17.0.0
  - @atlaspack/plugin@2.14.56

## 0.3.0

### Minor Changes

- [#1037](https://github.com/atlassian-labs/atlaspack/pull/1037) [`ecf8b79`](https://github.com/atlassian-labs/atlaspack/commit/ecf8b7931c5516df2117d525cefff5d7e1d20bee) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Improve diagnostics detail and add stack traces

### Patch Changes

- Updated dependencies [[`06bb8c1`](https://github.com/atlassian-labs/atlaspack/commit/06bb8c14657722658c55283835f23ed7e7c6ecb4), [`a2d8e7a`](https://github.com/atlassian-labs/atlaspack/commit/a2d8e7a2444a1d6502239de8b8ceab4227270ec7), [`f9aec27`](https://github.com/atlassian-labs/atlaspack/commit/f9aec2736d27afa7a1f2a9701d46e29e566ab352), [`ecf8b79`](https://github.com/atlassian-labs/atlaspack/commit/ecf8b7931c5516df2117d525cefff5d7e1d20bee), [`93ec107`](https://github.com/atlassian-labs/atlaspack/commit/93ec10729ad5a328b4320955357339746cd472f3), [`a2c5747`](https://github.com/atlassian-labs/atlaspack/commit/a2c574770d2e616576e817801842576ead072532), [`f216e22`](https://github.com/atlassian-labs/atlaspack/commit/f216e227e0aca8a3944f66267d3f75238c732802), [`e88b258`](https://github.com/atlassian-labs/atlaspack/commit/e88b25808a181fafbe98e5ca278b35bfc0197caf), [`ad3c822`](https://github.com/atlassian-labs/atlaspack/commit/ad3c8223ab1abce9e8da81239cc56f27d37c7cad), [`936209f`](https://github.com/atlassian-labs/atlaspack/commit/936209f3c6c201288720dd62b61e1f538368268c), [`857962a`](https://github.com/atlassian-labs/atlaspack/commit/857962a352bb0aebaf74a8765e8c44d7e875a4e9)]:
  - @atlaspack/transformer-js@16.0.0
  - @atlaspack/rust@3.24.0
  - @atlaspack/feature-flags@2.30.1
  - @atlaspack/source-map@3.2.10
  - @atlaspack/utils@3.3.7
  - @atlaspack/plugin@2.14.55

## 0.2.3

### Patch Changes

- Updated dependencies [[`c4082ba`](https://github.com/atlassian-labs/atlaspack/commit/c4082ba3fc1a9328a2e5f23195d5972fbc5d10c8), [`d8e984b`](https://github.com/atlassian-labs/atlaspack/commit/d8e984b7f6d04fa03707fa299bfd8b8bf9f58280), [`ca78e1d`](https://github.com/atlassian-labs/atlaspack/commit/ca78e1d2007bfecd267b283d66a73f3695da4234), [`94e1a58`](https://github.com/atlassian-labs/atlaspack/commit/94e1a58a1a8ed5a4e329745d8a7e6a9530b5cb11), [`4c1f39a`](https://github.com/atlassian-labs/atlaspack/commit/4c1f39a911acaefd630d877af1ae5a039931662f), [`fcf7ec5`](https://github.com/atlassian-labs/atlaspack/commit/fcf7ec56fea644e21f7a67d649e6efd1f03c4a6e), [`45a0dc5`](https://github.com/atlassian-labs/atlaspack/commit/45a0dc530fd9472dbfdebcbb05f1aad812ab3b23)]:
  - @atlaspack/rust@3.23.0
  - @atlaspack/feature-flags@2.30.0
  - @atlaspack/transformer-js@15.0.0
  - @atlaspack/utils@3.3.6
  - @atlaspack/source-map@3.2.9
  - @atlaspack/plugin@2.14.54

## 0.2.2

### Patch Changes

- Updated dependencies [[`95914a7`](https://github.com/atlassian-labs/atlaspack/commit/95914a7f33f9370cdb0c8a3fd6845c042911af59), [`883c107`](https://github.com/atlassian-labs/atlaspack/commit/883c107e60dab2f459e27342017c54e3a7db8bc5), [`1815c2c`](https://github.com/atlassian-labs/atlaspack/commit/1815c2ce48e32f4df97ccdd668fd650fc79d1051)]:
  - @atlaspack/rust@3.22.1
  - @atlaspack/transformer-js@14.0.1
  - @atlaspack/feature-flags@2.29.1
  - @atlaspack/source-map@3.2.8
  - @atlaspack/utils@3.3.5
  - @atlaspack/plugin@2.14.53

## 0.2.1

### Patch Changes

- Updated dependencies [[`e058f0e`](https://github.com/atlassian-labs/atlaspack/commit/e058f0e7a0423ba9373e85a7dbd5c1dd43b47916), [`053e375`](https://github.com/atlassian-labs/atlaspack/commit/053e3754c08c5b5dc239e9f7267df289cbbf31ab), [`25c976e`](https://github.com/atlassian-labs/atlaspack/commit/25c976e01c30e536fb1027eab5b17594c604efff), [`1a86b65`](https://github.com/atlassian-labs/atlaspack/commit/1a86b657868ee881ca5acc68661cca208ac37779), [`349b19c`](https://github.com/atlassian-labs/atlaspack/commit/349b19c3aca2ccb1ffb5cdcdc74890f4b62228be), [`9959efe`](https://github.com/atlassian-labs/atlaspack/commit/9959efe30699a2de3b69275be7ecb47afe81c0b6)]:
  - @atlaspack/rust@3.22.0
  - @atlaspack/transformer-js@14.0.0
  - @atlaspack/feature-flags@2.29.0
  - @atlaspack/plugin@2.14.52
  - @atlaspack/utils@3.3.4
  - @atlaspack/source-map@3.2.7

## 0.2.0

### Minor Changes

- [#981](https://github.com/atlassian-labs/atlaspack/pull/981) [`783118c`](https://github.com/atlassian-labs/atlaspack/commit/783118c772f45a0cf6a3b6b447fb9a0e225b25a6) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Fix errant file content exclusions from native Compiled
  Small refactor for some external Compiled dependencies to insourced

### Patch Changes

- [#978](https://github.com/atlassian-labs/atlaspack/pull/978) [`59e1345`](https://github.com/atlassian-labs/atlaspack/commit/59e1345f84f43e0632d434ab42c06bf748241985) Thanks [@JakeLane](https://github.com/JakeLane)! - Fix group normalisation in Compiled CSS-in-JS SWC plugin

- Updated dependencies [[`a631dcd`](https://github.com/atlassian-labs/atlaspack/commit/a631dcd961112db072b0f8de0831efd178f355a7), [`e9dce31`](https://github.com/atlassian-labs/atlaspack/commit/e9dce3168a8e6727a994bf2a6ac6041eb29f6027), [`59e1345`](https://github.com/atlassian-labs/atlaspack/commit/59e1345f84f43e0632d434ab42c06bf748241985), [`3a3885c`](https://github.com/atlassian-labs/atlaspack/commit/3a3885cb08e26752c65c7f64c6dc38abd488d036), [`783118c`](https://github.com/atlassian-labs/atlaspack/commit/783118c772f45a0cf6a3b6b447fb9a0e225b25a6), [`fcaf517`](https://github.com/atlassian-labs/atlaspack/commit/fcaf517010d15c9300393bcad3f9b465689d9d16)]:
  - @atlaspack/rust@3.21.0
  - @atlaspack/transformer-js@13.1.0
  - @atlaspack/source-map@3.2.6
  - @atlaspack/utils@3.3.3
  - @atlaspack/plugin@2.14.51

## 0.1.1

### Patch Changes

- [#974](https://github.com/atlassian-labs/atlaspack/pull/974) [`43adda0`](https://github.com/atlassian-labs/atlaspack/commit/43adda06bf3b6a404b54f8ba2a3b810d92e61d75) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Fix Compiled sheet hoisting indices

- Updated dependencies [[`e8ea59b`](https://github.com/atlassian-labs/atlaspack/commit/e8ea59beabb4b4fef647dc9ebea3519b6d56d7b5), [`3753cb1`](https://github.com/atlassian-labs/atlaspack/commit/3753cb1bf9155eaf3a1a8f952886864682738647), [`8826fd0`](https://github.com/atlassian-labs/atlaspack/commit/8826fd02c29c9c67cf0c80da41f424257fbdef93), [`225683f`](https://github.com/atlassian-labs/atlaspack/commit/225683f7c59355da53b7004d2b8596701ce3af41), [`43adda0`](https://github.com/atlassian-labs/atlaspack/commit/43adda06bf3b6a404b54f8ba2a3b810d92e61d75), [`dbcaabb`](https://github.com/atlassian-labs/atlaspack/commit/dbcaabbf15d4fbc8ecd9c0be58cf7b2317eebfc4)]:
  - @atlaspack/rust@3.20.0
  - @atlaspack/feature-flags@2.28.0
  - @atlaspack/transformer-js@13.0.0
  - @atlaspack/source-map@3.2.5
  - @atlaspack/utils@3.3.2
  - @atlaspack/plugin@2.14.50

## 0.1.0

### Minor Changes

- [#921](https://github.com/atlassian-labs/atlaspack/pull/921) [`f33f9c4`](https://github.com/atlassian-labs/atlaspack/commit/f33f9c48dd24b319df352d197e4a83cbb1b053bc) Thanks [@JakeLane](https://github.com/JakeLane)! - Update Compiled CSS-in-JS SWC transformer to be more accurate

- [#963](https://github.com/atlassian-labs/atlaspack/pull/963) [`53da216`](https://github.com/atlassian-labs/atlaspack/commit/53da216320e19c9b71b001386eb420d05f111db8) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Fix non-hex numbers being abbreviated in native Compiled

### Patch Changes

- Updated dependencies [[`fc3adc0`](https://github.com/atlassian-labs/atlaspack/commit/fc3adc098f583e40d6d7687412cac6dde7cbb3f3), [`f33f9c4`](https://github.com/atlassian-labs/atlaspack/commit/f33f9c48dd24b319df352d197e4a83cbb1b053bc), [`e15fb6c`](https://github.com/atlassian-labs/atlaspack/commit/e15fb6c885c6354c6c02283de35ce18abc8c9e18), [`53da216`](https://github.com/atlassian-labs/atlaspack/commit/53da216320e19c9b71b001386eb420d05f111db8)]:
  - @atlaspack/rust@3.19.0
  - @atlaspack/feature-flags@2.27.7
  - @atlaspack/transformer-js@12.1.1
  - @atlaspack/source-map@3.2.4
  - @atlaspack/utils@3.3.1
  - @atlaspack/plugin@2.14.49

## 0.0.14

### Patch Changes

- Updated dependencies [[`47aa84e`](https://github.com/atlassian-labs/atlaspack/commit/47aa84e44c61066072a5bf3d57678565b9d2c5a3), [`564fb4f`](https://github.com/atlassian-labs/atlaspack/commit/564fb4fecc2a20bdeb951863a8fac29b618d91b7), [`9df722c`](https://github.com/atlassian-labs/atlaspack/commit/9df722c38b225054883693ba9731344f701767a7), [`c31090c`](https://github.com/atlassian-labs/atlaspack/commit/c31090c9025f35d3fa8561b42dca170853a32e6f), [`565bab3`](https://github.com/atlassian-labs/atlaspack/commit/565bab3771cc334659d873cabff4cdfac0860cc7), [`34b01ec`](https://github.com/atlassian-labs/atlaspack/commit/34b01ec03e2264bd617be000465821e1ed11eae5), [`6e5fec1`](https://github.com/atlassian-labs/atlaspack/commit/6e5fec1406c53257be7e7fbe06c028beda70fcf1), [`e4e5522`](https://github.com/atlassian-labs/atlaspack/commit/e4e55222422d8c73653d3ea09f1a0d13946345b9)]:
  - @atlaspack/utils@3.3.0
  - @atlaspack/rust@3.18.0
  - @atlaspack/feature-flags@2.27.6
  - @atlaspack/source-map@3.2.3
  - @atlaspack/plugin@2.14.48

## 0.0.13

### Patch Changes

- Updated dependencies [[`7cb8569`](https://github.com/atlassian-labs/atlaspack/commit/7cb85698143e381fcb887173b2bfd15f0aea7918), [`695339e`](https://github.com/atlassian-labs/atlaspack/commit/695339e4fd46df9590013c2ef4de74cb22225927)]:
  - @atlaspack/rust@3.17.0
  - @atlaspack/source-map@3.2.2
  - @atlaspack/utils@3.2.8
  - @atlaspack/plugin@2.14.47

## 0.0.12

### Patch Changes

- Updated dependencies [[`515149d`](https://github.com/atlassian-labs/atlaspack/commit/515149d0a0767d844af803efdc611646780ad0fe), [`02cc8b3`](https://github.com/atlassian-labs/atlaspack/commit/02cc8b32c06ca6b51806b33f6f707ca06e55e957), [`02cc8b3`](https://github.com/atlassian-labs/atlaspack/commit/02cc8b32c06ca6b51806b33f6f707ca06e55e957)]:
  - @atlaspack/rust@3.16.0
  - @atlaspack/feature-flags@2.27.5
  - @atlaspack/source-map@3.2.1
  - @atlaspack/utils@3.2.7
  - @atlaspack/plugin@2.14.46

## 0.0.11

### Patch Changes

- Updated dependencies [[`793e78c`](https://github.com/atlassian-labs/atlaspack/commit/793e78c68eed25032e686f70cd77ea3601409b35)]:
  - @atlaspack/feature-flags@2.27.4
  - @atlaspack/utils@3.2.6
  - @atlaspack/plugin@2.14.45

## 0.0.10

### Patch Changes

- Updated dependencies [[`362a85d`](https://github.com/atlassian-labs/atlaspack/commit/362a85deb9722f769eeb5099bae915f8b858a126), [`c81b368`](https://github.com/atlassian-labs/atlaspack/commit/c81b368db20af701d9e019a11272b138f9cfe080)]:
  - @atlaspack/rust@3.15.0
  - @atlaspack/source-map@3.2.0
  - @atlaspack/utils@3.2.5
  - @atlaspack/plugin@2.14.44

## 0.0.9

### Patch Changes

- Updated dependencies []:
  - @atlaspack/plugin@2.14.43
  - @atlaspack/utils@3.2.4

## 0.0.8

### Patch Changes

- Updated dependencies [[`787290a`](https://github.com/atlassian-labs/atlaspack/commit/787290a63b3f781e7af86097201dfdb5a36c8551), [`cbb66a5`](https://github.com/atlassian-labs/atlaspack/commit/cbb66a554f7ad679fd4dfc9e2bf2d5abb859f846), [`7815a93`](https://github.com/atlassian-labs/atlaspack/commit/7815a931b18983c3f34a39990b2f4b8b86855cc6), [`25aa273`](https://github.com/atlassian-labs/atlaspack/commit/25aa2735f4db920960de3d65d3a427775086b7d5), [`9468e16`](https://github.com/atlassian-labs/atlaspack/commit/9468e164e8ca20a5e8f552f5dc203aa3716cb154), [`e55c80c`](https://github.com/atlassian-labs/atlaspack/commit/e55c80cd0ae3cc40356fe063cb7d45fbb9095356)]:
  - @atlaspack/rust@3.14.0
  - @atlaspack/feature-flags@2.27.3
  - @atlaspack/source-map@3.1.3
  - @atlaspack/utils@3.2.3
  - @atlaspack/plugin@2.14.42

## 0.0.7

### Patch Changes

- Updated dependencies [[`96f1d7f`](https://github.com/atlassian-labs/atlaspack/commit/96f1d7f3efef12ce4f5966e34d00b299fcefb4dd), [`f6fc5e2`](https://github.com/atlassian-labs/atlaspack/commit/f6fc5e2acc30720f9a9676dfbc02bf780066653b), [`91738fd`](https://github.com/atlassian-labs/atlaspack/commit/91738fd77cb6b3b7acc93e799327ec283d27f7c0), [`38f3569`](https://github.com/atlassian-labs/atlaspack/commit/38f3569a7024357c43274666312bc6d024bfe5f9), [`3f6a3b8`](https://github.com/atlassian-labs/atlaspack/commit/3f6a3b8df4589fd4d65c072281c7f33bd37341d6), [`96f1d7f`](https://github.com/atlassian-labs/atlaspack/commit/96f1d7f3efef12ce4f5966e34d00b299fcefb4dd), [`d8024ce`](https://github.com/atlassian-labs/atlaspack/commit/d8024ce5c9ced1a9bc39144c979138be3a12b2fb), [`308e7ff`](https://github.com/atlassian-labs/atlaspack/commit/308e7ff979c05c1ae97fe6b08a65666b53d86cc7), [`d98c992`](https://github.com/atlassian-labs/atlaspack/commit/d98c992a56121a4f9f6a011ced5e103f96fe3999)]:
  - @atlaspack/rust@3.13.0
  - @atlaspack/source-map@3.1.2
  - @atlaspack/feature-flags@2.27.2
  - @atlaspack/utils@3.2.2
  - @atlaspack/plugin@2.14.41

## 0.0.6

### Patch Changes

- [#887](https://github.com/atlassian-labs/atlaspack/pull/887) [`042cd95`](https://github.com/atlassian-labs/atlaspack/commit/042cd95a32ad38cd02d57aa3344c36d4e7ab8f9c) Thanks [@JakeLane](https://github.com/JakeLane)! - Add safe asset gating with contenthash for Compiled CSS-in-JS

- Updated dependencies [[`a884bd2`](https://github.com/atlassian-labs/atlaspack/commit/a884bd2a6bd6f37d088fb886dd9b88e85328501b), [`25fee72`](https://github.com/atlassian-labs/atlaspack/commit/25fee723d2228d0482ec8a8f1b8379ccd2977ce7), [`6fac01d`](https://github.com/atlassian-labs/atlaspack/commit/6fac01dbb1bfc5b971176c1a1c008297bf4b8f91), [`2f3af93`](https://github.com/atlassian-labs/atlaspack/commit/2f3af9374bcc082e6f4835f6f5a2b98e32ea45b4), [`432d571`](https://github.com/atlassian-labs/atlaspack/commit/432d571ea4e9fc67be12304fcafe8c445e844174), [`042cd95`](https://github.com/atlassian-labs/atlaspack/commit/042cd95a32ad38cd02d57aa3344c36d4e7ab8f9c), [`28f5424`](https://github.com/atlassian-labs/atlaspack/commit/28f5424f7e2080dd4fbbeb1bc5314a530197a23e), [`a884bd2`](https://github.com/atlassian-labs/atlaspack/commit/a884bd2a6bd6f37d088fb886dd9b88e85328501b), [`5710532`](https://github.com/atlassian-labs/atlaspack/commit/57105322b26ce42af2cbfcc0506cff929e50b630), [`44eb8c3`](https://github.com/atlassian-labs/atlaspack/commit/44eb8c388d3e63f1ef5d835aee7aee5d1bb0620f)]:
  - @atlaspack/rust@3.12.0
  - @atlaspack/feature-flags@2.27.1
  - @atlaspack/source-map@3.1.1
  - @atlaspack/utils@3.2.1
  - @atlaspack/plugin@2.14.40

## 0.0.5

### Patch Changes

- Updated dependencies [[`7dd5bd8`](https://github.com/atlassian-labs/atlaspack/commit/7dd5bd89ff60c7b324347d772729eb4c3314f01e), [`c8a0e51`](https://github.com/atlassian-labs/atlaspack/commit/c8a0e51b1096d038a64644ad02fe68383f58682a), [`8eb84ee`](https://github.com/atlassian-labs/atlaspack/commit/8eb84ee61a42bfe87c58079b610802b07a6a13e4), [`71900f3`](https://github.com/atlassian-labs/atlaspack/commit/71900f3508d53c3882ca8ea71501ba3069687d4e), [`73168c2`](https://github.com/atlassian-labs/atlaspack/commit/73168c275a5d9abff9907bcf536b340bca1ed5f0), [`2c4953e`](https://github.com/atlassian-labs/atlaspack/commit/2c4953e20dc1a6b012792081667aefeb9340505e), [`3fe7d4e`](https://github.com/atlassian-labs/atlaspack/commit/3fe7d4e821bee162fcbbaf9278b107a5eead944f)]:
  - @atlaspack/rust@3.11.0
  - @atlaspack/feature-flags@2.27.0
  - @atlaspack/source-map@3.1.0
  - @atlaspack/plugin@2.14.39

## 0.0.4

### Patch Changes

- [#875](https://github.com/atlassian-labs/atlaspack/pull/875) [`540f253`](https://github.com/atlassian-labs/atlaspack/commit/540f253dfdcd1a5caebbdc0b197319d439404aae) Thanks [@marcins](https://github.com/marcins)! - Allow configuring the `ascii_only` output of the `emit` function

- Updated dependencies [[`ec3abe4`](https://github.com/atlassian-labs/atlaspack/commit/ec3abe4dffc98560a850fd2f71fb566577e6c99c), [`c7fe3f7`](https://github.com/atlassian-labs/atlaspack/commit/c7fe3f76f247e9e20299e205e2df0a16c418eaf2), [`cfb4707`](https://github.com/atlassian-labs/atlaspack/commit/cfb4707087498e4fa4dcf10753fe984a248d196b), [`1468695`](https://github.com/atlassian-labs/atlaspack/commit/1468695fc0c9d06f060a6da9e9b0e154f11dff34), [`f31b041`](https://github.com/atlassian-labs/atlaspack/commit/f31b04107e9077c9946aadb99f6f91bb69703bb7), [`8180981`](https://github.com/atlassian-labs/atlaspack/commit/8180981be14c00f9570adb70d3f350bd91d6ec0a), [`ae77e74`](https://github.com/atlassian-labs/atlaspack/commit/ae77e7452a466b43b3fa5bed24d4ba26345ed765), [`f0a496f`](https://github.com/atlassian-labs/atlaspack/commit/f0a496f70fc8652e090cf1b3f6260e8cfbb796e2), [`540f253`](https://github.com/atlassian-labs/atlaspack/commit/540f253dfdcd1a5caebbdc0b197319d439404aae)]:
  - @atlaspack/feature-flags@2.26.2
  - @atlaspack/rust@3.10.0
  - @atlaspack/plugin@2.14.38

## 0.0.3

### Patch Changes

- Updated dependencies [[`339b600`](https://github.com/atlassian-labs/atlaspack/commit/339b60095d755742cea50f811d08ccc44a4ae521), [`373ee2d`](https://github.com/atlassian-labs/atlaspack/commit/373ee2d3b5cc315df1e90e647619f915892e2b87)]:
  - @atlaspack/rust@3.9.1
  - @atlaspack/feature-flags@2.26.1
  - @atlaspack/plugin@2.14.37

## 0.0.2

### Patch Changes

- Updated dependencies [[`02f6aa1`](https://github.com/atlassian-labs/atlaspack/commit/02f6aa1906953fc184d2b49c905c2ef815cb878d), [`58527ee`](https://github.com/atlassian-labs/atlaspack/commit/58527eec15c1aebaaadbeb63586f3082c16beae3), [`525898e`](https://github.com/atlassian-labs/atlaspack/commit/525898e33cc229a4bc938ae853732be36d20c01a), [`cfb39a0`](https://github.com/atlassian-labs/atlaspack/commit/cfb39a0d729eb620cf2ca1611750a2bf7a080d08), [`d0c7bea`](https://github.com/atlassian-labs/atlaspack/commit/d0c7bea04458255b4c5d4299600e734b5f919fe1), [`1086c6a`](https://github.com/atlassian-labs/atlaspack/commit/1086c6a2c59271b63b3fb78e6acdb9d3a0dbf354), [`9cd9521`](https://github.com/atlassian-labs/atlaspack/commit/9cd9521978f783046e2ae4ce78f2de7aeb07d073), [`5776be2`](https://github.com/atlassian-labs/atlaspack/commit/5776be21f70a3f2b9471ba33da3ba1a883f21f1a)]:
  - @atlaspack/rust@3.9.0
  - @atlaspack/feature-flags@2.26.0
  - @atlaspack/plugin@2.14.36
