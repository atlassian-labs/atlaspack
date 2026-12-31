use std::hash::Hash;
use std::io;
use std::path::Path;

use crate::mapping::{Mapping, OriginalLocation};
use crate::mapping_line::MappingLine;
use crate::sourcemap_error::{SourceMapError, SourceMapErrorType};
use crate::utils::make_relative_path;
use crate::vlq_utils::{is_mapping_separator, read_relative_vlq};
use data_url::DataUrl;
use rkyv::AlignedVec;
use rkyv::{
  Archive, Deserialize, Infallible, Serialize, archived_root,
  ser::{
    Serializer,
    serializers::{AlignedSerializer, AllocScratch, CompositeSerializer},
  },
};
use serde::ser::Serializer as SerdeSerializer;
use serde::{Deserialize as SerdeDeserialize, Serialize as SerdeSerialize};
use std::borrow::Cow;

#[derive(Archive, Serialize, Deserialize, Debug, Default, Clone)]
pub struct SourceMapInner {
  pub sources: Vec<String>,
  pub sources_content: Vec<String>,
  pub names: Vec<String>,
  pub mapping_lines: Vec<MappingLine>,
}

/// Lookup index over a `Vec<String>` that holds no duplicates (all inserts go through
/// `add_name`/`add_source`). It stores only u32 positions keyed by a string hash, so the
/// strings are not stored twice. `indexed` is how many vector entries are in the index;
/// `sync` catches up lazily and resets when the vector shrank (e.g. after `mem::take`).
/// Lookups return the first position of an equal string, exactly like `iter().position()`.
#[derive(Clone, Debug, Default)]
struct StrIndex {
  first: rustc_hash::FxHashMap<u64, u32>,
  collisions: rustc_hash::FxHashMap<u64, Vec<u32>>,
  indexed: usize,
}

impl StrIndex {
  #[inline]
  fn hash(s: &str) -> u64 {
    use std::hash::Hasher;
    let mut h = rustc_hash::FxHasher::default();
    h.write(s.as_bytes());
    h.write_u8(0xff);
    h.finish()
  }

  fn clear(&mut self) {
    self.first.clear();
    self.collisions.clear();
    self.indexed = 0;
  }

  fn is_complete(&self, v: &[String]) -> bool {
    self.indexed == v.len()
  }

  fn find(&self, v: &[String], s: &str) -> Option<u32> {
    let h = Self::hash(s);
    let i = *self.first.get(&h)?;
    if v[i as usize] == s {
      return Some(i);
    }
    self
      .collisions
      .get(&h)?
      .iter()
      .copied()
      .find(|&j| v[j as usize] == s)
  }

  fn insert_new(&mut self, s: &str, i: u32) {
    let h = Self::hash(s);
    match self.first.entry(h) {
      std::collections::hash_map::Entry::Vacant(e) => {
        e.insert(i);
      }
      std::collections::hash_map::Entry::Occupied(_) => {
        self.collisions.entry(h).or_default().push(i);
      }
    }
  }

  fn sync(&mut self, v: &[String]) {
    if v.len() < self.indexed {
      self.clear();
    }
    while self.indexed < v.len() {
      let i = self.indexed;
      // Keep first-wins semantics even if the vector somehow holds duplicates.
      if self.find(v, &v[i]).is_none() {
        self.insert_new(&v[i], i as u32);
      }
      self.indexed += 1;
    }
  }
}

#[derive(Clone, Debug, Default)]
struct StrIndexes {
  names: StrIndex,
  sources: StrIndex,
}

#[derive(Clone, Debug)]
pub struct SourceMap {
  pub project_root: String,
  inner: SourceMapInner,
  /// When set, names and sources are interned through these indexes instead of a linear
  /// scan. Boxed so a map without them carries one pointer. Off by default; JS turns it on
  /// with the `sourceMapNameIndex` feature flag.
  indexes: Option<Box<StrIndexes>>,
}

impl SourceMap {
  pub fn new(project_root: &Path) -> Self {
    Self {
      project_root: project_root.to_string_lossy().to_string(),
      inner: SourceMapInner::default(),
      indexes: None,
    }
  }

  /// Turns the hash index for names and sources on or off. Both settings intern to the same
  /// positions; the index only avoids the linear scan.
  pub fn set_name_index(&mut self, enabled: bool) {
    if !enabled {
      self.indexes = None;
    } else if self.indexes.is_none() {
      self.indexes = Some(Box::default());
    }
  }

  fn ensure_lines(&mut self, generated_line: usize) {
    let mut line = self.inner.mapping_lines.len();
    if line <= generated_line {
      self
        .inner
        .mapping_lines
        .reserve(generated_line - self.inner.mapping_lines.len() + 1);
      while line <= generated_line {
        self.inner.mapping_lines.push(MappingLine::new());
        line += 1;
      }
    }
  }

  pub fn add_mapping(
    &mut self,
    generated_line: u32,
    generated_column: u32,
    original: Option<OriginalLocation>,
  ) {
    // TODO: Create new public function that validates if source and name exist?
    self.ensure_lines(generated_line as usize);
    self.inner.mapping_lines[generated_line as usize].add_mapping(generated_column, original);
  }

  pub fn add_mapping_with_offset(
    &mut self,
    mapping: Mapping,
    line_offset: i64,
    column_offset: i64,
  ) -> Result<(), SourceMapError> {
    let (generated_line, generated_line_overflowed) =
      (mapping.generated_line as i64).overflowing_add(line_offset);
    if generated_line_overflowed || generated_line > (u32::MAX as i64) {
      return Err(SourceMapError::new_with_reason(
        SourceMapErrorType::UnexpectedlyBigNumber,
        "mapping.generated_line + line_offset",
      ));
    }

    if generated_line < 0 {
      return Err(SourceMapError::new_with_reason(
        SourceMapErrorType::UnexpectedNegativeNumber,
        "mapping.generated_line + line_offset",
      ));
    }

    let (generated_column, generated_column_overflowed) =
      (mapping.generated_column as i64).overflowing_add(column_offset);
    if generated_column_overflowed || generated_column > (u32::MAX as i64) {
      return Err(SourceMapError::new_with_reason(
        SourceMapErrorType::UnexpectedlyBigNumber,
        "mapping.generated_column + column_offset",
      ));
    }

    if generated_column < 0 {
      return Err(SourceMapError::new_with_reason(
        SourceMapErrorType::UnexpectedNegativeNumber,
        "mapping.generated_column + column_offset",
      ));
    }

    self.add_mapping(
      generated_line as u32,
      generated_column as u32,
      mapping.original,
    );
    Ok(())
  }

  pub fn find_closest_mapping(
    &mut self,
    generated_line: u32,
    generated_column: u32,
  ) -> Option<Mapping> {
    if let Some(line) = self.inner.mapping_lines.get_mut(generated_line as usize)
      && let Some(line_mapping) = line.find_closest_mapping(generated_column)
    {
      return Some(Mapping {
        generated_line,
        generated_column: line_mapping.generated_column,
        original: line_mapping.original,
      });
    }

    None
  }

