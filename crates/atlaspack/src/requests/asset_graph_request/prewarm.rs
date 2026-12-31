//! Asset graph prewarm (feature flag `assetGraphPrewarm`).
//!
//! Some builds contain a few files whose transform takes tens of seconds. When such a
//! file is discovered late, its transform runs alone at the end of the asset graph
//! build while every other worker is idle. Prewarm starts the `AssetRequest` of the
//! files listed in `ATLASPACK_ASSET_GRAPH_PREWARM_PATHS` as soon as the targets are
//! known, using the target environment. When the builder later discovers the same
//! `AssetRequest` (same request id), it takes the prewarmed result instead of queueing
//! the request again. A prewarmed result that is never discovered is dropped, so the
//! graph only ever contains assets that were discovered through dependencies.

use std::collections::HashMap;
use std::collections::HashSet;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::mpsc::{TryRecvError, channel};

use pathdiff::diff_paths;

use crate::request_tracker::{
  Request, RequestId, RequestResultReceiver, RequestResultSender, RunRequestContext,
};
use atlaspack_core::types::{AtlaspackOptions, Dependency, Environment, Target};

use super::super::RequestResult;
use super::super::asset_request::AssetRequest;
use super::super::path_request::{PathRequest, PathRequestOutput};

pub(crate) const PREWARM_FEATURE_FLAG: &str = "assetGraphPrewarm";
type ChannelRequestResult = anyhow::Result<(Arc<RequestResult>, RequestId, bool)>;

pub(crate) const PREWARM_PATHS_ENV: &str = "ATLASPACK_ASSET_GRAPH_PREWARM_PATHS";

/// Parse the prewarm path list: comma, semicolon or whitespace separated paths,
/// absolute or relative to the project root. Returned paths are relative to the project
/// root, in the same form as entries.
pub(crate) fn parse_prewarm_paths(value: &str, project_root: &Path) -> Vec<String> {
  let mut seen = HashSet::new();
  value
    .split(|c: char| c == ',' || c == ';' || c.is_whitespace())
    .map(str::trim)
    .filter(|p| !p.is_empty())
    .filter_map(|p| {
      let path = PathBuf::from(p);
      let relative = if path.is_absolute() {
        diff_paths(&path, project_root).unwrap_or(path)
      } else {
        path
      };
      let relative = relative.to_str()?.to_string();
      seen.insert(relative.clone()).then_some(relative)
    })
    .collect()
}

enum PrewarmAsset {
  /// Queued, result not yet received. `claimed` is true once the builder has discovered
  /// the same request and counted it in its work count.
  Pending {
    request: AssetRequest,
    receiver: RequestResultReceiver,
    claimed: bool,
  },
  /// Finished before the builder discovered it.
  Done {
    result: Arc<RequestResult>,
    cached: bool,
  },
}

/// What the builder gets when it discovers a prewarmed request.
pub(crate) enum PrewarmClaim {
  /// The result is ready and should be handled now.
  Ready {
    result: Arc<RequestResult>,
    cached: bool,
  },
  /// The request is still running. The builder counts it as outstanding work and gets
  /// its result from [`Prewarm::poll`].
  InFlight,
}

/// Events from [`Prewarm::poll`] for the builder to act on.
pub(crate) enum PrewarmEvent {
  /// A claimed request finished.
  ClaimedResult {
    request_id: u64,
    result: Arc<RequestResult>,
    cached: bool,
  },
  /// A claimed request failed. The builder queues it again through the normal path so
  /// the error is reported exactly as it would be without prewarm.
  ClaimedFailed { request: AssetRequest },
}

#[derive(Default, Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct PrewarmStats {
  pub queued: usize,
  pub ready_hits: usize,
  pub in_flight_hits: usize,
  pub failed: usize,
  pub unused: usize,
}

pub(crate) struct Prewarm {
  paths: Vec<String>,
  seen_envs: HashSet<u64>,
  path_sender: RequestResultSender,
  path_receiver: RequestResultReceiver,
  path_request_envs: HashMap<u64, Arc<Environment>>,
  outstanding_paths: usize,
  assets: HashMap<u64, PrewarmAsset>,
  stats: PrewarmStats,
}

impl Prewarm {
  /// Returns `None` unless the feature flag is on and at least one path is configured.
  pub(crate) fn from_options(options: &AtlaspackOptions, project_root: &Path) -> Option<Self> {
    if !options.feature_flags.bool_enabled(PREWARM_FEATURE_FLAG) {
      return None;
    }
    let paths = parse_prewarm_paths(options.env.get(PREWARM_PATHS_ENV)?, project_root);
    if paths.is_empty() {
      return None;
    }
    let (path_sender, path_receiver) = channel();
    Some(Prewarm {
      paths,
      seen_envs: HashSet::new(),
      path_sender,
      path_receiver,
      path_request_envs: HashMap::new(),
      outstanding_paths: 0,
      assets: HashMap::new(),
      stats: PrewarmStats::default(),
    })
  }

  /// True while a prewarm resolution or transform has not reported back.
  pub(crate) fn has_outstanding(&self) -> bool {
    self.outstanding_paths > 0
      || self
        .assets
        .values()
        .any(|a| matches!(a, PrewarmAsset::Pending { .. }))
  }

