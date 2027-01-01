use std::collections::HashSet;
use std::sync::Arc;

use atlaspack_plugin_optimizer_inline_requires::IgnorePattern;
use atlaspack_swc_runner::runner::run_visit;
use napi::{Env, JsObject};
use napi_derive::napi;
use swc_core::atoms::Atom;

use crate::sourcemap::source_map_from_vlq_json;

#[napi(object)]
pub struct InlineRequiresOptimizerInput {
  pub code: String,
  pub source_maps: bool,
  pub ignore_module_ids: Vec<String>,
}

#[napi(object)]
pub struct InlineRequiresOptimizerResult {
  pub code: String,
  pub source_map: Option<String>,
}

#[napi]
pub fn run_inline_requires_optimizer(
  input: InlineRequiresOptimizerInput,
) -> napi::Result<InlineRequiresOptimizerResult> {
  run_inline_requires(
    &input.code,
    input.source_maps,
    IgnorePattern::ModuleIdHashSet(input.ignore_module_ids.into_iter().map(Atom::new).collect()),
  )
}

fn run_inline_requires(
  code: &str,
  source_maps: bool,
  ignore_pattern: IgnorePattern,
) -> napi::Result<InlineRequiresOptimizerResult> {
  let result = run_visit(code, |ctx| {
    atlaspack_plugin_optimizer_inline_requires::InlineRequiresOptimizer::builder()
      .unresolved_mark(ctx.unresolved_mark)
      .add_ignore_pattern(ignore_pattern)
      .build()
  })
  .map_err(|err| {
    napi::Error::from_reason(format!(
      "[napi] Failed to run inline require optimizer: {}",
      err
    ))
  })?;

  Ok(InlineRequiresOptimizerResult {
    code: result.output_code,
    source_map: if source_maps {
      let source_map = String::from_utf8(result.source_map).map_err(|err| {
        napi::Error::from_reason(format!("[napi] Invalid utf-8 source map output: {}", err))
      })?;
      Some(source_map)
    } else {
      None
    },
  })
}

/// Runs in the rayon thread pool
#[napi]
pub fn run_inline_requires_optimizer_async(
  env: Env,
  input: InlineRequiresOptimizerInput,
) -> napi::Result<JsObject> {
  let (deferred, promise) = env.create_deferred()?;

  rayon::spawn(move || {
    let result = run_inline_requires_optimizer(input);
    match result {
      Ok(result) => {
        deferred.resolve(move |_env| Ok(result));
      }
      Err(err) => {
        deferred.reject(napi::Error::new(
          napi::Status::GenericFailure,
          format!("[napi] Failed to run inline require optimizer: {}", err),
        ));
      }
    }
  });

  Ok(promise)
}

/// The module ids that inline-requires must not inline, built once and shared by every
/// `runInlineRequiresOptimizerWithIgnoreSetAsync` call, instead of being passed and rebuilt on
/// every call.
#[napi]
pub struct InlineRequiresIgnoreSet {
  module_ids: Arc<HashSet<Atom>>,
}

#[napi]
impl InlineRequiresIgnoreSet {
  #[napi(constructor)]
  pub fn new(module_ids: Vec<String>) -> Self {
    Self {
      module_ids: Arc::new(module_ids.into_iter().map(Atom::new).collect()),
    }
  }
}

/// `runInlineRequiresOptimizerAsync` with a prebuilt ignore set. When `sourceMapProjectRoot` is
/// set, the source map is built on the rayon pool too, as `new SourceMap(sourceMapProjectRoot)`
/// plus `addVLQMap(JSON.parse(sourceMap))` would on the calling thread, and resolved as
/// `sourceMapInstance`. If the map JSON is not in a shape that path accepts unchanged, it is
/// returned as `sourceMap` instead.
#[napi]
pub fn run_inline_requires_optimizer_with_ignore_set_async(
  env: Env,
  code: String,
  source_maps: bool,
  ignore_set: &InlineRequiresIgnoreSet,
  source_map_project_root: Option<String>,
  source_map_name_index: bool,
) -> napi::Result<JsObject> {
  let (deferred, promise) = env.create_deferred()?;
  let module_ids = ignore_set.module_ids.clone();

  rayon::spawn(move || {
    let result = run_inline_requires(
      &code,
      source_maps,
      IgnorePattern::SharedModuleIdHashSet(module_ids),
    )
    .and_then(|result| {
      let instance = match (&result.source_map, &source_map_project_root) {
        (Some(json), Some(project_root)) => {
          source_map_from_vlq_json(project_root, json, source_map_name_index)?
        }
        _ => None,
      };
      let source_map = if instance.is_some() {
        None
      } else {
        result.source_map
      };
      Ok((result.code, source_map, instance))
    });

    match result {
      Ok((code, source_map, instance)) => {
        deferred.resolve(move |env| {
          let mut object = env.create_object()?;
          object.set("code", code)?;
          object.set("sourceMap", source_map)?;
          object.set("sourceMapInstance", instance)?;
          Ok(object)
        });
      }
      Err(err) => {
        deferred.reject(napi::Error::new(
          napi::Status::GenericFailure,
          format!("[napi] Failed to run inline require optimizer: {}", err),
        ));
      }
    }
  });

  Ok(promise)
}