  pub fn get_mappings(&self) -> Vec<Mapping> {
    let mut mappings = Vec::new();
    for (generated_line, mapping_line) in self.inner.mapping_lines.iter().enumerate() {
      for mapping in mapping_line.mappings.iter() {
        mappings.push(Mapping {
          generated_line: generated_line as u32,
          generated_column: mapping.generated_column,
          original: mapping.original,
        });
      }
    }
    mappings
  }

  pub fn write_vlq<W>(&mut self, output: &mut W) -> Result<(), SourceMapError>
  where
    W: io::Write,
  {
    let mut last_generated_line: u32 = 0;
    let mut previous_source: i64 = 0;
    let mut previous_original_line: i64 = 0;
    let mut previous_original_column: i64 = 0;
    let mut previous_name: i64 = 0;

    for (generated_line, line_content) in self.inner.mapping_lines.iter_mut().enumerate() {
      let mut previous_generated_column: u32 = 0;
      let cloned_generated_line = generated_line as u32;
      if cloned_generated_line > 0 {
        // Write a ';' for each line between this and last line, way more efficient than storing empty lines or looping...
        output.write_all(&b";".repeat((cloned_generated_line - last_generated_line) as usize))?;
      }

      line_content.ensure_sorted();

      let mut is_first_mapping: bool = true;
      for mapping in &line_content.mappings {
        let generated_column = mapping.generated_column;
        let original_location_option = &mapping.original;
        if !is_first_mapping {
          output.write_all(b",")?;
        }

        vlq::encode(
          (generated_column - previous_generated_column) as i64,
          output,
        )?;
        previous_generated_column = generated_column;

        // Source should only be written if there is any
        if let Some(original) = &original_location_option {
          let original_source = original.source as i64;
          vlq::encode(original_source - previous_source, output)?;
          previous_source = original_source;

          let original_line = original.original_line as i64;
          vlq::encode(original_line - previous_original_line, output)?;
          previous_original_line = original_line;

          let original_column = original.original_column as i64;
          vlq::encode(original_column - previous_original_column, output)?;
          previous_original_column = original_column;

          if let Some(name) = original.name {
            let original_name = name as i64;
            vlq::encode(original_name - previous_name, output)?;
            previous_name = original_name;
          }
        }

        is_first_mapping = false;
      }

      last_generated_line = cloned_generated_line;
    }

    Ok(())
  }

  pub fn add_source(&mut self, source: &str) -> u32 {
    let relative_source = make_relative_path(self.project_root.as_str(), source);
    let Some(indexes) = self.indexes.as_deref_mut() else {
      return match self
        .inner
        .sources
        .iter()
        .position(|s| relative_source.eq(s))
      {
        Some(i) => i as u32,
        None => {
          self.inner.sources.push(relative_source);
          (self.inner.sources.len() - 1) as u32
        }
      };
    };
    let index = &mut indexes.sources;
    index.sync(&self.inner.sources);
    match index.find(&self.inner.sources, &relative_source) {
      Some(i) => i,
      None => {
        let i = self.inner.sources.len() as u32;
        index.insert_new(&relative_source, i);
        index.indexed += 1;
        self.inner.sources.push(relative_source);
        i
      }
    }
  }

  pub fn add_sources<I: AsRef<str>>(&mut self, sources: Vec<I>) -> Vec<u32> {
    self.inner.sources.reserve(sources.len());
    let mut result_vec = Vec::with_capacity(sources.len());
    for s in sources.iter() {
      result_vec.push(self.add_source(s.as_ref()));
    }
    result_vec
  }

  pub fn get_source_index(&self, source: &str) -> Result<Option<u32>, SourceMapError> {
    let normalized_source = make_relative_path(self.project_root.as_str(), source);
    if let Some(indexes) = &self.indexes
      && indexes.sources.is_complete(&self.inner.sources)
    {
      return Ok(
        indexes
          .sources
          .find(&self.inner.sources, &normalized_source),
      );
    }
    Ok(
      self
        .inner
        .sources
        .iter()
        .position(|s| normalized_source.eq(s))
        .map(|v| v as u32),
    )
  }

  pub fn get_source(&self, index: u32) -> Result<&str, SourceMapError> {
    self
      .inner
      .sources
      .get(index as usize)
      .map(|v| v.as_str())
      .ok_or_else(|| SourceMapError::new(SourceMapErrorType::SourceOutOfRange))
  }

  pub fn get_sources(&self) -> &Vec<String> {
    &self.inner.sources
  }

  pub fn add_name(&mut self, name: &str) -> u32 {
    let Some(indexes) = self.indexes.as_deref_mut() else {
      return match self.inner.names.iter().position(|s| name.eq(s)) {
        Some(i) => i as u32,
        None => {
          self.inner.names.push(String::from(name));
          (self.inner.names.len() - 1) as u32
        }
      };
    };
    let index = &mut indexes.names;
    index.sync(&self.inner.names);
    match index.find(&self.inner.names, name) {
      Some(i) => i,
      None => {
        let i = self.inner.names.len() as u32;
        index.insert_new(name, i);
        index.indexed += 1;
        self.inner.names.push(String::from(name));
        i
      }
    }
  }

  pub fn add_names<I: AsRef<str>>(&mut self, names: Vec<I>) -> Vec<u32> {
    self.inner.names.reserve(names.len());
    names.iter().map(|n| self.add_name(n.as_ref())).collect()
  }

  pub fn get_name_index(&self, name: &str) -> Option<u32> {
    if let Some(indexes) = &self.indexes
      && indexes.names.is_complete(&self.inner.names)
    {
      return indexes.names.find(&self.inner.names, name);
    }
    self
      .inner
      .names
      .iter()
      .position(|n| name.eq(n))
      .map(|v| v as u32)
  }

  pub fn get_name(&self, index: u32) -> Result<&str, SourceMapError> {
    self
      .inner
      .names
      .get(index as usize)
      .map(|v| v.as_str())
      .ok_or_else(|| SourceMapError::new(SourceMapErrorType::NameOutOfRange))
  }

  pub fn get_names(&self) -> &Vec<String> {
    &self.inner.names
  }

  pub fn set_source_content(
    &mut self,
    source_index: usize,
    source_content: &str,
  ) -> Result<(), SourceMapError> {
    if self.inner.sources.is_empty() || source_index > self.inner.sources.len() - 1 {
      return Err(SourceMapError::new(SourceMapErrorType::SourceOutOfRange));
    }

    let sources_content_len = self.inner.sources_content.len();
    if sources_content_len > source_index {
      self.inner.sources_content[source_index] = String::from(source_content);
    } else {
      self
        .inner
        .sources_content
        .reserve((source_index + 1) - sources_content_len);
      let items_to_add = source_index - sources_content_len;
      for _n in 0..items_to_add {
        self.inner.sources_content.push(String::from(""));
      }
      self
        .inner
        .sources_content
        .push(String::from(source_content));
    }

    Ok(())
  }

  pub fn get_source_content(&self, index: u32) -> Result<&str, SourceMapError> {
    self
      .inner
      .sources_content
      .get(index as usize)
      .map(|v| v.as_str())
      .ok_or_else(|| SourceMapError::new(SourceMapErrorType::SourceOutOfRange))
  }

  pub fn get_sources_content(&self) -> &Vec<String> {
    &self.inner.sources_content
  }

