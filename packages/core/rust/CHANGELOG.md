# @atlaspack/rust

## 4.0.2

### Patch Changes

- [#1181](https://github.com/atlassian-labs/atlaspack/pull/1181) [`fab58e2`](https://github.com/atlassian-labs/atlaspack/commit/fab58e2b4814429a0a8eb7f8534107198cefff39) Thanks [@prageeth](https://github.com/prageeth)! - Index source map names and sources with a hash map instead of scanning the vector on every insert, which was quadratic in the number of names per map. Output is unchanged. The index is behind the `sourceMapNameIndex` feature flag, which is off by default.

- [#1192](https://github.com/atlassian-labs/atlaspack/pull/1192) [`2f03c9d`](https://github.com/atlassian-labs/atlaspack/commit/2f03c9d0de522fef6c32c7696669eeabeb528fa6) Thanks [@yangzhao3](https://github.com/yangzhao3)! - Fix unused bindings removal deleting declarations that are still referenced. A binding read only in a nested or array destructuring pattern (a default value, computed key or member expression target), or assigned only by a destructuring assignment or a `for...in`/`for...of` head, was removed and left a dangling reference that threw a `ReferenceError` at runtime.

## 4.0.1

### Patch Changes

- [#1144](https://github.com/atlassian-labs/atlaspack/pull/1144) [`02f585c`](https://github.com/atlassian-labs/atlaspack/commit/02f585c489d7399f15f2ccf7c3b0510b07438102) Thanks [@spanishpear](https://github.com/spanishpear)! - Remove the hmrImprovements feature flag while preserving its disabled behavior, including the separate React Refresh runtime and legacy refresh helper.

- [#1153](https://github.com/atlassian-labs/atlaspack/pull/1153) [`0de569d`](https://github.com/atlassian-labs/atlaspack/commit/0de569d9e6bff51916f4ed753c4aa93a8549f428) Thanks [@jackbrown](https://github.com/jackbrown)! - Configure package publishing to use the forwarding registry with short-lived credentials.

- [#1149](https://github.com/atlassian-labs/atlaspack/pull/1149) [`e600069`](https://github.com/atlassian-labs/atlaspack/commit/e600069e93943cc63d1febeb40b022713508f72c) Thanks [@spanishpear](https://github.com/spanishpear)! - Fix constant folding of nested string concatenation in Compiled CSS values.
  Allow empty cssMap variants in css and xcss props without reporting missing stylesheets.

## 4.0.0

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

- [#1118](https://github.com/atlassian-labs/atlaspack/pull/1118) [`9dc423e`](https://github.com/atlassian-labs/atlaspack/commit/9dc423e24e61744b667981b4c4bd2bafc77b47df) Thanks [@OliverWessels](https://github.com/OliverWessels)! - Clean up the `activate_reject_on_unresolved_imports` flag in `SYNC_DYNAMIC_IMPORT_CONFIG`.

  The flag was added to safely enable rejecting promises for unresolved dynamic imports in SSR code. It is now always on, so the flag has been removed and unresolved imports always generate a rejecting promise when a config is present.

  Unresolved dynamic imports now reject with an `Error` object instead of a string. As before, the rejection only fires at runtime when `globalThis.__SSR_TEMP_THROW_ON_UNRESOLVED_DYNAMIC_IMPORT` is set.

- [#1121](https://github.com/atlassian-labs/atlaspack/pull/1121) [`861d54c`](https://github.com/atlassian-labs/atlaspack/commit/861d54c89eb0bcad763cceebaa35c97ea1c511bc) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - Add support for TSSatisfies in css/cssMap

## 3.30.0

### Minor Changes

- [#1111](https://github.com/atlassian-labs/atlaspack/pull/1111) [`c97de81`](https://github.com/atlassian-labs/atlaspack/commit/c97de81b0b4b866bef4396e9131f37ffd273258d) Thanks [@xtan-atlas](https://github.com/xtan-atlas)! - Add `cssMapScoped` API to the Rust/SWC pipeline — a dedicated, non-atomic variant of `cssMap`.

  `cssMapScoped` is a sibling API to `cssMap` that emits a **single non-atomic class per variant** (e.g. `cc-d76ndi`), rather than one atomic class per CSS declaration (e.g. `_1234abcd _5678efgh ...`). It is intended for use cases where downstream consumers need to override styles via descendant selectors (e.g. editor / toolbar code).

  ### Usage

  ```ts
  import {cssMapScoped} from '@compiled/react';

  const styles = cssMapScoped({
    danger: {color: 'red', fontWeight: 'bold'},
    success: {color: 'green', fontWeight: 'bold'},
  });
  // → { danger: 'cc-d76ndi', success: 'cc-a6u7cm' }
  ```

  Each variant produces ONE non-atomic class grouping all its declarations:

  ```css
  /* cssMapScoped — one class per variant */
  .cc-d76ndi {
    color: red;
    font-weight: bold;
  }
  .cc-a6u7cm {
    color: green;
    font-weight: bold;
  }

  /* cssMap (atomic) — one class per declaration */
  ._aaaa1111 {
    color: red;
  }
  ._bbbb2222 {
    color: green;
  }
  ._cccc3333 {
    font-weight: bold;
  }
  ```

  ### `atlassian-swc-compiled-css` (Rust crate)
  - **New `cssMapScoped` API recognised** alongside `cssMap` in `babel-plugin.rs`. `cssMapScoped` imports are tracked separately via the new `CompiledImports.css_map_scoped: Vec<String>` field in `types.rs`, allowing the visitor to distinguish atomic vs non-atomic calls at the call site without needing an extra options argument.
  - **New `CssMapKind` enum** (`Atomic` / `NonAtomic`) added to `css-map/index.rs`, replacing ad-hoc boolean flags. Threaded through `visit_css_map_path` / `visit_css_map_path_with_builder` to make the transform mode explicit.
  - **New `non_atomicify_rules_plugin`** (new file `postcss/plugins/non-atomicify-rules.rs`) mirrors `atomicify_rules_plugin` structurally. Scopes all CSS declarations of a variant under a single pre-computed `.cc-<hash>` class. Reuses these helpers from `atomicify-rules` (newly exposed as `pub(super)`): `replace_nesting_selector`, `normalize_selector`, `collect_rule_selectors`, `parse_selector_as_rule`, `can_atomicify_at_rule`, `is_comment_list`. Registered in `postcss/plugins/mod.rs`.
  - **PostCSS pipeline non-atomic path** added in `postcss/postcss_pipeline.rs` — when `TransformCssOptions.atomic == Some(false)`, the pipeline runs `non_atomicify_rules_plugin` (after autoprefixer + normalise) and emits sheets with the pre-computed class. `postcss/transform.rs` gains `atomic: Option<bool>` and `non_atomic_class_name: Option<String>` fields on `TransformCssOptions`.
  - **Non-atomic class name** computed at compile time as `cc-{hash(filename:binding:variantKey)}` (prefix from new `NON_ATOMIC_CLASS_PREFIX` constant in `constants.rs`) — including the binding name prevents collisions when two `cssMapScoped` calls in the same file share a variant key (e.g. `panelStyles.default` vs `dangerStyles.default`).
  - **Plumbing**: `utils/transform-css-items.rs` gains a new `TransformCssItemsOptions` struct (with `atomic` and `non_atomic_class_name` fields, defaulting to atomic mode for backward compatibility). All existing callers (`utils/build-compiled-component.rs`, `utils/build-styled-component.rs`, `utils/css-builders.rs`, `class-names/index.rs`, `xcss-prop/index.rs`) pass `&TransformCssItemsOptions::default()` for atomic-mode behaviour.
  - **Comprehensive coverage**: `&:hover` / `&:focus` parent-pseudo flattening, `& descendant` (inside outer key), right-side `&` for RTL (`[dir="rtl"] &`), comma-separated selectors (`.a, .b`), nested `@media` + `@supports`, `@keyframes` step keywords correctly NOT scoped, vendor prefixes via autoprefixer, and `css={[base, override1, override2]}` array stacking.

  ### E2E tests

  Two new e2e fixtures under `packages/core/e2e-tests/test/data/`:
  - `simple-project-with-css-map-scoped-extracted/` — `extract: true`, verifies extracted CSS is linked from `<head>` and applies in the browser.
  - `simple-project-with-css-map-scoped-runtime/` — `extract: false`, verifies CSS is hoisted as `const _N = "..."` strings injected at runtime by the `CC` / `CS` wrapper.

  Both fixtures exercise nested descendant selectors, `& .panel-icon` flattening, RTL right-side ampersand, `@keyframes` animations, `@media` queries, nested `@supports` + `@media`, override stacking via `css={[...]}`, and vendor prefixes.

  Two new e2e tests in `packages/core/e2e-tests/test/compiled-css-in-js.test.mts` (driven by shared `assertCssMapScopedFixture()` helper) assert the rendered DOM matches expected behaviour for both modes.

  ### Developer experience
  - **Readable e2e dist directory names** — `packages/core/e2e-tests/utils/build-fixture.mts` now derives the output sub-directory from the fixture's parent directory name (e.g. `dist/simple-project-with-css-map-scoped-extracted/` instead of `dist/<64-char-hash>/`), with a short hash fallback to retain cache-busting safety for non-standard targets. Easier to inspect e2e output during development.

  ### Testing infrastructure
  - Adopted **inline `insta` snapshot tests** for cssMapScoped's postcss-plugin and babel-plugin tests where the assertions are about CSS output shape. Uses a `normalize_cc_hashes()` helper to map dynamic `cc-<hash>` class names to a stable `cc-xxxxxx` placeholder so snapshots don't depend on hash inputs.
  - Added `*.pending-snap` to `.gitignore` (insta scratch files should never be committed).
  - Added `.watchman-cookie-*` to `.gitignore`.

  ### Dependency bumps
  - `@compiled/react` → `^0.22.1`
  - `@compiled/babel-plugin` → `^0.40.0`
  - `@compiled/babel-plugin-strip-runtime` → `^0.40.1`
  - `@compiled/parcel-optimizer` → `^0.6.7`
  - `@compiled/parcel-transformer` → `^0.19.2`

## 3.29.2

### Patch Changes

- [#1083](https://github.com/atlassian-labs/atlaspack/pull/1083) [`ccc18b0`](https://github.com/atlassian-labs/atlaspack/commit/ccc18b02f7fc280995d2fe4698afb66e6e2c2b60) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - revert resolver invalidation forwarding

## 3.29.1

### Patch Changes

- [#1080](https://github.com/atlassian-labs/atlaspack/pull/1080) [`39b1fdf`](https://github.com/atlassian-labs/atlaspack/commit/39b1fdf59d317a9e862dceba0495dda9f1fda77c) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Fix scope hoisting crash when a module has both `import * as ns from 'x'` and `export * from 'x'` for the same specifier. The wildcard re-export was overwriting the namespace import binding on the shared dependency, causing a ReferenceError in the bundled output. Gated behind `fixExportStarNamespaceOverwrite` feature flag.

## 3.29.0

### Minor Changes

- [#1066](https://github.com/atlassian-labs/atlaspack/pull/1066) [`07edc83`](https://github.com/atlassian-labs/atlaspack/commit/07edc83079f6a752b09b28a9fe8b45f6523f0f81) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Add proper AST traversal and tree shaking to native CSS packaging

- [#1068](https://github.com/atlassian-labs/atlaspack/pull/1068) [`ff7e3f0`](https://github.com/atlassian-labs/atlaspack/commit/ff7e3f08c3977b0d9b9edfe739a8e596abbdd729) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Add source map generation to native CSS packaging

- [#1064](https://github.com/atlassian-labs/atlaspack/pull/1064) [`5256d37`](https://github.com/atlassian-labs/atlaspack/commit/5256d37a88334554ae78456622389c97f66a2196) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Add proper URL handling to native CSS packaging

### Patch Changes

- [#1074](https://github.com/atlassian-labs/atlaspack/pull/1074) [`e8fe5c0`](https://github.com/atlassian-labs/atlaspack/commit/e8fe5c0070f0d92d68f98902edcc96dc82c1e52d) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - return structured diagnostics for compiled plugin

- [#1072](https://github.com/atlassian-labs/atlaspack/pull/1072) [`508e15c`](https://github.com/atlassian-labs/atlaspack/commit/508e15c7acd187703bade4d613ca7f5739ae3af7) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - fix jsx pragma removal for compiled

- [#1071](https://github.com/atlassian-labs/atlaspack/pull/1071) [`34c7cec`](https://github.com/atlassian-labs/atlaspack/commit/34c7cecebae240f11f36971b4eeaeaaf579531c9) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - forward resolver invalidations to request tracker

## 3.28.0

### Minor Changes

- [#1062](https://github.com/atlassian-labs/atlaspack/pull/1062) [`7d1839c`](https://github.com/atlassian-labs/atlaspack/commit/7d1839cc7cf0225dd35afecb68109a11fd931f2b) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Implement native CSS packaging core

## 3.27.0

### Minor Changes

- [#1061](https://github.com/atlassian-labs/atlaspack/pull/1061) [`a958853`](https://github.com/atlassian-labs/atlaspack/commit/a958853ae3de2812bfd032357e9fa7cab6a1ddb6) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Implement native CSS packager scaffolding

### Patch Changes

- [#1067](https://github.com/atlassian-labs/atlaspack/pull/1067) [`0f5c1ef`](https://github.com/atlassian-labs/atlaspack/commit/0f5c1eff9138728168231efa66202a8d844c33ef) Thanks [@JakeLane](https://github.com/JakeLane)! - Fix Compiled SWC plugin binding collisions in some cases.

## 3.26.0

### Minor Changes

- [#1054](https://github.com/atlassian-labs/atlaspack/pull/1054) [`ffa1e42`](https://github.com/atlassian-labs/atlaspack/commit/ffa1e4276c22cc48b6be45ac81df8adde85f2237) Thanks [@marcins](https://github.com/marcins)! - - Implement plumbing to ensure data flows back out of build request that JS expects
  - Implement a temporary namer to get an end-to-end test working

- [#1057](https://github.com/atlassian-labs/atlaspack/pull/1057) [`939d5bd`](https://github.com/atlassian-labs/atlaspack/commit/939d5bd41b3bcb5508f58ca41165d48122762e26) Thanks [@marcins](https://github.com/marcins)! - Set `SyntaxError` as the diagnostic name for parse/syntax errors from the JS and Tokens transformers.

  Parse and syntax errors from the JS Transformer and Tokens Transformer now set `diagnostic.name` to `"SyntaxError"`, so consumers can reliably detect syntax/parse failures (e.g. for reporting or error handling). The Rust diagnostic type and NAPI `JsDiagnostic` include an optional `name` field; `error_buffer_to_diagnostics` sets it to `"SyntaxError"` for SWC parse errors, and both transformers pass it through to the thrown diagnostic. Integration tests assert that the first diagnostic has `name === 'SyntaxError'` for tokens and JS parse-error cases.

- [#1053](https://github.com/atlassian-labs/atlaspack/pull/1053) [`71981ea`](https://github.com/atlassian-labs/atlaspack/commit/71981eac258f7e6dfb40ec4b202d194f71c64ff1) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add native build progress reporting.

  Fires `BuildProgressEvent` from Rust requests back to JS reporters via a fire-and-forget
  `ThreadsafeFunction` callback. Works in both `atlaspackV3` and `fullNative` build paths.

  Events:
  - `building` — per-asset progress from AssetGraphRequest (completeAssets / totalAssets)
  - `bundling` — once from BuildRequest before bundle graph creation
  - `packagingAndOptimizing` — ready for when native packaging is wired up

  Adds `BuildingProgressEvent` type and CLI reporter handling.

- [#1052](https://github.com/atlassian-labs/atlaspack/pull/1052) [`cba96b1`](https://github.com/atlassian-labs/atlaspack/commit/cba96b1a15c07703ee104bf2a2888cc715575cbd) Thanks [@marcins](https://github.com/marcins)! - Implement a native CommitRequest to commit asset contents to the database for reading during packaging. Currently does not purge the asset contents from memory, we can make that optimisation later.

### Patch Changes

- [#1058](https://github.com/atlassian-labs/atlaspack/pull/1058) [`ea9730d`](https://github.com/atlassian-labs/atlaspack/commit/ea9730dd953d0512c2ab97cbba810e7a297a29a6) Thanks [@JakeLane](https://github.com/JakeLane)! - Improve SWC compiled CSS-in-JS browserslist resolution, behaviour correctness, and diagnostics.
  - Add `browserslistEnv` config option so autoprefixer and cssnano plugins resolve
    the correct browserslist environment (e.g. "development" vs "production"),
    matching Babel's behavior.
  - Cache resolved `@compiled/css` package path per-process to avoid repeated
    filesystem walks. This is required to align with postcss browserlist resolution behaviour.
  - Detect sheet identifier collisions with existing module bindings and emit
    diagnostics to prevent "sheet.includes is not a function" runtime errors.
  - Validate sheet content is a non-empty CSS rule string.
  - Add vendor autoprefixer support for mask-composite, appearance, and
    general selector pseudo-class variants (e.g. :read-only, :read-write).
  - Add cssnano normalize plugins: discard-comments, minify-gradients,
    normalize-timing-functions, and calc reduction.

- [#1056](https://github.com/atlassian-labs/atlaspack/pull/1056) [`0bb5830`](https://github.com/atlassian-labs/atlaspack/commit/0bb5830d1a7800e673f21ab020cd86bef873df9c) Thanks [@marcins](https://github.com/marcins)! - Fix native config loader rejecting TypeScript entry points in package.json.

  The Rust package.json deserializer rejected `.ts` and `.tsx` extensions in builtin target fields
  (`main`, `browser`, `module`), causing builds to fail with "Unexpected file type" errors when a
  package.json uses TypeScript source entry points (e.g. `"main": "index.ts"`).

  Additionally fixes EntryRequest to resolve the package path using `cwd()` instead of `project_root`,
  matching the JS-side behavior for correct target resolution in monorepo setups.

## 3.25.0

### Minor Changes

- [#1050](https://github.com/atlassian-labs/atlaspack/pull/1050) [`c80be61`](https://github.com/atlassian-labs/atlaspack/commit/c80be618e42014208fed60b7a2dccc2e47d53aed) Thanks [@marcins](https://github.com/marcins)! - Add native PackagingRequest, implement temporary JS version for testing.

### Patch Changes

- [#1051](https://github.com/atlassian-labs/atlaspack/pull/1051) [`2d3c616`](https://github.com/atlassian-labs/atlaspack/commit/2d3c616bb2ebef55d6850e8ca9eedf13c72f5386) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add native end-to-end build pipeline via BuildRequest.

  When the `fullNative` feature flag is enabled, the entire build pipeline (asset graph, bundle graph,
  packaging) runs natively in Rust via a single NAPI call, bypassing the JS request tracker.

  Key changes:
  - Add `BuildRequest` composing `AssetGraphRequest` and `BundleGraphRequest` with a packaging stub
  - Add `Atlaspack::build()` method and `atlaspack_napi_build` NAPI binding
  - Add `fullNative` feature flag gating the native path in `Atlaspack.ts._build()`
  - Packaging step is a no-op pending PackagingRequest implementation

## 3.24.1

### Patch Changes

- [#1025](https://github.com/atlassian-labs/atlaspack/pull/1025) [`f7878b2`](https://github.com/atlassian-labs/atlaspack/commit/f7878b2f19a0a3bbd0e79d0b4a4e1479646043b7) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add native ideal graph bundling algorithm behind nativeBundling feature flag

- [#1049](https://github.com/atlassian-labs/atlaspack/pull/1049) [`22bb49c`](https://github.com/atlassian-labs/atlaspack/commit/22bb49c5708798d259f98c8b5c10850b2f4f5f1b) Thanks [@marcins](https://github.com/marcins)! - Implement a basic pacakge_request for native

- [#1045](https://github.com/atlassian-labs/atlaspack/pull/1045) [`bddd21a`](https://github.com/atlassian-labs/atlaspack/commit/bddd21a5313974ca333c02b2da1c6f85d1afaaea) Thanks [@benjervis](https://github.com/benjervis)! - Replace `propagate_requested_symbols` with SymbolTracker-based propagation in native symbol propagation.

  The SymbolTracker now handles both symbol tracking and propagation in a single unified flow via
  `track_symbols()`, which returns dependency IDs that need un-deferral. This replaces the separate
  `propagate_requested_symbols` function when the `rustSymbolTracker` feature flag is enabled.

  Key changes:
  - `track_symbols()` now returns `Vec<DependencyId>` of dependencies needing un-deferral
  - New `propagate_to_outgoing_dependencies()` method determines which deps need un-deferral
  - New `has_requested_symbols()` method replaces graph-based deferral checks
  - Extracted `track_dependency_symbols()` for cleaner separation of concerns
  - Replaced `is_star_reexport_symbol`/`is_namespace_reexport_symbol` with `classify_symbol_export()` enum
  - Feature-flagged integration in `asset_graph_request.rs` with `track_and_propagate_symbols()` helper

- [#1047](https://github.com/atlassian-labs/atlaspack/pull/1047) [`de388ff`](https://github.com/atlassian-labs/atlaspack/commit/de388ff76d39dece97ad475fcccdb6efb6283bfc) Thanks [@marcins](https://github.com/marcins)! - Change approach to source map offset for hashRefs - use a streaming approach to avoid loading large sourcemaps into memory.

## 3.24.0

### Minor Changes

- [#1037](https://github.com/atlassian-labs/atlaspack/pull/1037) [`ecf8b79`](https://github.com/atlassian-labs/atlaspack/commit/ecf8b7931c5516df2117d525cefff5d7e1d20bee) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Improve diagnostics detail and add stack traces

- [#1028](https://github.com/atlassian-labs/atlaspack/pull/1028) [`f216e22`](https://github.com/atlassian-labs/atlaspack/commit/f216e227e0aca8a3944f66267d3f75238c732802) Thanks [@marcins](https://github.com/marcins)! - In native packaging, write intermediate bundles to FS not LMDB.

- [#1042](https://github.com/atlassian-labs/atlaspack/pull/1042) [`857962a`](https://github.com/atlassian-labs/atlaspack/commit/857962a352bb0aebaf74a8765e8c44d7e875a4e9) Thanks [@marcins](https://github.com/marcins)! - Implement inlineRequires in native packager, add new option to target descriptor

### Patch Changes

- [#1039](https://github.com/atlassian-labs/atlaspack/pull/1039) [`06bb8c1`](https://github.com/atlassian-labs/atlaspack/commit/06bb8c14657722658c55283835f23ed7e7c6ecb4) Thanks [@benjervis](https://github.com/benjervis)! - Fix duplicate `*` symbols being added to CJS assets during transformation.

- [#1041](https://github.com/atlassian-labs/atlaspack/pull/1041) [`a2d8e7a`](https://github.com/atlassian-labs/atlaspack/commit/a2d8e7a2444a1d6502239de8b8ceab4227270ec7) Thanks [@benjervis](https://github.com/benjervis)! - Add support for namespace re-exports (`export * as ns from './dep'`) in the Rust symbol tracker.

  This enables proper symbol propagation through barrel files that use namespace re-exports,
  allowing tree-shaking to work correctly for these patterns. Includes support for:
  - Basic namespace re-exports
  - Namespace re-exports alongside named exports
  - Namespace re-exports alongside star re-exports
  - Multiple namespace re-exports from the same barrel
  - Chained namespace re-exports (multiple levels deep)

- [#1040](https://github.com/atlassian-labs/atlaspack/pull/1040) [`f9aec27`](https://github.com/atlassian-labs/atlaspack/commit/f9aec2736d27afa7a1f2a9701d46e29e566ab352) Thanks [@benjervis](https://github.com/benjervis)! - Add support for star re-exports (`export * from './dep'`) in the Rust symbol tracker.

  This enables proper symbol propagation through barrel files that use star re-exports,
  allowing tree-shaking to work correctly for these patterns. Includes support for:
  - Chained star re-exports (multiple levels of `export *`)
  - Diamond patterns (multiple paths to the same symbol through different star re-exports)
  - Speculative requirement cleanup (efficient tracking and removal of unsatisfied paths)

  Note: This does not yet handle the ambiguous re-export case where multiple star re-exports
  provide the same symbol name. That case currently requires runtime namespace fallback and
  will be addressed in a future update.

- [#1034](https://github.com/atlassian-labs/atlaspack/pull/1034) [`93ec107`](https://github.com/atlassian-labs/atlaspack/commit/93ec10729ad5a328b4320955357339746cd472f3) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - adding incremental bundle graph update for packaging

- [#1043](https://github.com/atlassian-labs/atlaspack/pull/1043) [`a2c5747`](https://github.com/atlassian-labs/atlaspack/commit/a2c574770d2e616576e817801842576ead072532) Thanks [@marcins](https://github.com/marcins)! - Implement additional metrics in native packager preludes

- [#1036](https://github.com/atlassian-labs/atlaspack/pull/1036) [`e88b258`](https://github.com/atlassian-labs/atlaspack/commit/e88b25808a181fafbe98e5ca278b35bfc0197caf) Thanks [@benjervis](https://github.com/benjervis)! - Fix Rust symbol tracker to correctly handle renamed exports during symbol propagation through barrel files.

## 3.23.0

### Minor Changes

- [#1032](https://github.com/atlassian-labs/atlaspack/pull/1032) [`94e1a58`](https://github.com/atlassian-labs/atlaspack/commit/94e1a58a1a8ed5a4e329745d8a7e6a9530b5cb11) Thanks [@matt-koko](https://github.com/matt-koko)! - Bugfix. Fix scenario where a invalidates nodes are orphaned in `invalid_nodes` array, leading to infinite incremental rebuilds.

- [#1010](https://github.com/atlassian-labs/atlaspack/pull/1010) [`45a0dc5`](https://github.com/atlassian-labs/atlaspack/commit/45a0dc530fd9472dbfdebcbb05f1aad812ab3b23) Thanks [@benjervis](https://github.com/benjervis)! - Add initial implementation of native symbol propagation

### Patch Changes

- [#1031](https://github.com/atlassian-labs/atlaspack/pull/1031) [`c4082ba`](https://github.com/atlassian-labs/atlaspack/commit/c4082ba3fc1a9328a2e5f23195d5972fbc5d10c8) Thanks [@marcins](https://github.com/marcins)! - Fix error handling for parse errors in tokens transformer

- [#1027](https://github.com/atlassian-labs/atlaspack/pull/1027) [`d8e984b`](https://github.com/atlassian-labs/atlaspack/commit/d8e984b7f6d04fa03707fa299bfd8b8bf9f58280) Thanks [@marcins](https://github.com/marcins)! - Improve source map quality through various accuracy fixes.

- [#1006](https://github.com/atlassian-labs/atlaspack/pull/1006) [`ca78e1d`](https://github.com/atlassian-labs/atlaspack/commit/ca78e1d2007bfecd267b283d66a73f3695da4234) Thanks [@marcins](https://github.com/marcins)! - Switch to AST (OXC) based asset packaging in native packager

- [#1026](https://github.com/atlassian-labs/atlaspack/pull/1026) [`4c1f39a`](https://github.com/atlassian-labs/atlaspack/commit/4c1f39a911acaefd630d877af1ae5a039931662f) Thanks [@marcins](https://github.com/marcins)! - Support logging levels for js_span traces

- [#1023](https://github.com/atlassian-labs/atlaspack/pull/1023) [`fcf7ec5`](https://github.com/atlassian-labs/atlaspack/commit/fcf7ec56fea644e21f7a67d649e6efd1f03c4a6e) Thanks [@marcins](https://github.com/marcins)! - Debug prelude and asset filename debug output fixes

## 3.22.1

### Patch Changes

- [#1001](https://github.com/atlassian-labs/atlaspack/pull/1001) [`95914a7`](https://github.com/atlassian-labs/atlaspack/commit/95914a7f33f9370cdb0c8a3fd6845c042911af59) Thanks [@marcins](https://github.com/marcins)! - Use a compiled prelude for the new packager

- [#1008](https://github.com/atlassian-labs/atlaspack/pull/1008) [`883c107`](https://github.com/atlassian-labs/atlaspack/commit/883c107e60dab2f459e27342017c54e3a7db8bc5) Thanks [@nickrobson](https://github.com/nickrobson)! - Reverting faulty change in context of Jira SSR

## 3.22.0

### Minor Changes

- [#993](https://github.com/atlassian-labs/atlaspack/pull/993) [`e058f0e`](https://github.com/atlassian-labs/atlaspack/commit/e058f0e7a0423ba9373e85a7dbd5c1dd43b47916) Thanks [@matt-koko](https://github.com/matt-koko)! - Add disableCache option to TransformerSetup API

- [#1005](https://github.com/atlassian-labs/atlaspack/pull/1005) [`053e375`](https://github.com/atlassian-labs/atlaspack/commit/053e3754c08c5b5dc239e9f7267df289cbbf31ab) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Bump `csscolorparser` dependency for fix

- [#1003](https://github.com/atlassian-labs/atlaspack/pull/1003) [`25c976e`](https://github.com/atlassian-labs/atlaspack/commit/25c976e01c30e536fb1027eab5b17594c604efff) Thanks [@marcins](https://github.com/marcins)! - Bump Rust to 1.93.0

- [#999](https://github.com/atlassian-labs/atlaspack/pull/999) [`9959efe`](https://github.com/atlassian-labs/atlaspack/commit/9959efe30699a2de3b69275be7ecb47afe81c0b6) Thanks [@JakeLane](https://github.com/JakeLane)! - Update Compiled SWC transformer to support a lot more files

### Patch Changes

- [#996](https://github.com/atlassian-labs/atlaspack/pull/996) [`1a86b65`](https://github.com/atlassian-labs/atlaspack/commit/1a86b657868ee881ca5acc68661cca208ac37779) Thanks [@nickrobson](https://github.com/nickrobson)! - Make entrypoint_filepath_suffix option on sync_dynamic_import case-insensitive

- [#998](https://github.com/atlassian-labs/atlaspack/pull/998) [`349b19c`](https://github.com/atlassian-labs/atlaspack/commit/349b19c3aca2ccb1ffb5cdcdc74890f4b62228be) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add initial native bundler boilerplate and single file bundler

## 3.21.0

### Minor Changes

- [#981](https://github.com/atlassian-labs/atlaspack/pull/981) [`783118c`](https://github.com/atlassian-labs/atlaspack/commit/783118c772f45a0cf6a3b6b447fb9a0e225b25a6) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Fix errant file content exclusions from native Compiled
  Small refactor for some external Compiled dependencies to insourced

### Patch Changes

- [#988](https://github.com/atlassian-labs/atlaspack/pull/988) [`a631dcd`](https://github.com/atlassian-labs/atlaspack/commit/a631dcd961112db072b0f8de0831efd178f355a7) Thanks [@marcins](https://github.com/marcins)! - Implement a basic package() method for the native packager

- [#986](https://github.com/atlassian-labs/atlaspack/pull/986) [`e9dce31`](https://github.com/atlassian-labs/atlaspack/commit/e9dce3168a8e6727a994bf2a6ac6041eb29f6027) Thanks [@OliverWessels](https://github.com/OliverWessels)! - Add `activate_reject_on_unresolved_imports` config option to `sync-dynamic-import` transformer to create a rejecting promise for unresolved imports if `globalThis.__SSR_TEMP_THROW_ON_UNRESOLVED_DYNAMIC_IMPORT` is set.

- [#978](https://github.com/atlassian-labs/atlaspack/pull/978) [`59e1345`](https://github.com/atlassian-labs/atlaspack/commit/59e1345f84f43e0632d434ab42c06bf748241985) Thanks [@JakeLane](https://github.com/JakeLane)! - Fix group normalisation in Compiled CSS-in-JS SWC plugin

- [#987](https://github.com/atlassian-labs/atlaspack/pull/987) [`fcaf517`](https://github.com/atlassian-labs/atlaspack/commit/fcaf517010d15c9300393bcad3f9b465689d9d16) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - add get_bundle_assets

## 3.20.0

### Minor Changes

- [#976](https://github.com/atlassian-labs/atlaspack/pull/976) [`e8ea59b`](https://github.com/atlassian-labs/atlaspack/commit/e8ea59beabb4b4fef647dc9ebea3519b6d56d7b5) Thanks [@marcins](https://github.com/marcins)! - Initial implementation of loadBundleGraph to deserialise JS -> Rust BundleGraph.

- [#970](https://github.com/atlassian-labs/atlaspack/pull/970) [`8826fd0`](https://github.com/atlassian-labs/atlaspack/commit/8826fd02c29c9c67cf0c80da41f424257fbdef93) Thanks [@marcins](https://github.com/marcins)! - Add initial plumbing for native packaging to core and Atlaspack V3 code

- [#969](https://github.com/atlassian-labs/atlaspack/pull/969) [`225683f`](https://github.com/atlassian-labs/atlaspack/commit/225683f7c59355da53b7004d2b8596701ce3af41) Thanks [@marcins](https://github.com/marcins)! - Bump browserslist-rs from 0.17.0 -> 0.19.0

### Patch Changes

- [#980](https://github.com/atlassian-labs/atlaspack/pull/980) [`3753cb1`](https://github.com/atlassian-labs/atlaspack/commit/3753cb1bf9155eaf3a1a8f952886864682738647) Thanks [@marcins](https://github.com/marcins)! - Replace serde_yaml and serde_yml with serde_yaml_ng (drop-in)

- [#974](https://github.com/atlassian-labs/atlaspack/pull/974) [`43adda0`](https://github.com/atlassian-labs/atlaspack/commit/43adda06bf3b6a404b54f8ba2a3b810d92e61d75) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Fix Compiled sheet hoisting indices

- [#984](https://github.com/atlassian-labs/atlaspack/pull/984) [`dbcaabb`](https://github.com/atlassian-labs/atlaspack/commit/dbcaabbf15d4fbc8ecd9c0be58cf7b2317eebfc4) Thanks [@marcins](https://github.com/marcins)! - Serialise to JSON on the JS side before sending bundle graph nodes to Rust for performance.

## 3.19.0

### Minor Changes

- [#921](https://github.com/atlassian-labs/atlaspack/pull/921) [`f33f9c4`](https://github.com/atlassian-labs/atlaspack/commit/f33f9c48dd24b319df352d197e4a83cbb1b053bc) Thanks [@JakeLane](https://github.com/JakeLane)! - Update Compiled CSS-in-JS SWC transformer to be more accurate

- [#963](https://github.com/atlassian-labs/atlaspack/pull/963) [`53da216`](https://github.com/atlassian-labs/atlaspack/commit/53da216320e19c9b71b001386eb420d05f111db8) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Fix non-hex numbers being abbreviated in native Compiled

### Patch Changes

- [#968](https://github.com/atlassian-labs/atlaspack/pull/968) [`fc3adc0`](https://github.com/atlassian-labs/atlaspack/commit/fc3adc098f583e40d6d7687412cac6dde7cbb3f3) Thanks [@tomgasson](https://github.com/tomgasson)! - Update atlaspack_monitoring deps

## 3.18.0

### Minor Changes

- [#957](https://github.com/atlassian-labs/atlaspack/pull/957) [`564fb4f`](https://github.com/atlassian-labs/atlaspack/commit/564fb4fecc2a20bdeb951863a8fac29b618d91b7) Thanks [@marcins](https://github.com/marcins)! - Remove unused plugin types from native code

- [#937](https://github.com/atlassian-labs/atlaspack/pull/937) [`34b01ec`](https://github.com/atlassian-labs/atlaspack/commit/34b01ec03e2264bd617be000465821e1ed11eae5) Thanks [@marcins](https://github.com/marcins)! - Update SWC from v10 -> v44

- [#944](https://github.com/atlassian-labs/atlaspack/pull/944) [`6e5fec1`](https://github.com/atlassian-labs/atlaspack/commit/6e5fec1406c53257be7e7fbe06c028beda70fcf1) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Integrate diagnostics into `react_async_import_lift` JS transformer

### Patch Changes

- [#949](https://github.com/atlassian-labs/atlaspack/pull/949) [`9df722c`](https://github.com/atlassian-labs/atlaspack/commit/9df722c38b225054883693ba9731344f701767a7) Thanks [@marcins](https://github.com/marcins)! - Ensure that commit deferred is resolved when asset graph build fails to avoid leaving a "dangling deferred".

- [#947](https://github.com/atlassian-labs/atlaspack/pull/947) [`e4e5522`](https://github.com/atlassian-labs/atlaspack/commit/e4e55222422d8c73653d3ea09f1a0d13946345b9) Thanks [@marcins](https://github.com/marcins)! - Fix bug where early errors in V3 init could cause a hang

## 3.17.0

### Minor Changes

- [#942](https://github.com/atlassian-labs/atlaspack/pull/942) [`695339e`](https://github.com/atlassian-labs/atlaspack/commit/695339e4fd46df9590013c2ef4de74cb22225927) Thanks [@marcins](https://github.com/marcins)! - Improve error handling in Tokens transform

### Patch Changes

- [#940](https://github.com/atlassian-labs/atlaspack/pull/940) [`7cb8569`](https://github.com/atlassian-labs/atlaspack/commit/7cb85698143e381fcb887173b2bfd15f0aea7918) Thanks [@benjervis](https://github.com/benjervis)! - Adds additional error detail to various `fs::` function calls throughout the codebase. This is purely as a debugging measure to help us work out where these file not found errors are coming from.

## 3.16.0

### Minor Changes

- [#934](https://github.com/atlassian-labs/atlaspack/pull/934) [`02cc8b3`](https://github.com/atlassian-labs/atlaspack/commit/02cc8b32c06ca6b51806b33f6f707ca06e55e957) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add experimental native persistent cache for Atlaspack V3.

- [#934](https://github.com/atlassian-labs/atlaspack/pull/934) [`02cc8b3`](https://github.com/atlassian-labs/atlaspack/commit/02cc8b32c06ca6b51806b33f6f707ca06e55e957) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add new Transformer `setup` method and deprecate `loadConfig`.

  Atlaspack is moving to a pure Transformer model to improve caching performance and consistency.
  The old `loadConfig` method which ran once per Asset goes against this behaviour is now deprecated.
  The new `setup` method runs once per Transformer instance, allowing for better caching and performance optimizations.

### Patch Changes

- [#938](https://github.com/atlassian-labs/atlaspack/pull/938) [`515149d`](https://github.com/atlassian-labs/atlaspack/commit/515149d0a0767d844af803efdc611646780ad0fe) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Properly handle source map serialization errors

## 3.15.0

### Minor Changes

- [#929](https://github.com/atlassian-labs/atlaspack/pull/929) [`c81b368`](https://github.com/atlassian-labs/atlaspack/commit/c81b368db20af701d9e019a11272b138f9cfe080) Thanks [@matt-koko](https://github.com/matt-koko)! - Revert SWC bump PR

### Patch Changes

- [#930](https://github.com/atlassian-labs/atlaspack/pull/930) [`362a85d`](https://github.com/atlassian-labs/atlaspack/commit/362a85deb9722f769eeb5099bae915f8b858a126) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Only read Token config once per build

## 3.14.0

### Minor Changes

- [#907](https://github.com/atlassian-labs/atlaspack/pull/907) [`787290a`](https://github.com/atlassian-labs/atlaspack/commit/787290a63b3f781e7af86097201dfdb5a36c8551) Thanks [@marcins](https://github.com/marcins)! - Merge the parcel_sourcemap code into atlaspack_sourcemap directly

- [#838](https://github.com/atlassian-labs/atlaspack/pull/838) [`25aa273`](https://github.com/atlassian-labs/atlaspack/commit/25aa2735f4db920960de3d65d3a427775086b7d5) Thanks [@marcins](https://github.com/marcins)! - Update SWC from v10 -> v44

- [#916](https://github.com/atlassian-labs/atlaspack/pull/916) [`e55c80c`](https://github.com/atlassian-labs/atlaspack/commit/e55c80cd0ae3cc40356fe063cb7d45fbb9095356) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Add Atlaspack V3 config parsing for `typeof_replacer`, `global_aliaser`, `lazy_loading_transformer`, `react_hooks_remover`, `react_async_import_lift`, `static_prevaluator`, `dead_returns_remover`, `unused_bindings_remover`

### Patch Changes

- [#924](https://github.com/atlassian-labs/atlaspack/pull/924) [`cbb66a5`](https://github.com/atlassian-labs/atlaspack/commit/cbb66a554f7ad679fd4dfc9e2bf2d5abb859f846) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add new JSX config system using the `@atlaspack/transformer-js` config in package.json

  This feature is enabled when the `newJsxConfig` feature flag is enabled.

  The new config will be fully responsible for providing JSX settings going forward, instead of inferring values from tsconfig.json and local package.json files.

  | Option           | Type                     | Description                                                                                           |
  | ---------------- | ------------------------ | ----------------------------------------------------------------------------------------------------- |
  | pragma           | String                   | Specifies the JSX pragma to use (e.g., "React.createElement").                                        |
  | pragmaFragment   | String                   | Specifies the JSX fragment pragma to use (e.g., "React.Fragment").                                    |
  | importSource     | String                   | Specifies the import source for JSX. Only relevant for automatic runtime                              |
  | automaticRuntime | `Boolean \| Array<Glob>` | Specifies the file that require the automatic runtime. Either Globs or a boolean to set for all files |

- [#922](https://github.com/atlassian-labs/atlaspack/pull/922) [`7815a93`](https://github.com/atlassian-labs/atlaspack/commit/7815a931b18983c3f34a39990b2f4b8b86855cc6) Thanks [@marcins](https://github.com/marcins)! - Remove extraneous dependency

- [#914](https://github.com/atlassian-labs/atlaspack/pull/914) [`9468e16`](https://github.com/atlassian-labs/atlaspack/commit/9468e164e8ca20a5e8f552f5dc203aa3716cb154) Thanks [@marcins](https://github.com/marcins)! - In-source code for swc_atlaskit_tokens into Atlaspack (no functional change)

## 3.13.0

### Minor Changes

- [#895](https://github.com/atlassian-labs/atlaspack/pull/895) [`96f1d7f`](https://github.com/atlassian-labs/atlaspack/commit/96f1d7f3efef12ce4f5966e34d00b299fcefb4dd) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - - Implement new dead_returns_remover transformer and hook up via opt-in flag
  - Implement new unused_bindings_remover transformer and hook up via opt-in flag

- [#895](https://github.com/atlassian-labs/atlaspack/pull/895) [`96f1d7f`](https://github.com/atlassian-labs/atlaspack/commit/96f1d7f3efef12ce4f5966e34d00b299fcefb4dd) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Add new `react_hooks_remover` transformer
  Add new `static_prevaluator` transformer
  Rename, expand and add config for existing `global_this_aliaser` -> `global_aliaser`
  Refactor and expand existing `typeof_replacer` transformer
  Rename flags for the altered existing transformers

- [#897](https://github.com/atlassian-labs/atlaspack/pull/897) [`d8024ce`](https://github.com/atlassian-labs/atlaspack/commit/d8024ce5c9ced1a9bc39144c979138be3a12b2fb) Thanks [@marcins](https://github.com/marcins)! - Implement atlaspack_plugin_transformer_tokens as a fully native plugin

- [#902](https://github.com/atlassian-labs/atlaspack/pull/902) [`308e7ff`](https://github.com/atlassian-labs/atlaspack/commit/308e7ff979c05c1ae97fe6b08a65666b53d86cc7) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - - Implement new `react_async_import_lift` transformer
  - Hook up the new transformer with correct ordering in `lib.rs`

### Patch Changes

- [#908](https://github.com/atlassian-labs/atlaspack/pull/908) [`91738fd`](https://github.com/atlassian-labs/atlaspack/commit/91738fd77cb6b3b7acc93e799327ec283d27f7c0) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Disallows circular package aliases during resolution. This fixes cases where package A aliases to package B, but package B imports package A, causing infinite loops during resolution. Instead, we disable the alias allow package B to import the real package A.

  This is useful in cases where you create wrapper packages that re-export another package under a different name.

  Enabled via the `disallowCircularPackageAliases` feature flag.

- [#913](https://github.com/atlassian-labs/atlaspack/pull/913) [`38f3569`](https://github.com/atlassian-labs/atlaspack/commit/38f3569a7024357c43274666312bc6d024bfe5f9) Thanks [@JakeLane](https://github.com/JakeLane)! - Avoid calling FS for each file in compiled swc and add regex skipping.

- [#912](https://github.com/atlassian-labs/atlaspack/pull/912) [`3f6a3b8`](https://github.com/atlassian-labs/atlaspack/commit/3f6a3b8df4589fd4d65c072281c7f33bd37341d6) Thanks [@JakeLane](https://github.com/JakeLane)! - Skip xcss in Compiled CSS-in-JS swc plugin

- [#911](https://github.com/atlassian-labs/atlaspack/pull/911) [`d98c992`](https://github.com/atlassian-labs/atlaspack/commit/d98c992a56121a4f9f6a011ced5e103f96fe3999) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Fix dist dir when using V3 in dev mode

## 3.12.0

### Minor Changes

- [#898](https://github.com/atlassian-labs/atlaspack/pull/898) [`a884bd2`](https://github.com/atlassian-labs/atlaspack/commit/a884bd2a6bd6f37d088fb886dd9b88e85328501b) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add `unstable_alias` feature to .parcelrc V3 builds for configuring build specific aliases

- [#888](https://github.com/atlassian-labs/atlaspack/pull/888) [`25fee72`](https://github.com/atlassian-labs/atlaspack/commit/25fee723d2228d0482ec8a8f1b8379ccd2977ce7) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - - Implement new dead_returns_remover transformer and hook up via opt-in flag
  - Implement new unused_bindings_remover transformer and hook up via opt-in flag

### Patch Changes

- [#901](https://github.com/atlassian-labs/atlaspack/pull/901) [`6fac01d`](https://github.com/atlassian-labs/atlaspack/commit/6fac01dbb1bfc5b971176c1a1c008297bf4b8f91) Thanks [@benjervis](https://github.com/benjervis)! - Makes the serialization and LMDB write steps into separate Promises, so that we can return them separately and parallelise some work.

- [#905](https://github.com/atlassian-labs/atlaspack/pull/905) [`432d571`](https://github.com/atlassian-labs/atlaspack/commit/432d571ea4e9fc67be12304fcafe8c445e844174) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Improve JS worker farm performance in V3

- [#887](https://github.com/atlassian-labs/atlaspack/pull/887) [`042cd95`](https://github.com/atlassian-labs/atlaspack/commit/042cd95a32ad38cd02d57aa3344c36d4e7ab8f9c) Thanks [@JakeLane](https://github.com/JakeLane)! - Add safe asset gating with contenthash for Compiled CSS-in-JS

- [#893](https://github.com/atlassian-labs/atlaspack/pull/893) [`28f5424`](https://github.com/atlassian-labs/atlaspack/commit/28f5424f7e2080dd4fbbeb1bc5314a530197a23e) Thanks [@matt-koko](https://github.com/matt-koko)! - Add suppoort for directory entry points to target requests in v3.

- [#898](https://github.com/atlassian-labs/atlaspack/pull/898) [`a884bd2`](https://github.com/atlassian-labs/atlaspack/commit/a884bd2a6bd6f37d088fb886dd9b88e85328501b) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Fix issue where aliased files that depend on the aliases file itself would cause invalid self dependencies.

  This solves an issue when aliases are used to create wrapper modules that re-export items from the original module, causing a self-dependency cycle.
  Aliases will now not be resolved if they cause the dependency to point back to the resolve from location.

- [#899](https://github.com/atlassian-labs/atlaspack/pull/899) [`5710532`](https://github.com/atlassian-labs/atlaspack/commit/57105322b26ce42af2cbfcc0506cff929e50b630) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add HMR and react-refresh support to v3

- [#906](https://github.com/atlassian-labs/atlaspack/pull/906) [`44eb8c3`](https://github.com/atlassian-labs/atlaspack/commit/44eb8c388d3e63f1ef5d835aee7aee5d1bb0620f) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Improve V3 JSON transformer perf

## 3.11.0

### Minor Changes

- [#789](https://github.com/atlassian-labs/atlaspack/pull/789) [`73168c2`](https://github.com/atlassian-labs/atlaspack/commit/73168c275a5d9abff9907bcf536b340bca1ed5f0) Thanks [@marcins](https://github.com/marcins)! - Use an in-sourced version of @parcel/source-map, as @atlaspack/source-map

### Patch Changes

- [#890](https://github.com/atlassian-labs/atlaspack/pull/890) [`7dd5bd8`](https://github.com/atlassian-labs/atlaspack/commit/7dd5bd89ff60c7b324347d772729eb4c3314f01e) Thanks [@matt-koko](https://github.com/matt-koko)! - fix sideEffects not defaulting to true correctly in v3

- [#884](https://github.com/atlassian-labs/atlaspack/pull/884) [`c8a0e51`](https://github.com/atlassian-labs/atlaspack/commit/c8a0e51b1096d038a64644ad02fe68383f58682a) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Fix config loading precedence for v3 transformer patterns

- [#896](https://github.com/atlassian-labs/atlaspack/pull/896) [`71900f3`](https://github.com/atlassian-labs/atlaspack/commit/71900f3508d53c3882ca8ea71501ba3069687d4e) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Allow optional HMR options in V3

- [#894](https://github.com/atlassian-labs/atlaspack/pull/894) [`2c4953e`](https://github.com/atlassian-labs/atlaspack/commit/2c4953e20dc1a6b012792081667aefeb9340505e) Thanks [@benjervis](https://github.com/benjervis)! - Add an `on_new_build` hook to the ResolverPlugin trait, which allows us to clear the resolver cache between builds. This allows for the discovery of previously non-existent assets on the next incremental build.

- [#889](https://github.com/atlassian-labs/atlaspack/pull/889) [`3fe7d4e`](https://github.com/atlassian-labs/atlaspack/commit/3fe7d4e821bee162fcbbaf9278b107a5eead944f) Thanks [@marcins](https://github.com/marcins)! - Updates the swc_atlaskit_tokens crate with a bugfix

## 3.10.0

### Minor Changes

- [#869](https://github.com/atlassian-labs/atlaspack/pull/869) [`cfb4707`](https://github.com/atlassian-labs/atlaspack/commit/cfb4707087498e4fa4dcf10753fe984a248d196b) Thanks [@benjervis](https://github.com/benjervis)! - Adds a feature to the V3 devloop that will minimise the amount of work done if the change is only a content change.

- [#874](https://github.com/atlassian-labs/atlaspack/pull/874) [`1468695`](https://github.com/atlassian-labs/atlaspack/commit/1468695fc0c9d06f060a6da9e9b0e154f11dff34) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add native `@atlaspack/transformer-svg` implementation

### Patch Changes

- [#873](https://github.com/atlassian-labs/atlaspack/pull/873) [`ec3abe4`](https://github.com/atlassian-labs/atlaspack/commit/ec3abe4dffc98560a850fd2f71fb566577e6c99c) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - cleanup deduplicateReporters flag

- [#868](https://github.com/atlassian-labs/atlaspack/pull/868) [`c7fe3f7`](https://github.com/atlassian-labs/atlaspack/commit/c7fe3f76f247e9e20299e205e2df0a16c418eaf2) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Fix issue where nested Promise.resolve calls mixed with dynamic imports could cause build errors

- [#856](https://github.com/atlassian-labs/atlaspack/pull/856) [`f31b041`](https://github.com/atlassian-labs/atlaspack/commit/f31b04107e9077c9946aadb99f6f91bb69703bb7) Thanks [@matt-koko](https://github.com/matt-koko)! - Handle Directory Entry Points in v3

- [#859](https://github.com/atlassian-labs/atlaspack/pull/859) [`8180981`](https://github.com/atlassian-labs/atlaspack/commit/8180981be14c00f9570adb70d3f350bd91d6ec0a) Thanks [@benjervis](https://github.com/benjervis)! - Re-use asset graphs when building in Native, if we have one left over from a previous incremental build

- [#878](https://github.com/atlassian-labs/atlaspack/pull/878) [`ae77e74`](https://github.com/atlassian-labs/atlaspack/commit/ae77e7452a466b43b3fa5bed24d4ba26345ed765) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Ensure path requests don't run multiple times

- [#867](https://github.com/atlassian-labs/atlaspack/pull/867) [`f0a496f`](https://github.com/atlassian-labs/atlaspack/commit/f0a496f70fc8652e090cf1b3f6260e8cfbb796e2) Thanks [@JakeLane](https://github.com/JakeLane)! - Add benchmarking API to rust

- [#875](https://github.com/atlassian-labs/atlaspack/pull/875) [`540f253`](https://github.com/atlassian-labs/atlaspack/commit/540f253dfdcd1a5caebbdc0b197319d439404aae) Thanks [@marcins](https://github.com/marcins)! - Allow configuring the `ascii_only` output of the `emit` function

## 3.9.1

### Patch Changes

- [#855](https://github.com/atlassian-labs/atlaspack/pull/855) [`339b600`](https://github.com/atlassian-labs/atlaspack/commit/339b60095d755742cea50f811d08ccc44a4ae521) Thanks [@matt-koko](https://github.com/matt-koko)! - Make diagnostic error message for parsing errors in package.json files in v3 more ergonomic

- [#863](https://github.com/atlassian-labs/atlaspack/pull/863) [`373ee2d`](https://github.com/atlassian-labs/atlaspack/commit/373ee2d3b5cc315df1e90e647619f915892e2b87) Thanks [@matt-koko](https://github.com/matt-koko)! - Revert clean up of resolver optimisation feature-flag.
  Reverts PR: 'Clean-up resolver optimisation #816'

## 3.9.0

### Minor Changes

- [#837](https://github.com/atlassian-labs/atlaspack/pull/837) [`02f6aa1`](https://github.com/atlassian-labs/atlaspack/commit/02f6aa1906953fc184d2b49c905c2ef815cb878d) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Add new `global_this_aliaser` transformer

- [#846](https://github.com/atlassian-labs/atlaspack/pull/846) [`58527ee`](https://github.com/atlassian-labs/atlaspack/commit/58527eec15c1aebaaadbeb63586f3082c16beae3) Thanks [@JakeLane](https://github.com/JakeLane)! - Creating a new temp package @atlaspack/transformer-compiled-css-in-js to aid in native migration from babel

- [#842](https://github.com/atlassian-labs/atlaspack/pull/842) [`525898e`](https://github.com/atlassian-labs/atlaspack/commit/525898e33cc229a4bc938ae853732be36d20c01a) Thanks [@OscarCookeAbbott](https://github.com/OscarCookeAbbott)! - Add new `lazy_loading` transformer

- [#777](https://github.com/atlassian-labs/atlaspack/pull/777) [`cfb39a0`](https://github.com/atlassian-labs/atlaspack/commit/cfb39a0d729eb620cf2ca1611750a2bf7a080d08) Thanks [@matt-koko](https://github.com/matt-koko)! - Added logic to rust JS transformer to account for JSX transformations in scenarios when the file extension of the asset is NOT .jsx or .tsx. The logic to determine whether the file should be treated as JSX syntax now mirrors that of the existing v2 behaviour. Several unit tests and integration tests have been introduced to ensure this parity is maintained.

- [#847](https://github.com/atlassian-labs/atlaspack/pull/847) [`9cd9521`](https://github.com/atlassian-labs/atlaspack/commit/9cd9521978f783046e2ae4ce78f2de7aeb07d073) Thanks [@marcins](https://github.com/marcins)! - Implement a new transformer for Atlaskit Tokens, re-using infrastructure from the existing JS transformer.

### Patch Changes

- [#844](https://github.com/atlassian-labs/atlaspack/pull/844) [`d0c7bea`](https://github.com/atlassian-labs/atlaspack/commit/d0c7bea04458255b4c5d4299600e734b5f919fe1) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - deduplicate reporters from config

- [#851](https://github.com/atlassian-labs/atlaspack/pull/851) [`1086c6a`](https://github.com/atlassian-labs/atlaspack/commit/1086c6a2c59271b63b3fb78e6acdb9d3a0dbf354) Thanks [@benjervis](https://github.com/benjervis)! - Fix missing edges in the asset graph when working with discovered assets.

  When we are transforming an asset that returns "discovered" assets (e.g. CSS modules), we add an edge from the dependency to the asset, and then from the dependency to the discovered asset/s.

  However, we also have some logic to skip some steps if the asset that is being referenced has already been transformed, instead just creating an edge from the new dependency to the existing asset node.

  Unfortunately this reuse logic did not account for the discovered assets when adding edges, only connecting the dependency with the main asset. This has been addressed in this PR.

## 3.8.3

### Patch Changes

- [#816](https://github.com/atlassian-labs/atlaspack/pull/816) [`79a7e22`](https://github.com/atlassian-labs/atlaspack/commit/79a7e22ef119891a2f4180a9d3cc66b38dd52092) Thanks [@yamadapc](https://github.com/yamadapc)! - Clean-up resolver optimisation feature-flag

- [#840](https://github.com/atlassian-labs/atlaspack/pull/840) [`17dfea9`](https://github.com/atlassian-labs/atlaspack/commit/17dfea9e9f3169807808520df9c09ebf70dc8b10) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - cleanup inlineStringReplacmentPerf flag

- [#831](https://github.com/atlassian-labs/atlaspack/pull/831) [`27fd73f`](https://github.com/atlassian-labs/atlaspack/commit/27fd73fa07d358653f1be6f2d15d72dc5d8fc2fd) Thanks [@benjervis](https://github.com/benjervis)! - Update some Rust internals to use Arcs instead of passing references. This won't make any difference in the immediate term, but is required setup for the next set of changes

- [#834](https://github.com/atlassian-labs/atlaspack/pull/834) [`3091fa3`](https://github.com/atlassian-labs/atlaspack/commit/3091fa36425ecffe3938e55247a035b08cda37a2) Thanks [@benjervis](https://github.com/benjervis)! - We no longer want to use `meta` fields internally in Atlaspack, so they have been removed from the Rust side of the codebase, and are mapped back to the legacy format on the JS side.

## 3.8.2

### Patch Changes

- [#790](https://github.com/atlassian-labs/atlaspack/pull/790) [`0207171`](https://github.com/atlassian-labs/atlaspack/commit/0207171e59e985c51e105aec2e0a99de174374bd) Thanks [@benjervis](https://github.com/benjervis)! - Clean up the `unusedComputedPropertyFix` feature flag

- [#786](https://github.com/atlassian-labs/atlaspack/pull/786) [`bbe4e28`](https://github.com/atlassian-labs/atlaspack/commit/bbe4e28c89e5e9284bd730075d4d6f2a3cb37b21) Thanks [@benjervis](https://github.com/benjervis)! - Add `hmr_options` to the native transformer to prevent applying react refresh when it's not in use.

## 3.8.1

### Patch Changes

- [#785](https://github.com/atlassian-labs/atlaspack/pull/785) [`0e7dd5e`](https://github.com/atlassian-labs/atlaspack/commit/0e7dd5ec6fbe05aa9e0bb5775a9d0975f206a922) Thanks [@matt-koko](https://github.com/matt-koko)! - We need to re-publish every package in Atlaspack with the corrected types field.

- [#421](https://github.com/atlassian-labs/atlaspack/pull/421) [`686a398`](https://github.com/atlassian-labs/atlaspack/commit/686a398faa1f9e19cbf9274add2c46e246bafba8) Thanks [@mattcompiles](https://github.com/mattcompiles)! - - Fix native respondToFsEvents API
  - Fix native handling of failed requests, allowing them to rebuild when necessary
  - Fix native environment id type

## 3.8.0

### Minor Changes

- [#767](https://github.com/atlassian-labs/atlaspack/pull/767) [`038e87a`](https://github.com/atlassian-labs/atlaspack/commit/038e87a7858d39556d59d3a2d17db534d45f62c6) Thanks [@marcins](https://github.com/marcins)! - Implement a new feature `allowExplicitTargetEntries` where entries provided as entries can be filtered by the source property in targets to allow different targets to be built for different subsets of entries.

- [#769](https://github.com/atlassian-labs/atlaspack/pull/769) [`f6532d7`](https://github.com/atlassian-labs/atlaspack/commit/f6532d7a4f7f007bd4e5e36af04dd466f0b9f572) Thanks [@marcins](https://github.com/marcins)! - Adds a new feature to support adding custom `env` properties in a target, that are available in the Environment during the build. A new feature flag `customEnvInTargets` has been added to gate this feature.

- [#774](https://github.com/atlassian-labs/atlaspack/pull/774) [`602f8ed`](https://github.com/atlassian-labs/atlaspack/commit/602f8ed9d8381301df8b2cc82c1d5cf6f2f94fec) Thanks [@JakeLane](https://github.com/JakeLane)! - Add feature flag exportsRebindingOptimisation which detects cases where we don't need the rebinding helper for esm exports

### Patch Changes

- [#780](https://github.com/atlassian-labs/atlaspack/pull/780) [`eedcbc4`](https://github.com/atlassian-labs/atlaspack/commit/eedcbc408fc1e86a2a8e25f1a41c57146d8529e1) Thanks [@JakeLane](https://github.com/JakeLane)! - Fix isStaticBindingSafe in v3

- [#776](https://github.com/atlassian-labs/atlaspack/pull/776) [`5a0363f`](https://github.com/atlassian-labs/atlaspack/commit/5a0363f1086e81068959b87e92064bed5a11a9b4) Thanks [@benjervis](https://github.com/benjervis)! - Guard against empty buffers being returned from JS workers, when using the V3 asset graph build

- [#778](https://github.com/atlassian-labs/atlaspack/pull/778) [`0684997`](https://github.com/atlassian-labs/atlaspack/commit/0684997c127a6204af1376b36e556fddd1ba5557) Thanks [@alshdavid](https://github.com/alshdavid)! - Updated internal dependencies

## 3.7.0

### Minor Changes

- [#766](https://github.com/atlassian-labs/atlaspack/pull/766) [`53dd47b`](https://github.com/atlassian-labs/atlaspack/commit/53dd47bd6d23cd47f87297347f03a609ab38a03d) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add support for resolving `module:es2019` main fields

## 3.6.2

### Patch Changes

- [#757](https://github.com/atlassian-labs/atlaspack/pull/757) [`3cfb7cf`](https://github.com/atlassian-labs/atlaspack/commit/3cfb7cfd90b78a5c48ce717e779ff789769825a3) Thanks [@marcins](https://github.com/marcins)! - Clean up the `inlineIsolatedScripts` feature flag

## 3.6.1

### Patch Changes

- [#742](https://github.com/atlassian-labs/atlaspack/pull/742) [`ee040bb`](https://github.com/atlassian-labs/atlaspack/commit/ee040bb6428f29b57d892ddd8107e29077d08ffd) Thanks [@yamadapc](https://github.com/yamadapc)! - Internal changes and bug fixes to environmentDeduplication flag

## 3.6.0

### Minor Changes

- [#733](https://github.com/atlassian-labs/atlaspack/pull/733) [`ad26146`](https://github.com/atlassian-labs/atlaspack/commit/ad26146f13b4c1cc65d4a0f9c67060b90ef14ff3) Thanks [@yamadapc](https://github.com/yamadapc)! - Add support for adding react displayName to components

- [#732](https://github.com/atlassian-labs/atlaspack/pull/732) [`7f5841c`](https://github.com/atlassian-labs/atlaspack/commit/7f5841c39df049f9546cccbeea2a7337e0337b45) Thanks [@vykimnguyen](https://github.com/vykimnguyen)! - add tesseract context

### Patch Changes

- [#730](https://github.com/atlassian-labs/atlaspack/pull/730) [`f1b48e7`](https://github.com/atlassian-labs/atlaspack/commit/f1b48e7a04e005cef0f36a3e692087a9ecdb6f7a) Thanks [@alshdavid](https://github.com/alshdavid)! - Fixing types

## 3.5.0

### Minor Changes

- [#731](https://github.com/atlassian-labs/atlaspack/pull/731) [`23d561e`](https://github.com/atlassian-labs/atlaspack/commit/23d561e51e68b0c38fd1ff4e4fb173e5e7b01cf2) Thanks [@marcins](https://github.com/marcins)! - Implement "inline isolated" scripts

## 3.4.2

### Patch Changes

- [#720](https://github.com/atlassian-labs/atlaspack/pull/720) [`d2fd849`](https://github.com/atlassian-labs/atlaspack/commit/d2fd849770fe6305e9c694bd97b1bd905abd9d94) Thanks [@alshdavid](https://github.com/alshdavid)! - Migrate to TypeScript

## 3.4.1

### Patch Changes

- [#686](https://github.com/atlassian-labs/atlaspack/pull/686) [`becf977`](https://github.com/atlassian-labs/atlaspack/commit/becf977f625d5ee46dae3d4c679f173bf5f40cc0) Thanks [@benjervis](https://github.com/benjervis)! - Fix (behind a feature flag) the bug where non-static property access of an imported object was not being considered used by the collector.

- [#685](https://github.com/atlassian-labs/atlaspack/pull/685) [`f0f7c71`](https://github.com/atlassian-labs/atlaspack/commit/f0f7c7168a1d3d18c6f30d2daed611275692b7c5) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Fixes an issue where star re-exports of empty files (usually occurring in compiled typescript libraries) could cause exports to undefined at runtime.
  Fix is behind the feature-flag `emptyFileStarRexportFix`.

## 3.4.0

### Minor Changes

- [#671](https://github.com/atlassian-labs/atlaspack/pull/671) [`c75bf55`](https://github.com/atlassian-labs/atlaspack/commit/c75bf553fff4decc285b5fd499a275853b18f8f2) Thanks [@matt-koko](https://github.com/matt-koko)! - The @atlaspack/rust package should have been bumped in [pull request 633](https://github.com/atlassian-labs/atlaspack/pull/633). This has resulted in the JS half of those changes being released, but not the Rust half.

  Rectifying by creating a new changeset now.

## 3.3.5

### Patch Changes

- [#594](https://github.com/atlassian-labs/atlaspack/pull/594) [`35fdd4b`](https://github.com/atlassian-labs/atlaspack/commit/35fdd4b52da0af20f74667f7b8adfb2f90279b7c) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix issue where cache database could become invalid due to stale readers

- [#572](https://github.com/atlassian-labs/atlaspack/pull/572) [`6dd4ccb`](https://github.com/atlassian-labs/atlaspack/commit/6dd4ccb753541de32322d881f973d571dd57e4ca) Thanks [@yamadapc](https://github.com/yamadapc)! - Add feature-flagged change which removes all environment duplication around objects

## 3.3.4

### Patch Changes

- [#583](https://github.com/atlassian-labs/atlaspack/pull/583) [`124b7ff`](https://github.com/atlassian-labs/atlaspack/commit/124b7fff44f71aac9fbad289a9a9509b3dfc9aaa) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix problem where cache writes could start to fail during a V3 build

- [#568](https://github.com/atlassian-labs/atlaspack/pull/568) [`e052521`](https://github.com/atlassian-labs/atlaspack/commit/e0525210850ed1606146eb86991049cf567c5dec) Thanks [@yamadapc](https://github.com/yamadapc)! - Migrate to parking_lot locks to prevent crashes

- [#564](https://github.com/atlassian-labs/atlaspack/pull/564) [`15c6d70`](https://github.com/atlassian-labs/atlaspack/commit/15c6d7000bd89da876bc590aa75b17a619a41896) Thanks [@benjervis](https://github.com/benjervis)! - The `SourceField` enum in package.json parsing is now marked as "untagged", allowing it to be parsed properly.

- [#591](https://github.com/atlassian-labs/atlaspack/pull/591) [`e4d966c`](https://github.com/atlassian-labs/atlaspack/commit/e4d966c3c9c4292c5013372ae65b10d19d4bacc6) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix bug where renames would not get handled correctly

- [#569](https://github.com/atlassian-labs/atlaspack/pull/569) [`42a775d`](https://github.com/atlassian-labs/atlaspack/commit/42a775de8eec638ad188f3271964170d8c04d84b) Thanks [@benjervis](https://github.com/benjervis)! - There are three types of results that a resolver can return:
  - A successful resolution
  - "Unresolved" when the resolver could not find a match
  - "Excluded" when the result should not be included in the bundle

  This last case wasn't being handle in the NAPI conversion layer, and so was falling through as a successful resolution with no details.

- [#589](https://github.com/atlassian-labs/atlaspack/pull/589) [`29c2f10`](https://github.com/atlassian-labs/atlaspack/commit/29c2f106de9679adfb5afa04e1910471dc65a427) Thanks [@yamadapc](https://github.com/yamadapc)! - Do not use libgit

- [#586](https://github.com/atlassian-labs/atlaspack/pull/586) [`1ef91fc`](https://github.com/atlassian-labs/atlaspack/commit/1ef91fcc863fdd2831511937083dbbc1263b3d9d) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix issue where LMDB database handle could become invalid

## 3.3.3

### Patch Changes

- [#558](https://github.com/atlassian-labs/atlaspack/pull/558) [`1ab0a27`](https://github.com/atlassian-labs/atlaspack/commit/1ab0a275aeca40350415e2b03e7440d1dddc6228) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix bug handling dirty deleted git files

- [#559](https://github.com/atlassian-labs/atlaspack/pull/559) [`b8a4ae8`](https://github.com/atlassian-labs/atlaspack/commit/b8a4ae8f83dc0a83d8b145c5f729936ce52080a3) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix bugs in VCS cache invalidation

## 3.3.2

### Patch Changes

- [#549](https://github.com/atlassian-labs/atlaspack/pull/549) [`556d6ab`](https://github.com/atlassian-labs/atlaspack/commit/556d6ab8ede759fa7f37fcd3f4da336ef1c55e8f) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix log file RUST_LOG levels

## 3.3.1

### Patch Changes

- [#542](https://github.com/atlassian-labs/atlaspack/pull/542) [`e0f5337`](https://github.com/atlassian-labs/atlaspack/commit/e0f533757bd1019dbd108a04952c87da15286e09) Thanks [@yamadapc](https://github.com/yamadapc)! - Add feature-flagged option to use rayon thread-pool to optimize inline requires

## 3.3.0

### Minor Changes

- [#541](https://github.com/atlassian-labs/atlaspack/pull/541) [`e2ba0f6`](https://github.com/atlassian-labs/atlaspack/commit/e2ba0f69702656f3d1ce95ab1454e35062b13b39) Thanks [@yamadapc](https://github.com/yamadapc)! - Add database compaction debug command

- [#531](https://github.com/atlassian-labs/atlaspack/pull/531) [`d2c50c2`](https://github.com/atlassian-labs/atlaspack/commit/d2c50c2c020888b33bb25b8690d9320c2b69e2a6) Thanks [@yamadapc](https://github.com/yamadapc)! - Add way to iterate LMDB cache keys

### Patch Changes

- [#540](https://github.com/atlassian-labs/atlaspack/pull/540) [`46a90dc`](https://github.com/atlassian-labs/atlaspack/commit/46a90dccd019a26b222c878a92d23acc75dc67c5) Thanks [@yamadapc](https://github.com/yamadapc)! - Log verbose errors when failing to read VCS files

## 3.2.0

### Minor Changes

- [#525](https://github.com/atlassian-labs/atlaspack/pull/525) [`cb9da16`](https://github.com/atlassian-labs/atlaspack/commit/cb9da16fb2648e7f53c64df0313f60d5fb8970cc) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix issues with large blob cache writes, run cache writes in a write transaction

### Patch Changes

- [#527](https://github.com/atlassian-labs/atlaspack/pull/527) [`1a2c14c`](https://github.com/atlassian-labs/atlaspack/commit/1a2c14c3cd4587551cc12e94d0680c8b71ea12bf) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix warnings when creating multiple instances on a process

## 3.1.1

### Patch Changes

- [#458](https://github.com/atlassian-labs/atlaspack/pull/458) [`f27d39e`](https://github.com/atlassian-labs/atlaspack/commit/f27d39e767b06def059944b3bc5fd50797eaea96) Thanks [@yamadapc](https://github.com/yamadapc)! - Migrate to LazyLock from lazy_static

## 3.1.0

### Minor Changes

- [#491](https://github.com/atlassian-labs/atlaspack/pull/491) [`a891d65`](https://github.com/atlassian-labs/atlaspack/commit/a891d652bc4eb3d757d381adf65c5083f706effc) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Support ignore comments for node replacements

  Adding `#__ATLASPACK_IGNORE__` before `__filename` and `__dirname` will now disable the default node replacement behaviour of these variables. This is useful when you want your compiled output to be aware of it's runtime directory rather than it's pre-compiled source directory.

  ```js
  const dirname = /*#__ATLASPACK_IGNORE__*/ __dirname;
  ```

### Patch Changes

- [#495](https://github.com/atlassian-labs/atlaspack/pull/495) [`d02eab9`](https://github.com/atlassian-labs/atlaspack/commit/d02eab95eb60bf7457e0869af0b773608592c0e6) Thanks [@yamadapc](https://github.com/yamadapc)! - Update with sentry tracing support

- [#514](https://github.com/atlassian-labs/atlaspack/pull/514) [`fb87a90`](https://github.com/atlassian-labs/atlaspack/commit/fb87a901973776b33ca4ce530e9d71669a9bd36d) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix reading file contents on certain sparse checkouts

- [#498](https://github.com/atlassian-labs/atlaspack/pull/498) [`7b9e8cf`](https://github.com/atlassian-labs/atlaspack/commit/7b9e8cf29e01a98e72e46b2b2fb74ccc514f4463) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix compile time flags (sentry integration, crash reporting, memory allocator)

## 3.0.1

### Patch Changes

- [#444](https://github.com/atlassian-labs/atlaspack/pull/444) [`80bd57b`](https://github.com/atlassian-labs/atlaspack/commit/80bd57b9f9e966563957dee0780d956a682eb2d4) Thanks [@yamadapc](https://github.com/yamadapc)! - Allow missing .yarn-state.yml files without throwing on VCS file change reads

- [#448](https://github.com/atlassian-labs/atlaspack/pull/448) [`ae70b81`](https://github.com/atlassian-labs/atlaspack/commit/ae70b810384cf58f9c57d341ab4c925c7bb2060c) Thanks [@yamadapc](https://github.com/yamadapc)! - Upgrade GLIBC to 2.35

- [#487](https://github.com/atlassian-labs/atlaspack/pull/487) [`c0a61a9`](https://github.com/atlassian-labs/atlaspack/commit/c0a61a92405b6830fe39cc17622cc2e97bf02dd7) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix listing diff for VCS filesystem on sparse checkouts

- [#488](https://github.com/atlassian-labs/atlaspack/pull/488) [`cb35e7d`](https://github.com/atlassian-labs/atlaspack/commit/cb35e7d2b90b372de8401792915f12f410508d24) Thanks [@yamadapc](https://github.com/yamadapc)! - Binaries are now built on debian bullseye

- [#459](https://github.com/atlassian-labs/atlaspack/pull/459) [`6ec11f1`](https://github.com/atlassian-labs/atlaspack/commit/6ec11f10a9366fb8a9fc0475c7678235056bd80e) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix segmentation faults on exit

- [#478](https://github.com/atlassian-labs/atlaspack/pull/478) [`570493b`](https://github.com/atlassian-labs/atlaspack/commit/570493beaf754e7985aebc7daaaf6dfcfa8fe56b) Thanks [@yamadapc](https://github.com/yamadapc)! - The first attempt at Version Packages didn't include the built artifacts.
  This has hopefully been fixed, so this change will force those packages to re-release.

## 3.0.0

### Major Changes

- [#402](https://github.com/atlassian-labs/atlaspack/pull/402) [`cc66aaa`](https://github.com/atlassian-labs/atlaspack/commit/cc66aaa66d67dd0cb89e083f387a278e74aad3f0) Thanks [@alshdavid](https://github.com/alshdavid)! - Initialize AtlaspackNative async

### Minor Changes

- [#339](https://github.com/atlassian-labs/atlaspack/pull/339) [`bfe81e5`](https://github.com/atlassian-labs/atlaspack/commit/bfe81e551c4e4bb2cac7fc4745222e66962c1728) Thanks [@yamadapc](https://github.com/yamadapc)! - Update cache invalidation metrics with build type

- [#346](https://github.com/atlassian-labs/atlaspack/pull/346) [`9572aca`](https://github.com/atlassian-labs/atlaspack/commit/9572aca2a2313a3c05551f73e556128e77a37732) Thanks [@pancaspe87](https://github.com/pancaspe87)! - Add tracing logs around yarn state scanning

- [#344](https://github.com/atlassian-labs/atlaspack/pull/344) [`34b740d`](https://github.com/atlassian-labs/atlaspack/commit/34b740d4e2449fba7b50cb9708c56d8033dca5b9) Thanks [@pancaspe87](https://github.com/pancaspe87)! - Add tracing logs for dirty files listing

- [#366](https://github.com/atlassian-labs/atlaspack/pull/366) [`4812d0f`](https://github.com/atlassian-labs/atlaspack/commit/4812d0f7400af0f8416f1b7175ecb87700860a68) Thanks [@alshdavid](https://github.com/alshdavid)! - Added NapiWorkerPool

- [#357](https://github.com/atlassian-labs/atlaspack/pull/357) [`80d963e`](https://github.com/atlassian-labs/atlaspack/commit/80d963ed950f5d742ebd78014cf74f3c65cd4474) Thanks [@alshdavid](https://github.com/alshdavid)! - Added AtlaspackV3Options.featureFlags

### Patch Changes

- [#438](https://github.com/atlassian-labs/atlaspack/pull/438) [`fa4fcf6`](https://github.com/atlassian-labs/atlaspack/commit/fa4fcf69a82b0a3727066ada6e93a149b259936e) Thanks [@yamadapc](https://github.com/yamadapc)! - Strip comments on optimizer

- [#401](https://github.com/atlassian-labs/atlaspack/pull/401) [`cd964ee`](https://github.com/atlassian-labs/atlaspack/commit/cd964eed5a330ae63733656ded691d1ea3afe4e3) Thanks [@MonicaOlejniczak](https://github.com/MonicaOlejniczak)! - Fix respondToFsEvents return type

- [#378](https://github.com/atlassian-labs/atlaspack/pull/378) [`ce4ce95`](https://github.com/atlassian-labs/atlaspack/commit/ce4ce953914e08991cf58c70c98f758690e5ee21) Thanks [@yamadapc](https://github.com/yamadapc)! - Add feature-flagged optimization to resolver specifier handling

- [#392](https://github.com/atlassian-labs/atlaspack/pull/392) [`28dee1d`](https://github.com/atlassian-labs/atlaspack/commit/28dee1db7d9a995161b45f76c1a03b80ccaeab4b) Thanks [@alshdavid](https://github.com/alshdavid)! - Added win32 target to lmdblite

- [#427](https://github.com/atlassian-labs/atlaspack/pull/427) [`a317453`](https://github.com/atlassian-labs/atlaspack/commit/a317453432b7f30e98f2a4cbcafdaa5601bcde63) Thanks [@alshdavid](https://github.com/alshdavid)! - Enabled Rust rust_2018_idioms lints and updated files to match linting rules

- [#349](https://github.com/atlassian-labs/atlaspack/pull/349) [`2055adb`](https://github.com/atlassian-labs/atlaspack/commit/2055adbe31de792e2a2a591b94d2f33f50735879) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix bug in inline requires where it'd produce invalid const statements

- [#350](https://github.com/atlassian-labs/atlaspack/pull/350) [`cfa1c63`](https://github.com/atlassian-labs/atlaspack/commit/cfa1c63d710c5f9c9abc55f34220b70fb517c3b8) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix VCS watcher handling of new yarn.lock files between revisions

- [#387](https://github.com/atlassian-labs/atlaspack/pull/387) [`17427a2`](https://github.com/atlassian-labs/atlaspack/commit/17427a2b2fc9c34ef0b941907c2868edef6d1507) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Fix handling of distDir from target descriptors

- [#365](https://github.com/atlassian-labs/atlaspack/pull/365) [`104a46a`](https://github.com/atlassian-labs/atlaspack/commit/104a46a5ee1fae176d29fcc6420d6bd9c01b35b1) Thanks [@benjervis](https://github.com/benjervis)! - Fix bug that caused variables preceding their require to be missed (see [pull request] for more information).

  [pull request]: https://github.com/atlassian-labs/atlaspack/pull/365

- [#429](https://github.com/atlassian-labs/atlaspack/pull/429) [`4837b69`](https://github.com/atlassian-labs/atlaspack/commit/4837b6988e56ca842a24797b796160964d3696ce) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Increase performance of inline bundle packaging (enabled via `featureFlags.inlineStringReplacementPerf`)

- [#418](https://github.com/atlassian-labs/atlaspack/pull/418) [`e5fa92d`](https://github.com/atlassian-labs/atlaspack/commit/e5fa92de26c87fb5d4d681af1931451749ba970a) Thanks [@yamadapc](https://github.com/yamadapc)! - Do not run VCS queries on the main thread

- [#367](https://github.com/atlassian-labs/atlaspack/pull/367) [`3650f7c`](https://github.com/atlassian-labs/atlaspack/commit/3650f7c9ab803b5ae20b223e82b2268a1b614e43) Thanks [@mattcompiles](https://github.com/mattcompiles)! - Add basic incremental build support to V3

- [#414](https://github.com/atlassian-labs/atlaspack/pull/414) [`eff9809`](https://github.com/atlassian-labs/atlaspack/commit/eff98093703b9999a511b87a19562f5aaccfcb53) Thanks [@alshdavid](https://github.com/alshdavid)! - Added type:commonjs to package.json files

- [#359](https://github.com/atlassian-labs/atlaspack/pull/359) [`c2ef915`](https://github.com/atlassian-labs/atlaspack/commit/c2ef915dc54784ce4b8180025ac1b2e13b375002) Thanks [@alshdavid](https://github.com/alshdavid)! - Added support for string featureflags to native

- [#368](https://github.com/atlassian-labs/atlaspack/pull/368) [`f635123`](https://github.com/atlassian-labs/atlaspack/commit/f635123f9a06961bc5e053e237f1023f10800ea3) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix finding project root path based on .git / .hg directories

- [#372](https://github.com/atlassian-labs/atlaspack/pull/372) [`8fae5f3`](https://github.com/atlassian-labs/atlaspack/commit/8fae5f3005bd7c806b175b4df1754abf58922591) Thanks [@yamadapc](https://github.com/yamadapc)! - Reduce allocations in the resolver

- [#410](https://github.com/atlassian-labs/atlaspack/pull/410) [`67df3f1`](https://github.com/atlassian-labs/atlaspack/commit/67df3f1af1432d77ee6b8850010d976d3313693a) Thanks [@yamadapc](https://github.com/yamadapc)! - Fix sparse checkout support for VCS watcher

- [#345](https://github.com/atlassian-labs/atlaspack/pull/345) [`0c3ad7a`](https://github.com/atlassian-labs/atlaspack/commit/0c3ad7a302330da1d5e3c025963cc583eb5c28ed) Thanks [@yamadapc](https://github.com/yamadapc)! - Modify how VCS watcher change events are forwarded

## 2.13.1

### Patch Changes

- [`3ddd868`](https://github.com/atlassian-labs/atlaspack/commit/3ddd8682a6edb5c6a35357cfa3ade5741aff5f06) Thanks [@yamadapc](https://github.com/yamadapc)! - Add identifier registry and VCS tracing

## 2.13.0

### Minor Changes

- [#335](https://github.com/atlassian-labs/atlaspack/pull/335) [`b4dbd4d`](https://github.com/atlassian-labs/atlaspack/commit/b4dbd4d5b23d1b7aa3fcdf59cc7bc8bedd3a59cf) Thanks [@yamadapc](https://github.com/yamadapc)! - Initial changeset release
