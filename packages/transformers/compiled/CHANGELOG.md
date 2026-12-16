# @atlaspack/transformer-compiled

## 1.0.2

### Patch Changes

- Updated dependencies [[`fab58e2`](https://github.com/atlassian-labs/atlaspack/commit/fab58e2b4814429a0a8eb7f8534107198cefff39), [`78541c2`](https://github.com/atlassian-labs/atlaspack/commit/78541c2c6b431e9079dc45453be336b8c2d2c47e)]:
  - @atlaspack/source-map@3.3.11
  - @atlaspack/utils@3.4.9
  - @atlaspack/plugin@2.14.67

## 1.0.1

### Patch Changes

- [#1153](https://github.com/atlassian-labs/atlaspack/pull/1153) [`0de569d`](https://github.com/atlassian-labs/atlaspack/commit/0de569d9e6bff51916f4ed753c4aa93a8549f428) Thanks [@jackbrown](https://github.com/jackbrown)! - Configure package publishing to use the forwarding registry with short-lived credentials.

- Updated dependencies [[`0de569d`](https://github.com/atlassian-labs/atlaspack/commit/0de569d9e6bff51916f4ed753c4aa93a8549f428)]:
  - @atlaspack/plugin@2.14.66
  - @atlaspack/source-map@3.3.10
  - @atlaspack/utils@3.4.8

## 1.0.0

### Major Changes

- [#1117](https://github.com/atlassian-labs/atlaspack/pull/1117) [`13adf40`](https://github.com/atlassian-labs/atlaspack/commit/13adf402c718547777e81845be39b204644eb4c3) Thanks [@pancaspe87](https://github.com/pancaspe87)! - Remove unused `classNameCompressionMap` and `classNameCompressionMapFilePath` options from the TypeScript compiled transformer.

  These options were never used in production by any Atlassian product. They have been removed from `CompiledTransformerOpts` and the transformer config handling.

  **Breaking change:** If you were setting `classNameCompressionMap` or `classNameCompressionMapFilePath` in your transformer config, remove them. These options no longer exist.

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.3.9
  - @atlaspack/utils@3.4.7
  - @atlaspack/plugin@2.14.65

## 0.5.9

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.3.8
  - @atlaspack/utils@3.4.6
  - @atlaspack/plugin@2.14.64

## 0.5.8

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.4.5
  - @atlaspack/source-map@3.3.7
  - @atlaspack/plugin@2.14.63

## 0.5.7

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.4.4
  - @atlaspack/source-map@3.3.6
  - @atlaspack/plugin@2.14.62

## 0.5.6

### Patch Changes

- Updated dependencies [[`e898fda`](https://github.com/atlassian-labs/atlaspack/commit/e898fda7511d98e5597d847c4a32c028a8a24d6c)]:
  - @atlaspack/utils@3.4.3
  - @atlaspack/source-map@3.3.5
  - @atlaspack/plugin@2.14.61

## 0.5.5

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.3.4
  - @atlaspack/utils@3.4.2
  - @atlaspack/plugin@2.14.60

## 0.5.4

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.3.3
  - @atlaspack/utils@3.4.1
  - @atlaspack/plugin@2.14.59

## 0.5.3

### Patch Changes

- Updated dependencies [[`71981ea`](https://github.com/atlassian-labs/atlaspack/commit/71981eac258f7e6dfb40ec4b202d194f71c64ff1)]:
  - @atlaspack/utils@3.4.0
  - @atlaspack/source-map@3.3.2
  - @atlaspack/plugin@2.14.58

## 0.5.2

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.3.9
  - @atlaspack/source-map@3.3.1
  - @atlaspack/plugin@2.14.57

## 0.5.1

### Patch Changes

- Updated dependencies [[`de388ff`](https://github.com/atlassian-labs/atlaspack/commit/de388ff76d39dece97ad475fcccdb6efb6283bfc)]:
  - @atlaspack/source-map@3.3.0
  - @atlaspack/utils@3.3.8
  - @atlaspack/plugin@2.14.56

## 0.5.0

### Minor Changes

- [#1037](https://github.com/atlassian-labs/atlaspack/pull/1037) [`ecf8b79`](https://github.com/atlassian-labs/atlaspack/commit/ecf8b7931c5516df2117d525cefff5d7e1d20bee) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Improve diagnostics detail and add stack traces

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.2.10
  - @atlaspack/utils@3.3.7
  - @atlaspack/plugin@2.14.55

## 0.4.0

### Minor Changes

- [#1016](https://github.com/atlassian-labs/atlaspack/pull/1016) [`47658d4`](https://github.com/atlassian-labs/atlaspack/commit/47658d4d250edfa8c45db8048778547025c673a3) Thanks [@matt-koko](https://github.com/matt-koko)! - read browserslist from project config only once during transformer setup() rather than reading package.json on every transform() call.

### Patch Changes

- [#1027](https://github.com/atlassian-labs/atlaspack/pull/1027) [`d8e984b`](https://github.com/atlassian-labs/atlaspack/commit/d8e984b7f6d04fa03707fa299bfd8b8bf9f58280) Thanks [@marcins](https://github.com/marcins)! - Improve source map quality through various accuracy fixes.

- Updated dependencies [[`d8e984b`](https://github.com/atlassian-labs/atlaspack/commit/d8e984b7f6d04fa03707fa299bfd8b8bf9f58280)]:
  - @atlaspack/utils@3.3.6
  - @atlaspack/source-map@3.2.9
  - @atlaspack/plugin@2.14.54

## 0.3.1

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.2.8
  - @atlaspack/utils@3.3.5
  - @atlaspack/plugin@2.14.53

## 0.3.0

### Minor Changes

- [#993](https://github.com/atlassian-labs/atlaspack/pull/993) [`e058f0e`](https://github.com/atlassian-labs/atlaspack/commit/e058f0e7a0423ba9373e85a7dbd5c1dd43b47916) Thanks [@matt-koko](https://github.com/matt-koko)! - Add disableCache option to TransformerSetup API

### Patch Changes

- Updated dependencies []:
  - @atlaspack/plugin@2.14.52
  - @atlaspack/utils@3.3.4
  - @atlaspack/source-map@3.2.7

## 0.2.5

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.2.6
  - @atlaspack/utils@3.3.3
  - @atlaspack/plugin@2.14.51

## 0.2.4

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.2.5
  - @atlaspack/utils@3.3.2
  - @atlaspack/plugin@2.14.50

## 0.2.3

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.2.4
  - @atlaspack/utils@3.3.1
  - @atlaspack/plugin@2.14.49

## 0.2.2

### Patch Changes

- Updated dependencies [[`47aa84e`](https://github.com/atlassian-labs/atlaspack/commit/47aa84e44c61066072a5bf3d57678565b9d2c5a3)]:
  - @atlaspack/utils@3.3.0
  - @atlaspack/source-map@3.2.3
  - @atlaspack/plugin@2.14.48

## 0.2.1

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.2.2
  - @atlaspack/utils@3.2.8
  - @atlaspack/plugin@2.14.47

## 0.2.0

### Minor Changes

- [#934](https://github.com/atlassian-labs/atlaspack/pull/934) [`02cc8b3`](https://github.com/atlassian-labs/atlaspack/commit/02cc8b32c06ca6b51806b33f6f707ca06e55e957) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add experimental native persistent cache for Atlaspack V3.

- [#934](https://github.com/atlassian-labs/atlaspack/pull/934) [`02cc8b3`](https://github.com/atlassian-labs/atlaspack/commit/02cc8b32c06ca6b51806b33f6f707ca06e55e957) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add new Transformer `setup` method and deprecate `loadConfig`.

  Atlaspack is moving to a pure Transformer model to improve caching performance and consistency.
  The old `loadConfig` method which ran once per Asset goes against this behaviour is now deprecated.
  The new `setup` method runs once per Transformer instance, allowing for better caching and performance optimizations.

### Patch Changes

- Updated dependencies []:
  - @atlaspack/source-map@3.2.1
  - @atlaspack/utils@3.2.7
  - @atlaspack/plugin@2.14.46

## 0.1.0

### Minor Changes

- [#932](https://github.com/atlassian-labs/atlaspack/pull/932) [`d9c93d9`](https://github.com/atlassian-labs/atlaspack/commit/d9c93d9fc21e4b4b41e8d59079a7fd1f748d4144) Thanks [@matt-koko](https://github.com/matt-koko)! - Insource compiled parcel transformers

### Patch Changes

- Updated dependencies []:
  - @atlaspack/utils@3.2.6
  - @atlaspack/plugin@2.14.45