  // Write the sourcemap instance to a buffer (for node-bindings compatibility)
  pub fn to_buffer(&self, output: &mut AlignedVec) -> Result<(), SourceMapError> {
    output.clear();
    let mut serializer = CompositeSerializer::new(
      AlignedSerializer::new(output),
      AllocScratch::default(),
      Infallible,
    );
    serializer.serialize_value(&self.inner)?;
    Ok(())
  }

  // Convenience method that matches the existing wrapper API
  pub fn to_buffer_vec(&self) -> Result<Vec<u8>, SourceMapError> {
    let mut output = AlignedVec::new();
    self.to_buffer(&mut output)?;
    Ok(output.into_vec())
  }

  // Create a sourcemap instance from a buffer
  pub fn from_buffer(project_root: &Path, buf: &[u8]) -> Result<SourceMap, SourceMapError> {
    let archived = unsafe { archived_root::<SourceMapInner>(buf) };
    // TODO: see if we can use the archived data directly rather than deserializing at all...
    let inner = archived.deserialize(&mut Infallible)?;
    Ok(SourceMap {
      project_root: project_root.to_string_lossy().to_string(),
      inner,
      indexes: None,
    })
  }

  pub fn add_sourcemap(
    &mut self,
    sourcemap: &mut SourceMap,
    line_offset: i64,
  ) -> Result<(), SourceMapError> {
    self.inner.sources.reserve(sourcemap.inner.sources.len());
    let mut source_indexes = Vec::with_capacity(sourcemap.inner.sources.len());
    let sources = std::mem::take(&mut sourcemap.inner.sources);
    if let Some(indexes) = sourcemap.indexes.as_deref_mut() {
      indexes.sources.clear();
    }
    for s in sources.iter() {
      source_indexes.push(self.add_source(s));
    }

    self.inner.names.reserve(sourcemap.inner.names.len());
    let mut names_indexes = Vec::with_capacity(sourcemap.inner.names.len());
    let names = std::mem::take(&mut sourcemap.inner.names);
    if let Some(indexes) = sourcemap.indexes.as_deref_mut() {
      indexes.names.clear();
    }
    for n in names.iter() {
      names_indexes.push(self.add_name(n));
    }

    self
      .inner
      .sources_content
      .reserve(sourcemap.inner.sources_content.len());
    let sources_content = std::mem::take(&mut sourcemap.inner.sources_content);
    for (i, source_content_str) in sources_content.iter().enumerate() {
      if let Some(source_index) = source_indexes.get(i) {
        self.set_source_content(*source_index as usize, source_content_str)?;
      }
    }

    let mapping_lines = std::mem::take(&mut sourcemap.inner.mapping_lines);
    for (line, mapping_line) in mapping_lines.into_iter().enumerate() {
      let generated_line = (line as i64) + line_offset;
      if generated_line >= 0 {
        let mut line = mapping_line;
        for mapping in line.mappings.iter_mut() {
          if let Some(original_mapping_location) = &mut mapping.original {
            original_mapping_location.source =
              match source_indexes.get(original_mapping_location.source as usize) {
                Some(new_source_index) => *new_source_index,
                None => {
                  return Err(SourceMapError::new(SourceMapErrorType::SourceOutOfRange));
                }
              };

            original_mapping_location.name = match original_mapping_location.name {
              Some(name_index) => match names_indexes.get(name_index as usize) {
                Some(new_name_index) => Some(*new_name_index),
                None => {
                  return Err(SourceMapError::new(SourceMapErrorType::NameOutOfRange));
                }
              },
              None => None,
            };
          }
        }

        self.ensure_lines(generated_line as usize);
        self.inner.mapping_lines[generated_line as usize] = line;
      }
    }

    Ok(())
  }

  pub fn extends(&mut self, original_sourcemap: &mut SourceMap) -> Result<(), SourceMapError> {
    self
      .inner
      .sources
      .reserve(original_sourcemap.inner.sources.len());
    let mut source_indexes = Vec::with_capacity(original_sourcemap.inner.sources.len());
    for s in original_sourcemap.inner.sources.iter() {
      source_indexes.push(self.add_source(s));
    }

    self
      .inner
      .names
      .reserve(original_sourcemap.inner.names.len());
    let mut names_indexes = Vec::with_capacity(original_sourcemap.inner.names.len());
    for n in original_sourcemap.inner.names.iter() {
      names_indexes.push(self.add_name(n));
    }

    self
      .inner
      .sources_content
      .reserve(original_sourcemap.inner.sources_content.len());
    for (i, source_content_str) in original_sourcemap.inner.sources_content.iter().enumerate() {
      if let Some(source_index) = source_indexes.get(i) {
        self.set_source_content(*source_index as usize, source_content_str)?;
      }
    }

    for line_content in self.inner.mapping_lines.iter_mut() {
      for mapping in line_content.mappings.iter_mut() {
        let original_location_option = &mut mapping.original;
        if let Some(original_location) = original_location_option {
          let found_mapping = original_sourcemap.find_closest_mapping(
            original_location.original_line,
            original_location.original_column,
          );
          match found_mapping {
            Some(original_mapping) => match original_mapping.original {
              Some(original_mapping_location) => {
                *original_location_option = Some(OriginalLocation::new(
                  original_mapping_location.original_line,
                  original_mapping_location.original_column,
                  match source_indexes.get(original_mapping_location.source as usize) {
                    Some(new_source_index) => *new_source_index,
                    None => {
                      return Err(SourceMapError::new(SourceMapErrorType::SourceOutOfRange));
                    }
                  },
                  match original_mapping_location.name {
                    Some(name_index) => match names_indexes.get(name_index as usize) {
                      Some(new_name_index) => Some(*new_name_index),
                      None => {
                        return Err(SourceMapError::new(SourceMapErrorType::NameOutOfRange));
                      }
                    },
                    None => None,
                  },
                ));
              }
              None => {
                *original_location_option = None;
              }
            },
            None => {
              *original_location_option = None;
            }
          }
        }
      }
    }

    Ok(())
  }

  pub fn add_vlq_map<I: AsRef<str>>(
    &mut self,
    input: &[u8],
    sources: Vec<I>,
    sources_content: Vec<I>,
    names: Vec<I>,
    line_offset: i64,
    column_offset: i64,
  ) -> Result<(), SourceMapError> {
    let mut generated_line: i64 = line_offset;
    let mut generated_column: i64 = column_offset;
    let mut original_line = 0;
    let mut original_column = 0;
    let mut source = 0;
    let mut name = 0;

    let source_indexes: Vec<u32> = self.add_sources(sources);
    let name_indexes: Vec<u32> = self.add_names(names);

    self.inner.sources_content.reserve(sources_content.len());
    for (i, source_content) in sources_content.iter().enumerate() {
      if let Some(source_index) = source_indexes.get(i) {
        self.set_source_content(*source_index as usize, source_content.as_ref())?;
      }
    }

    let mut input = input.iter().cloned().peekable();
    while let Some(byte) = input.peek().cloned() {
      match byte {
        b';' => {
          generated_line += 1;
          generated_column = column_offset;
          input.next().unwrap();
        }
        b',' => {
          input.next().unwrap();
        }
        _ => {
          // First is a generated column that is always present.
          read_relative_vlq(&mut generated_column, &mut input)?;

          // Read source, original line, and original column if the
          // mapping has them.
          let original = if input.peek().cloned().is_none_or(is_mapping_separator) {
            None
          } else {
            read_relative_vlq(&mut source, &mut input)?;
            read_relative_vlq(&mut original_line, &mut input)?;
            read_relative_vlq(&mut original_column, &mut input)?;
            Some(OriginalLocation::new(
              original_line as u32,
              original_column as u32,
              match source_indexes.get(source as usize) {
                Some(v) => *v,
                None => {
                  return Err(SourceMapError::new(SourceMapErrorType::SourceOutOfRange));
                }
              },
              if input.peek().cloned().is_none_or(is_mapping_separator) {
                None
              } else {
                read_relative_vlq(&mut name, &mut input)?;
                Some(match name_indexes.get(name as usize) {
                  Some(v) => *v,
                  None => {
                    return Err(SourceMapError::new(SourceMapErrorType::NameOutOfRange));
                  }
                })
              },
            ))
          };

          if generated_line >= 0 {
            self.add_mapping(generated_line as u32, generated_column as u32, original);
          }
        }
      }
    }

    Ok(())
  }