  /// Resolve every prewarm path once per distinct target environment.
  pub(crate) fn start_for_target(
    &mut self,
    target: &Target,
    request_context: &mut RunRequestContext,
  ) {
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    target.env.hash(&mut hasher);
    if !self.seen_envs.insert(hasher.finish()) {
      return;
    }

    for path in self.paths.iter() {
      let request = PathRequest {
        dependency: Arc::new(Dependency::entry(path.clone(), target.clone())),
      };
      self
        .path_request_envs
        .insert(request.id(), target.env.clone());
      self.outstanding_paths += 1;
      let _ = request_context.queue_request(request, self.path_sender.clone());
    }
  }

  /// Take a prewarmed request that the builder has just discovered.
  pub(crate) fn claim(&mut self, request_id: u64) -> Option<PrewarmClaim> {
    match self.assets.remove(&request_id)? {
      PrewarmAsset::Done { result, cached } => {
        self.stats.ready_hits += 1;
        Some(PrewarmClaim::Ready { result, cached })
      }
      PrewarmAsset::Pending {
        request,
        receiver,
        claimed,
      } => {
        if !claimed {
          self.stats.in_flight_hits += 1;
        }
        self.assets.insert(
          request_id,
          PrewarmAsset::Pending {
            request,
            receiver,
            claimed: true,
          },
        );
        Some(PrewarmClaim::InFlight)
      }
    }
  }

  /// Collect finished prewarm work without blocking. `is_visited` tells whether the
  /// builder has already queued an `AssetRequest` id itself, in which case prewarming it
  /// would only duplicate the work.
  pub(crate) fn poll(
    &mut self,
    request_context: &mut RunRequestContext,
    is_visited: impl Fn(u64) -> bool,
  ) -> Vec<PrewarmEvent> {
    while let Ok(message) = self.path_receiver.try_recv() {
      self.outstanding_paths = self.outstanding_paths.saturating_sub(1);
      self.on_path_result(message, request_context, &is_visited);
    }

    let mut events = Vec::new();
    let ids: Vec<u64> = self
      .assets
      .iter()
      .filter(|(_, a)| matches!(a, PrewarmAsset::Pending { .. }))
      .map(|(id, _)| *id)
      .collect();

    for id in ids {
      let Some(PrewarmAsset::Pending {
        request,
        receiver,
        claimed,
      }) = self.assets.remove(&id)
      else {
        continue;
      };

      let received = match receiver.try_recv() {
        Ok(message) => Some(message),
        Err(TryRecvError::Empty) => None,
        Err(TryRecvError::Disconnected) => Some(Err(anyhow::anyhow!(
          "Prewarm request {id} finished without a result"
        ))),
      };

      match received {
        None => {
          self.assets.insert(
            id,
            PrewarmAsset::Pending {
              request,
              receiver,
              claimed,
            },
          );
        }
        Some(Ok((result, request_id, cached))) => {
          if claimed {
            events.push(PrewarmEvent::ClaimedResult {
              request_id,
              result,
              cached,
            });
          } else {
            self
              .assets
              .insert(id, PrewarmAsset::Done { result, cached });
          }
        }
        Some(Err(error)) => {
          self.stats.failed += 1;
          tracing::debug!(
            "Asset graph prewarm of {} failed: {}",
            request.file_path.display(),
            error
          );
          if claimed {
            events.push(PrewarmEvent::ClaimedFailed { request });
          }
        }
      }
    }

    events
  }

  fn on_path_result(
    &mut self,
    message: ChannelRequestResult,
    request_context: &mut RunRequestContext,
    is_visited: &impl Fn(u64) -> bool,
  ) {
    let (result, path_request_id) = match message {
      Ok((result, path_request_id, _cached)) => (result, path_request_id),
      Err(error) => {
        tracing::debug!("Asset graph prewarm resolution failed: {}", error);
        return;
      }
    };
    let Some(env) = self.path_request_envs.remove(&path_request_id) else {
      return;
    };
    let RequestResult::Path(PathRequestOutput::Resolved {
      path,
      code,
      pipeline,
      side_effects,
      query,
      ..
    }) = result.as_ref()
    else {
      return;
    };

    // Built exactly as `AssetGraphBuilder::handle_path_result` builds it, so the
    // request id matches when the file is discovered with the same environment.
    let request = AssetRequest {
      code: code.clone(),
      env,
      file_path: path.clone(),
      project_root: request_context.project_root.clone(),
      pipeline: pipeline.clone(),
      query: query.clone(),
      side_effects: *side_effects,
    };
    let id = request.id();
    if is_visited(id) || self.assets.contains_key(&id) {
      return;
    }

    let (sender, receiver) = channel();
    let _ = request_context.queue_request(request.clone(), sender);
    self.stats.queued += 1;
    self.assets.insert(
      id,
      PrewarmAsset::Pending {
        request,
        receiver,
        claimed: false,
      },
    );
  }

  /// Final counters. Requests that were prewarmed and never discovered count as unused.
  pub(crate) fn finish(self) -> PrewarmStats {
    let mut stats = self.stats;
    stats.unused = self.assets.len();
    stats
  }
}

#[cfg(test)]
pub(crate) mod test_stats {
  use std::collections::HashMap;
  use std::path::{Path, PathBuf};
  use std::sync::{LazyLock, Mutex};

  use super::PrewarmStats;

  static STATS: LazyLock<Mutex<HashMap<PathBuf, PrewarmStats>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

  pub(crate) fn record(project_root: &Path, stats: PrewarmStats) {
    STATS
      .lock()
      .unwrap()
      .insert(project_root.to_path_buf(), stats);
  }

  pub(crate) fn take(project_root: &Path) -> Option<PrewarmStats> {
    STATS.lock().unwrap().remove(project_root)
  }
}
