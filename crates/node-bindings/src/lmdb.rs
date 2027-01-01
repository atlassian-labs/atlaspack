use napi::JsUnknown;
use napi::bindgen_prelude::Buffer;
use napi::bindgen_prelude::Env;
use napi_derive::napi;

#[napi]
pub struct LMDB {
  inner: lmdb_js_lite::LMDBJsLite,
}

#[napi]
impl LMDB {
  #[napi(constructor)]
  pub fn new(options: lmdb_js_lite::LMDBOptions) -> napi::Result<Self> {
    Ok(Self {
      inner: lmdb_js_lite::LMDBJsLite::new(options)?,
    })
  }

  #[napi(ts_return_type = "Promise<Buffer | null | undefined>")]
  pub fn get(&self, env: Env, key: String) -> napi::Result<napi::JsObject> {
    self.inner.get(env, key)
  }

  #[napi(ts_return_type = "boolean")]
  pub fn has_sync(&self, key: String) -> napi::Result<bool> {
    self.inner.has_sync(key)
  }

  #[napi]
  pub fn keys_sync(&self, skip: i32, limit: i32) -> napi::Result<Vec<String>> {
    self.inner.keys_sync(skip, limit)
  }

  #[napi(ts_return_type = "Buffer | null")]
  pub fn get_sync(&self, env: Env, key: String) -> napi::Result<JsUnknown> {
    self.inner.get_sync(env, key)
  }

  /// The decompressed size of an entry, or null when the key is missing.
  #[napi(ts_return_type = "number | null")]
  pub fn get_size_sync(&self, key: String) -> napi::Result<Option<u32>> {
    self.inner.get_size_sync(key)
  }

  /// Decompresses an entry into the start of `target`, which must be at least
  /// the entry's size (see `getSizeSync`). Returns the size, or null when the
  /// key is missing. Unlike `getSync`, this allocates no buffer.
  #[napi(ts_return_type = "number | null")]
  pub fn get_into_sync(&self, key: String, target: Buffer) -> napi::Result<Option<u32>> {
    self.inner.get_into_sync(key, target)
  }

  #[napi]
  pub fn get_many_sync(&self, keys: Vec<String>) -> napi::Result<Vec<Option<Buffer>>> {
    self.inner.get_many_sync(keys)
  }

  #[napi(ts_return_type = "Promise<void>")]
  pub fn put_many(
    &self,
    env: Env,
    entries: Vec<lmdb_js_lite::Entry>,
  ) -> napi::Result<napi::JsObject> {
    self.inner.put_many(env, entries)
  }

  #[napi(ts_return_type = "Promise<void>")]
  pub fn put(&self, env: Env, key: String, data: Buffer) -> napi::Result<napi::JsObject> {
    self.inner.put(env, key, data)
  }

  #[napi(ts_return_type = "Promise<void>")]
  pub fn delete(&self, env: Env, key: String) -> napi::Result<napi::JsObject> {
    self.inner.delete(env, key)
  }

  #[napi]
  pub fn put_no_confirm(&self, key: String, data: Buffer) -> napi::Result<()> {
    self.inner.put_no_confirm(key, data)
  }

  #[napi]
  pub fn start_read_transaction(&mut self) -> napi::Result<()> {
    self.inner.start_read_transaction()
  }

  #[napi]
  pub fn commit_read_transaction(&mut self) -> napi::Result<()> {
    self.inner.commit_read_transaction()
  }

  #[napi(ts_return_type = "Promise<void>")]
  pub fn start_write_transaction(&self, env: Env) -> napi::Result<napi::JsObject> {
    self.inner.start_write_transaction(env)
  }

  #[napi(ts_return_type = "Promise<void>")]
  pub fn commit_write_transaction(&self, env: Env) -> napi::Result<napi::JsObject> {
    self.inner.commit_write_transaction(env)
  }

  #[napi]
  pub fn compact(&self, target_path: String) -> napi::Result<()> {
    self.inner.compact(target_path)
  }
}