  pub fn offset_columns(
    &mut self,
    generated_line: u32,
    generated_column: u32,
    generated_column_offset: i64,
  ) -> Result<(), SourceMapError> {
    match self.inner.mapping_lines.get_mut(generated_line as usize) {
      Some(line) => line.offset_columns(generated_column, generated_column_offset),
      None => Ok(()),
    }
  }

  pub fn offset_lines(
    &mut self,
    generated_line: u32,
    generated_line_offset: i64,
  ) -> Result<(), SourceMapError> {
    if generated_line_offset == 0 || self.inner.mapping_lines.is_empty() {
      return Ok(());
    }

    let (start_line, overflowed) = (generated_line as i64).overflowing_add(generated_line_offset);
    if overflowed || start_line > (u32::MAX as i64) {
      return Err(SourceMapError::new_with_reason(
        SourceMapErrorType::UnexpectedNegativeNumber,
        "column + column_offset cannot be negative",
      ));
    }

    let line = generated_line as usize;
    let abs_offset = generated_line_offset.unsigned_abs() as usize;
    if generated_line_offset > 0 {
      if line > self.inner.mapping_lines.len() {
        self.ensure_lines(line + abs_offset);
      } else {
        self
          .inner
          .mapping_lines
          .splice(line..line, (0..abs_offset).map(|_| MappingLine::new()));
      }
    } else {
      self.inner.mapping_lines.drain(line - abs_offset..line);
    }

    Ok(())
  }

  pub fn add_empty_map(
    &mut self,
    source: &str,
    source_content: &str,
    line_offset: i64,
  ) -> Result<(), SourceMapError> {
    let source_index = self.add_source(source);
    self.set_source_content(source_index as usize, source_content)?;

    for (line_count, _line) in source_content.lines().enumerate() {
      let generated_line = (line_count as i64) + line_offset;
      if generated_line >= 0 {
        self.add_mapping(
          generated_line as u32,
          0,
          Some(OriginalLocation::new(
            line_count as u32,
            0,
            source_index,
            None,
          )),
        )
      }
    }

    Ok(())
  }

  pub fn from_json(project_root: &Path, input: &str) -> Result<Self, SourceMapError> {
    Self::from_json_with_name_index(project_root, input, false)
  }

  /// `from_json`, with the name/source index set as by `set_name_index` before the
  /// mappings are added.
  pub fn from_json_with_name_index(
    project_root: &Path,
    input: &str,
    name_index: bool,
  ) -> Result<Self, SourceMapError> {
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct JSONSourceMap<'a> {
      mappings: &'a str,
      #[serde(borrow)]
      sources: Vec<Cow<'a, str>>,
      #[serde(borrow, default)]
      sources_content: Vec<Option<Cow<'a, str>>>,
      names: Vec<Cow<'a, str>>,
    }

    let json: JSONSourceMap = serde_json::from_str(input)?;
    let mut sources_content = Vec::with_capacity(json.sources.len());
    for i in 0..json.sources.len() {
      sources_content.push(if let Some(Some(content)) = json.sources_content.get(i) {
        content.clone()
      } else {
        "".into()
      });
    }

    let mut sm = Self::new(project_root);
    sm.set_name_index(name_index);
    sm.add_vlq_map(
      json.mappings.as_bytes(),
      json.sources,
      sources_content,
      json.names,
      0,
      0,
    )?;
    Ok(sm)
  }

  /// Builds a map from VLQ source map JSON the way the JS `addVLQMap(JSON.parse(json))` path
  /// does on a new map, without the JSON round trip through JS.
  ///
  /// Returns `Ok(None)` when the JSON is not in the shape that path accepts unchanged (invalid
  /// JSON, a missing or non-string `mappings`, `null` or non-string entries in `sources` or
  /// `names`, a `sourcesContent` that is not an array of strings and nulls, duplicate keys). The
  /// caller then takes the JS path, so those inputs keep its behaviour and errors. Errors from
  /// adding the mappings are returned as they are, as `addVLQMap` would throw them.
  ///
  /// JS defaults that this mirrors: a missing `sources` or `names` is empty; a missing or `null`
  /// `sourcesContent` is an empty string per source; a `null` or empty content is an empty
  /// string; a shorter `sourcesContent` is not padded.
  pub fn from_vlq_json_like_js(
    project_root: &Path,
    input: &str,
    name_index: bool,
  ) -> Result<Option<Self>, SourceMapError> {
    fn present<'de, D, T>(deserializer: D) -> Result<Option<T>, D::Error>
    where
      D: serde::Deserializer<'de>,
      T: SerdeDeserialize<'de>,
    {
      T::deserialize(deserializer).map(Some)
    }

    // Borrows from the input where the string has no escapes. A `Cow<str>` nested in an
    // `Option` or `Vec` is always copied by serde, this newtype is not.
    #[derive(serde::Deserialize)]
    #[serde(transparent)]
    struct Str<'a>(#[serde(borrow)] Cow<'a, str>);

    impl AsRef<str> for Str<'_> {
      fn as_ref(&self) -> &str {
        &self.0
      }
    }

    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct JSONVLQMap<'a> {
      #[serde(borrow, default, deserialize_with = "present")]
      mappings: Option<Option<Str<'a>>>,
      #[serde(borrow, default, deserialize_with = "present")]
      sources: Option<Option<Vec<Str<'a>>>>,
      #[serde(borrow, default)]
      sources_content: Option<Vec<Option<Str<'a>>>>,
      #[serde(borrow, default, deserialize_with = "present")]
      names: Option<Option<Vec<Str<'a>>>>,
    }

    let Ok(json) = serde_json::from_str::<JSONVLQMap>(input) else {
      return Ok(None);
    };
    let Some(Some(mappings)) = json.mappings else {
      return Ok(None);
    };
    let sources = match json.sources {
      None => Vec::new(),
      Some(Some(sources)) => sources,
      Some(None) => return Ok(None),
    };
    let names = match json.names {
      None => Vec::new(),
      Some(Some(names)) => names,
      Some(None) => return Ok(None),
    };
    let sources_content: Vec<Str> = match json.sources_content {
      None => sources.iter().map(|_| Str(Cow::Borrowed(""))).collect(),
      Some(contents) => contents
        .into_iter()
        .map(|content| content.unwrap_or(Str(Cow::Borrowed(""))))
        .collect(),
    };

    let mut sm = Self::new(project_root);
    sm.set_name_index(name_index);
    sm.add_vlq_map(mappings.0.as_bytes(), sources, sources_content, names, 0, 0)?;
    Ok(Some(sm))
  }

  pub fn to_json(&mut self, source_root: Option<&str>) -> Result<String, SourceMapError> {
    let mut vlq_output: Vec<u8> = Vec::new();
    self.write_vlq(&mut vlq_output)?;

    #[derive(serde::Serialize)]
    #[serde(rename_all = "camelCase")]
    struct JSONSourceMap<'a> {
      version: u8,
      source_root: Option<&'a str>,
      mappings: &'a str,
      sources: &'a Vec<String>,
      sources_content: &'a Vec<String>,
      names: &'a Vec<String>,
    }

    let sm = JSONSourceMap {
      version: 3,
      source_root,
      mappings: unsafe { std::str::from_utf8_unchecked(&vlq_output) },
      sources: self.get_sources(),
      sources_content: self.get_sources_content(),
      names: self.get_names(),
    };

    Ok(serde_json::to_string(&sm)?)
  }

  pub fn from_data_url(project_root: &Path, data_url: &str) -> Result<Self, SourceMapError> {
    let url = DataUrl::process(data_url)?;
    let mime = url.mime_type();
    if mime.type_ != "application" || mime.subtype != "json" {
      return Err(SourceMapError::new(SourceMapErrorType::DataUrlError));
    }

    let (data, _) = url
      .decode_to_vec()
      .map_err(|_| SourceMapError::new(SourceMapErrorType::DataUrlError))?;
    let input = unsafe { std::str::from_utf8_unchecked(data.as_slice()) };

    Self::from_json(project_root, input)
  }

  pub fn to_data_url(&mut self, source_root: Option<&str>) -> Result<String, SourceMapError> {
    let buf = self.to_json(source_root)?;
    let b64 = base64_simd::Base64::STANDARD.encode_to_boxed_str(buf.as_bytes());
    Ok(format!(
      "data:application/json;charset=utf-8;base64,{}",
      b64
    ))
  }
}

// Trait for wrapper convenience methods to avoid method name conflicts
// pub trait SourceMapJsonExt {
//   fn to_json(&self) -> Result<String, SourceMapError>;
// }

// impl SourceMapJsonExt for SourceMap {
//   fn to_json(&self) -> Result<String, SourceMapError> {
//     let mut cloned = self.clone();
//     // Use fully qualified syntax to call the mut version
//     SourceMap::to_json(&mut cloned, None)
//   }
// }

impl PartialEq for SourceMap {
  fn eq(&self, other: &Self) -> bool {
    // TODO: Add onto this when needed
    self.get_names() == other.get_names()
  }
}

// Implement Hash to match PartialEq
// Should we be including more fields though???
impl Hash for SourceMap {
  fn hash<H: std::hash::Hasher>(&self, state: &mut H) {
    self.get_names().hash(state)
  }
}

impl SerdeSerialize for SourceMap {
  fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
  where
    S: SerdeSerializer,
  {
    let json = self
      .clone()
      .to_json(None)
      .map_err(|err| serde::ser::Error::custom(err.to_string()))?;

    serializer.serialize_str(&json)
  }
}

impl<'de> SerdeDeserialize<'de> for SourceMap {
  fn deserialize<D>(_deserializer: D) -> Result<Self, D::Error>
  where
    D: serde::Deserializer<'de>,
  {
    todo!()
  }
}

#[cfg(test)]
mod tests {
  use std::path::PathBuf;

  use crate::mapping::OriginalLocation;
  use pretty_assertions::assert_eq;

  use super::*;

  // Linear reference for the interning index: same semantics as the original `position()` scan.
  fn linear_add(v: &mut Vec<String>, s: &str) -> u32 {
    match v.iter().position(|x| x == s) {
      Some(i) => i as u32,
      None => {
        v.push(s.to_string());
        (v.len() - 1) as u32
      }
    }
  }

  // A new map with the name/source index set as the `sourceMapNameIndex` flag would set it.
  fn new_map(root: &Path, name_index: bool) -> SourceMap {
    let mut sm = SourceMap::new(root);
    sm.set_name_index(name_index);
    sm
  }

  fn map_from_buffer(root: &Path, buf: &[u8], name_index: bool) -> anyhow::Result<SourceMap> {
    let mut sm = SourceMap::from_buffer(root, buf)?;
    sm.set_name_index(name_index);
    Ok(sm)
  }

  #[test]
  fn indexed_interning_matches_linear_scan() -> anyhow::Result<()> {
    interning_matches_linear_scan(false)?;
    interning_matches_linear_scan(true)
  }

  fn interning_matches_linear_scan(name_index: bool) -> anyhow::Result<()> {
    // Deterministic pseudo-random sequence with many repeats; also includes "" and prefixes.
    let mut x: u64 = 0x9e3779b97f4a7c15;
    let mut next = || {
      x ^= x << 13;
      x ^= x >> 7;
      x ^= x << 17;
      x
    };
    let pool: Vec<String> = (0..3000)
      .map(|i| match i % 7 {
        0 => String::new(),
        1 => format!("n{}", i / 7),
        2 => format!("n{}x", i / 7),
        _ => format!("name_{}_{}", i % 97, i),
      })
      .collect();
    let root = PathBuf::from("/root");
    let mut sm = new_map(&root, name_index);
    let mut ref_names: Vec<String> = Vec::new();
    let mut ref_sources: Vec<String> = Vec::new();
    for _ in 0..20000 {
      let n = &pool[(next() % pool.len() as u64) as usize];
      assert_eq!(sm.add_name(n), linear_add(&mut ref_names, n));
      let src = format!("/root/src/{}.js", next() % 500);
      let rel = make_relative_path("/root", &src);
      assert_eq!(sm.add_source(&src), linear_add(&mut ref_sources, &rel));
    }
    assert_eq!(sm.get_names(), &ref_names);
    assert_eq!(sm.get_sources(), &ref_sources);
    for n in pool.iter() {
      assert_eq!(
        sm.get_name_index(n),
        ref_names.iter().position(|x| x == n).map(|v| v as u32)
      );
    }

    // Round trip through a buffer, then keep adding (lazy index rebuild).
    let buf = sm.to_buffer_vec()?;
    let mut sm2 = map_from_buffer(&root, &buf, name_index)?;
    for _ in 0..5000 {
      let n = &pool[(next() % pool.len() as u64) as usize];
      assert_eq!(sm2.add_name(n), linear_add(&mut ref_names, n));
    }
    assert_eq!(sm2.get_names(), &ref_names);

    // add_sourcemap takes the donor's vectors; the donor must keep working afterwards.
    let mut target = new_map(&root, name_index);
    let mut ref_t: Vec<String> = Vec::new();
    for n in ["a", "b", "c"] {
      assert_eq!(target.add_name(n), linear_add(&mut ref_t, n));
    }
    let mut donor = new_map(&root, name_index);
    for n in ["c", "d", "a", "e"] {
      donor.add_name(n);
    }
    target.add_sourcemap(&mut donor, 0)?;
    for n in ["c", "d", "a", "e"] {
      linear_add(&mut ref_t, n);
    }
    assert_eq!(target.get_names(), &ref_t);
    assert_eq!(donor.get_names().len(), 0);
    assert_eq!(donor.add_name("z"), 0);
    assert_eq!(donor.add_name("c"), 1);
    assert_eq!(donor.get_name_index("z"), Some(0));
    Ok(())
  }

  #[test]
  fn name_index_off_by_default_and_when_disabled() {
    let root = PathBuf::from("/root");
    let mut sm = SourceMap::new(&root);
    sm.add_name("a");
    sm.add_source("/root/a.js");
    assert!(sm.indexes.is_none());

    sm.set_name_index(true);
    assert_eq!(sm.add_name("b"), 1);
    assert_eq!(sm.add_source("/root/b.js"), 1);
    let indexes = sm.indexes.as_deref().unwrap();
    assert_eq!(indexes.names.indexed, 2);
    assert_eq!(indexes.sources.indexed, 2);

    sm.set_name_index(false);
    assert!(sm.indexes.is_none());
    assert_eq!(sm.add_name("a"), 0);
    assert_eq!(sm.add_name("c"), 2);
    assert_eq!(sm.get_name_index("c"), Some(2));
    assert!(sm.indexes.is_none());
  }

  // A mapping with its source and name resolved to strings, so it can be compared across maps
  // and across index changes.
  type Resolved = (u32, Option<(u32, u32, String, Option<String>)>);

  fn resolve_lines(sm: &SourceMap) -> Vec<Vec<Resolved>> {
    let names = &sm.inner.names;
    let sources = &sm.inner.sources;
    sm.inner
      .mapping_lines
      .iter()
      .map(|line| {
        line
          .mappings
          .iter()
          .map(|m| {
            (
              m.generated_column,
              m.original.map(|o| {
                (
                  o.original_line,
                  o.original_column,
                  sources[o.source as usize].clone(),
                  o.name.map(|n| names[n as usize].clone()),
                )
              }),
            )
          })
          .collect()
      })
      .collect()
  }

  struct Rng(u64);

  impl Rng {
    fn next(&mut self) -> u64 {
      self.0 ^= self.0 << 13;
      self.0 ^= self.0 >> 7;
      self.0 ^= self.0 << 17;
      self.0
    }

    fn below(&mut self, n: usize) -> usize {
      (self.next() % n as u64) as usize
    }
  }

  // The interned strings plus the mappings with strings in place of indices: what the original
  // linear `position()` implementation would hold after the same calls.
  struct Model {
    names: Vec<String>,
    sources: Vec<String>,
    lines: Vec<Vec<Resolved>>,
  }

  impl Model {
    fn new() -> Self {
      Model {
        names: Vec::new(),
        sources: Vec::new(),
        lines: Vec::new(),
      }
    }

    fn ensure_lines(&mut self, line: usize) {
      while self.lines.len() <= line {
        self.lines.push(Vec::new());
      }
    }

    // A map built from the model alone, with every index taken from a linear scan.
    fn to_source_map(&self, root: &Path, actual: &SourceMap) -> SourceMap {
      let position = |v: &Vec<String>, s: &str| v.iter().position(|x| x == s).unwrap() as u32;
      let mut sm = SourceMap::new(root);
      sm.inner.names = self.names.clone();
      sm.inner.sources = self.sources.clone();
      sm.inner.sources_content = actual.inner.sources_content.clone();
      sm.inner.mapping_lines = self
        .lines
        .iter()
        .zip(actual.inner.mapping_lines.iter())
        .map(|(line, actual_line)| MappingLine {
          mappings: line
            .iter()
            .map(|(col, original)| crate::mapping_line::LineMapping {
              generated_column: *col,
              original: original.as_ref().map(|(l, c, s, n)| {
                OriginalLocation::new(
                  *l,
                  *c,
                  position(&self.sources, s),
                  n.as_ref().map(|n| position(&self.names, n)),
                )
              }),
            })
            .collect(),
          last_column: actual_line.last_column,
          is_sorted: actual_line.is_sorted,
        })
        .collect();
      sm
    }
  }

  fn pick_name(rng: &mut Rng, pool: usize) -> String {
    match rng.below(pool) {
      0 => String::new(),
      i if i % 3 == 0 => format!("n{}", i / 3),
      i if i % 3 == 1 => format!("n{}x", i / 3),
      i => format!("name_{}", i),
    }
  }

  fn pick_source(rng: &mut Rng, pool: usize) -> String {
    let i = rng.below(pool);
    if i.is_multiple_of(4) {
      format!("src/rel{}.js", i)
    } else {
      format!("/root/src/f{}.js", i)
    }
  }

  // Adds one mapping through add_source/add_name, checking both against the model.
  fn add_random_mapping(
    rng: &mut Rng,
    pool: usize,
    sm: &mut SourceMap,
    model: &mut Model,
    sorted: bool,
  ) {
    let line = rng.below(6) as u32;
    let col = if sorted {
      sm.inner
        .mapping_lines
        .get(line as usize)
        .map_or(0, |l| l.last_column + 1 + rng.below(5) as u32)
    } else {
      rng.below(80) as u32
    };
    model.ensure_lines(line as usize);
    if rng.below(5) == 0 {
      sm.add_mapping(line, col, None);
      model.lines[line as usize].push((col, None));
      return;
    }
    let src = pick_source(rng, pool);
    let rel = make_relative_path("/root", &src).to_string();
    let s = sm.add_source(&src);
    assert_eq!(s, linear_add(&mut model.sources, &rel));
    let name = if rng.below(3) == 0 {
      None
    } else {
      let n = pick_name(rng, pool);
      let i = sm.add_name(&n);
      assert_eq!(i, linear_add(&mut model.names, &n));
      Some((i, n))
    };
    let (ol, oc) = (rng.below(40) as u32, rng.below(40) as u32);
    let original = OriginalLocation::new(ol, oc, s, name.as_ref().map(|n| n.0));
    sm.add_mapping(line, col, Some(original));
    model.lines[line as usize].push((col, Some((ol, oc, rel, name.map(|n| n.1)))));
  }

  // A small map, optionally sent through a buffer so its index has to catch up lazily.
  fn random_map(
    rng: &mut Rng,
    pool: usize,
    root: &Path,
    name_index: bool,
  ) -> anyhow::Result<SourceMap> {
    let mut sm = new_map(root, name_index);
    let mut model = Model::new();
    for _ in 0..rng.below(12) {
      add_random_mapping(rng, pool, &mut sm, &mut model, true);
    }
    for _ in 0..rng.below(4) {
      let n = pick_name(rng, pool);
      assert_eq!(sm.add_name(&n), linear_add(&mut model.names, &n));
    }
    if rng.below(2) == 0 {
      sm = map_from_buffer(root, &sm.to_buffer_vec()?, name_index)?;
    }
    Ok(sm)
  }

  fn check(sm: &SourceMap, model: &Model, root: &Path) -> anyhow::Result<()> {
    assert_eq!(sm.get_names(), &model.names);
    assert_eq!(sm.get_sources(), &model.sources);
    assert_eq!(resolve_lines(sm), model.lines);
    let mut expected = model.to_source_map(root, sm);
    assert_eq!(sm.to_buffer_vec()?, expected.to_buffer_vec()?);
    assert_eq!(sm.clone().to_json(None)?, expected.to_json(None)?);
    Ok(())
  }

  fn run_script(seed: u64, steps: usize, pool: usize, name_index: bool) -> anyhow::Result<()> {
    let root = PathBuf::from("/root");
    let mut rng = Rng(seed.wrapping_mul(0x9e3779b97f4a7c15) | 1);
    let mut sm = new_map(&root, name_index);
    let mut model = Model::new();

    for step in 0..steps {
      match rng.below(11) {
        0 => {
          let n = pick_name(&mut rng, pool);
          assert_eq!(sm.add_name(&n), linear_add(&mut model.names, &n));
        }
        1 => {
          let src = pick_source(&mut rng, pool);
          let rel = make_relative_path("/root", &src).to_string();
          assert_eq!(sm.add_source(&src), linear_add(&mut model.sources, &rel));
        }
        2 => {
          let batch: Vec<String> = (0..rng.below(6))
            .map(|_| pick_name(&mut rng, pool))
            .collect();
          let expected: Vec<u32> = batch
            .iter()
            .map(|n| linear_add(&mut model.names, n))
            .collect();
          assert_eq!(sm.add_names(batch), expected);
        }
        3 => {
          let n = pick_name(&mut rng, pool);
          let src = pick_source(&mut rng, pool);
          let rel = make_relative_path("/root", &src);
          let position = |v: &Vec<String>, s: &str| v.iter().position(|x| x == s).map(|i| i as u32);
          assert_eq!(sm.get_name_index(&n), position(&model.names, &n));
          assert_eq!(sm.get_source_index(&src)?, position(&model.sources, &rel));
        }
        4 | 5 => add_random_mapping(&mut rng, pool, &mut sm, &mut model, false),
        6 | 7 => {
          // Packager shape: append a donor map at a line offset. The donor's vectors are
          // taken, so it must behave like an empty map afterwards.
          let mut donor = random_map(&mut rng, pool, &root, name_index)?;
          let donor_lines = resolve_lines(&donor);
          for s in donor.get_sources().clone() {
            linear_add(&mut model.sources, &s);
          }
          for n in donor.get_names().clone() {
            linear_add(&mut model.names, &n);
          }
          let offset = rng.below(5);
          for (i, line) in donor_lines.into_iter().enumerate() {
            model.ensure_lines(i + offset);
            model.lines[i + offset] = line;
          }
          sm.add_sourcemap(&mut donor, offset as i64)?;
          assert_eq!(donor.get_names().len(), 0);
          assert_eq!(donor.get_sources().len(), 0);
          // Reuse the donor with strings it held before: its old positions must be gone.
          let mut reused = Vec::new();
          for n in model.names.iter().rev().take(4) {
            assert_eq!(donor.add_name(n), linear_add(&mut reused, n));
            assert_eq!(donor.get_name_index(n), Some(reused.len() as u32 - 1));
          }
          let mut reused = Vec::new();
          for s in model.sources.iter().rev().take(4) {
            let rel = make_relative_path("/root", s);
            assert_eq!(donor.add_source(s), linear_add(&mut reused, &rel));
          }
        }
        8 => {
          // Optimizer shape: map this map's original positions through another map.
          let mut original = random_map(&mut rng, pool, &root, name_index)?;
          let original_names = original.get_names().clone();
          let original_sources = original.get_sources().clone();
          for s in original_sources.iter() {
            linear_add(&mut model.sources, s);
          }
          for n in original_names.iter() {
            linear_add(&mut model.names, n);
          }
          let mut lookup = original.clone();
          for line in model.lines.iter_mut() {
            for (_, mapped) in line.iter_mut() {
              if let Some((l, c, _, _)) = mapped {
                *mapped = lookup
                  .find_closest_mapping(*l, *c)
                  .and_then(|m| m.original)
                  .map(|o| {
                    (
                      o.original_line,
                      o.original_column,
                      original_sources[o.source as usize].clone(),
                      o.name.map(|n| original_names[n as usize].clone()),
                    )
                  });
              }
            }
          }
          sm.extends(&mut original)?;
        }
        9 => {
          sm = map_from_buffer(&root, &sm.to_buffer_vec()?, name_index)?;
        }
        _ => {
          // JSON round trip sorts each line by column; compare as a set of mappings.
          let flat = |lines: &Vec<Vec<Resolved>>| {
            let mut v: Vec<(usize, Resolved)> = lines
              .iter()
              .enumerate()
              .flat_map(|(i, l)| l.iter().map(move |m| (i, m.clone())))
              .collect();
            v.sort();
            v
          };
          let json = sm.clone().to_json(None)?;
          sm = SourceMap::from_json_with_name_index(&root, &json, name_index)?;
          assert_eq!(flat(&resolve_lines(&sm)), flat(&model.lines));
          model.lines = resolve_lines(&sm);
        }
      }
      if step % 16 == 0 {
        check(&sm, &model, &root)?;
      }
    }
    check(&sm, &model, &root)
  }

  #[test]
  fn indexed_interning_matches_linear_model_on_random_scripts() -> anyhow::Result<()> {
    // Small pools force many duplicates; large pools grow the vectors past the donor sizes.
    // Both settings of the `sourceMapNameIndex` flag must match the same model.
    for name_index in [false, true] {
      for seed in 1..=150 {
        run_script(seed, 200, 12, name_index)?;
      }
      for seed in 151..=200 {
        run_script(seed, 400, 500, name_index)?;
      }
    }
    Ok(())
  }

  // Note that vlq mappings are 0 based
  // When mappings are read in JavaScript, they will go through [`mapping_to_js_object`](https://github.com/parcel-bundler/source-map/blob/master/parcel_sourcemap_node/src/lib.rs)
  // and become 1 based when serializing.

  #[test]
  fn buffer_contains_correct_data() -> anyhow::Result<()> {
    let (json, expected) = json_fixture();

    let source_map = SourceMap::from_json(&PathBuf::default(), &json)?;
    let buffer = source_map.to_buffer_vec()?;
    let source_map = SourceMap::from_buffer(&PathBuf::default(), &buffer)?;

    assert_eq!(source_map.get_names(), &expected.names);
    assert_eq!(source_map.get_sources(), &expected.sources);
    assert_eq!(source_map.get_mappings(), expected.mappings);

    Ok(())
  }

  #[test]
  fn buffer_conversion_is_lossless() -> anyhow::Result<()> {
    let (json, _) = json_fixture();

    let source_map = SourceMap::from_json(&PathBuf::default(), &json)?;
    let buffer = source_map.to_buffer_vec()?;

    let source_map = SourceMap::from_buffer(&PathBuf::default(), &buffer)?;
    let expected_buffer = source_map.to_buffer_vec()?;

    assert_eq!(buffer, expected_buffer);

    Ok(())
  }

  #[test]
  fn json_contains_correct_data() -> anyhow::Result<()> {
    let (json, expected) = json_fixture();

    let source_map = SourceMap::from_json(&PathBuf::default(), &json)?;

    assert_eq!(source_map.get_names(), &expected.names);
    assert_eq!(source_map.get_sources(), &expected.sources);
    assert_eq!(source_map.get_mappings(), expected.mappings);

    Ok(())
  }

  #[test]
  fn json_conversion_is_lossless() -> anyhow::Result<()> {
    let (json, expected) = json_fixture();

    let source_map = SourceMap::from_json(&PathBuf::default(), &json)?;
    assert_eq!(source_map.clone().to_json(None)?, expected.json);

    Ok(())
  }

  struct ExpectedSourceMap {
    json: String,
    mappings: Vec<Mapping>,
    names: Vec<String>,
    sources: Vec<String>,
  }

  fn json_fixture() -> (String, ExpectedSourceMap) {
    let mut expected_json = r#"
      {
        "version": 3,
        "sourceRoot": null,
        "mappings": "AAAA,SAAS;IACP,OAAO;AACT;AAEA,iBAAiB",
        "sources": ["index.js"],
        "sourcesContent": [""],
        "names":[]
      }"#
      .to_string();

    expected_json.retain(|c| !c.is_whitespace());

    (
      String::from(
        r#"
          {
            "mappings": "AAAA,SAAS;IACP,OAAO;AACT;AAEA,iBAAiB",
            "names": [],
            "sources": ["index.js"]
          }
        "#,
      ),
      ExpectedSourceMap {
        json: expected_json,
        mappings: vec![
          Mapping {
            generated_line: 0,
            generated_column: 0,
            original: Some(OriginalLocation {
              original_line: 0,
              original_column: 0,
              source: 0,
              name: None,
            }),
          },
          Mapping {
            generated_line: 0,
            generated_column: 9,
            original: Some(OriginalLocation {
              original_line: 0,
              original_column: 9,
              source: 0,
              name: None,
            }),
          },
          Mapping {
            generated_line: 1,
            generated_column: 4,
            original: Some(OriginalLocation {
              original_line: 1,
              original_column: 2,
              source: 0,
              name: None,
            }),
          },
          Mapping {
            generated_line: 1,
            generated_column: 11,
            original: Some(OriginalLocation {
              original_line: 1,
              original_column: 9,
              source: 0,
              name: None,
            }),
          },
          Mapping {
            generated_line: 2,
            generated_column: 0,
            original: Some(OriginalLocation {
              original_line: 2,
              original_column: 0,
              source: 0,
              name: None,
            }),
          },
          Mapping {
            generated_line: 3,
            generated_column: 0,
            original: Some(OriginalLocation {
              original_line: 4,
              original_column: 0,
              source: 0,
              name: None,
            }),
          },
          Mapping {
            generated_line: 3,
            generated_column: 17,
            original: Some(OriginalLocation {
              original_line: 4,
              original_column: 17,
              source: 0,
              name: None,
            }),
          },
        ],
        names: Vec::new(),
        sources: vec![String::from("index.js")],
      },
    )
  }
}

#[cfg(test)]
mod from_vlq_json_like_js_tests {
  use super::*;

  fn build(json: &str, name_index: bool) -> Option<SourceMap> {
    SourceMap::from_vlq_json_like_js(Path::new("/root"), json, name_index).unwrap()
  }

  fn via_arrays(
    mappings: &str,
    sources: Vec<&str>,
    sources_content: Vec<&str>,
    names: Vec<&str>,
    name_index: bool,
  ) -> SourceMap {
    let mut sm = SourceMap::new(Path::new("/root"));
    sm.set_name_index(name_index);
    sm.add_vlq_map(mappings.as_bytes(), sources, sources_content, names, 0, 0)
      .unwrap();
    sm
  }

  fn same(mut a: SourceMap, mut b: SourceMap) {
    assert_eq!(a.to_json(None).unwrap(), b.to_json(None).unwrap());
    assert_eq!(a.to_buffer_vec().unwrap(), b.to_buffer_vec().unwrap());
  }

  #[test]
  fn matches_add_vlq_map_on_a_new_map() {
    for name_index in [false, true] {
      let json = r#"{"version":3,"sources":["a.js","b\u00e9.js","a.js"],"sourcesContent":["x\n\"y\"",null,""],"names":["foo","bar","foo","\ud83d\ude00"],"mappings":"AAAAA,CAACC;AAAAC,EAACC;ACAA"}"#;
      same(
        build(json, name_index).unwrap(),
        via_arrays(
          "AAAAA,CAACC;AAAAC,EAACC;ACAA",
          vec!["a.js", "b\u{e9}.js", "a.js"],
          vec!["x\n\"y\"", "", ""],
          vec!["foo", "bar", "foo", "\u{1F600}"],
          name_index,
        ),
      );
    }
  }

  #[test]
  fn mirrors_the_js_defaults() {
    // No sourcesContent: one empty string per source.
    same(
      build(
        r#"{"sources":["a.js","b.js"],"names":[],"mappings":"AAAA;ACAA"}"#,
        true,
      )
      .unwrap(),
      via_arrays(
        "AAAA;ACAA",
        vec!["a.js", "b.js"],
        vec!["", ""],
        vec![],
        true,
      ),
    );
    // null sourcesContent is the same as none.
    same(
      build(
        r#"{"sources":["a.js","b.js"],"sourcesContent":null,"names":[],"mappings":"AAAA;ACAA"}"#,
        true,
      )
      .unwrap(),
      via_arrays(
        "AAAA;ACAA",
        vec!["a.js", "b.js"],
        vec!["", ""],
        vec![],
        true,
      ),
    );
    // A shorter sourcesContent is not padded.
    same(
      build(
        r#"{"sources":["a.js","b.js"],"sourcesContent":["c"],"names":[],"mappings":"AAAA;ACAA"}"#,
        true,
      )
      .unwrap(),
      via_arrays("AAAA;ACAA", vec!["a.js", "b.js"], vec!["c"], vec![], true),
    );
    // Missing sources and names are empty.
    same(
      build(r#"{"mappings":"A,C;E"}"#, false).unwrap(),
      via_arrays("A,C;E", vec![], vec![], vec![], false),
    );
  }

  #[test]
  fn declines_what_the_js_path_would_treat_differently() {
    for json in [
      "",
      "not json",
      "[]",
      r#"{"sources":[]}"#,
      r#"{"mappings":null}"#,
      r#"{"mappings":1}"#,
      r#"{"mappings":"","sources":null}"#,
      r#"{"mappings":"","names":null}"#,
      r#"{"mappings":"","sources":[null]}"#,
      r#"{"mappings":"","sources":[1]}"#,
      r#"{"mappings":"","names":[null]}"#,
      r#"{"mappings":"","sourcesContent":false}"#,
      r#"{"mappings":"","sourcesContent":"x"}"#,
      r#"{"mappings":"","sourcesContent":[1]}"#,
      r#"{"mappings":"","mappings":""}"#,
      r#"{"mappings":"","names":["\ud800"]}"#,
    ] {
      assert!(
        SourceMap::from_vlq_json_like_js(Path::new("/root"), json, true)
          .unwrap()
          .is_none(),
        "{json}"
      );
    }
  }

  #[test]
  fn returns_mapping_errors() {
    assert!(
      SourceMap::from_vlq_json_like_js(
        Path::new("/root"),
        r#"{"mappings":"AAAA","sources":[]}"#,
        true
      )
      .is_err()
    );
  }
}
