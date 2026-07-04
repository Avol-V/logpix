//! Per-root metadata cache.
//!
//! One JSON file per opened root directory, named by the SHA-256 of the
//! root path: `<app-data>/metadata/<hash>.json`. An entry is valid when
//! both file size and mtime still match the file on disk; entries for
//! files that no longer exist are pruned on save (the scanner only saves
//! entries it actually saw). A schema version mismatch discards the
//! whole file — simple and safe.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::hash::sha256_hex;
use crate::model::{CapturedAt, GeoLocation, MediaItem};

const CACHE_VERSION: u32 = 1;

/// Cached extraction result for one file (everything the scanner would
/// otherwise re-parse from EXIF).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CachedEntry {
	pub file_size_bytes: u64,
	pub file_modified_ms: i64,
	pub captured_wall_clock_iso: String,
	/// `exif` or `file` — mirrors `CapturedAt.source`.
	pub captured_source: String,
	#[serde(skip_serializing_if = "Option::is_none", default)]
	pub latitude: Option<f64>,
	#[serde(skip_serializing_if = "Option::is_none", default)]
	pub longitude: Option<f64>,
	#[serde(skip_serializing_if = "Option::is_none", default)]
	pub altitude: Option<f64>,
	#[serde(skip_serializing_if = "Option::is_none", default)]
	pub width: Option<u32>,
	#[serde(skip_serializing_if = "Option::is_none", default)]
	pub height: Option<u32>,
	#[serde(skip_serializing_if = "Option::is_none", default)]
	pub camera_make: Option<String>,
	#[serde(skip_serializing_if = "Option::is_none", default)]
	pub camera_model: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct MetadataCacheFile {
	version: u32,
	root_path: String,
	entries: HashMap<String, CachedEntry>,
}

/// Directory holding all per-root metadata cache files.
pub fn metadata_cache_dir(app_data_dir: &Path) -> PathBuf {
	app_data_dir.join("metadata")
}

/// Cache file path for a given root directory.
pub fn root_cache_path(app_data_dir: &Path, root: &Path) -> PathBuf {
	let file_name = format!("{}.json", sha256_hex(&root.display().to_string()));
	metadata_cache_dir(app_data_dir).join(file_name)
}

/// Loads the cache for `root`. Any problem (missing file, corrupt JSON,
/// version or root mismatch) yields an empty map — the scan then simply
/// re-parses everything.
pub fn load_metadata_cache(app_data_dir: &Path, root: &Path) -> HashMap<String, CachedEntry> {
	let path = root_cache_path(app_data_dir, root);
	let Ok(raw) = fs::read_to_string(&path) else {
		return HashMap::new();
	};
	match serde_json::from_str::<MetadataCacheFile>(&raw) {
		Ok(file)
			if file.version == CACHE_VERSION && file.root_path == root.display().to_string() =>
		{
			file.entries
		}
		_ => HashMap::new(),
	}
}

/// Atomically writes the cache for `root`, replacing the previous file.
/// Passing only the entries seen by the finished scan implicitly prunes
/// deleted files.
pub fn save_metadata_cache(
	app_data_dir: &Path,
	root: &Path,
	entries: HashMap<String, CachedEntry>,
) -> Result<(), String> {
	let directory = metadata_cache_dir(app_data_dir);
	fs::create_dir_all(&directory)
		.map_err(|error| format!("Cannot create metadata cache directory: {error}"))?;

	let file = MetadataCacheFile {
		version: CACHE_VERSION,
		root_path: root.display().to_string(),
		entries,
	};
	let json = serde_json::to_string(&file)
		.map_err(|error| format!("Cannot serialize metadata cache: {error}"))?;

	let target = root_cache_path(app_data_dir, root);
	let temp = target.with_extension(format!("tmp-{}", std::process::id()));
	fs::write(&temp, json).map_err(|error| format!("Cannot write metadata cache: {error}"))?;
	fs::rename(&temp, &target).map_err(|error| {
		let _ = fs::remove_file(&temp);
		format!("Cannot store metadata cache: {error}")
	})
}

/// An entry is valid when both size and mtime match the file on disk.
pub fn is_entry_valid(entry: &CachedEntry, file_size_bytes: u64, file_modified_ms: i64) -> bool {
	entry.file_size_bytes == file_size_bytes && entry.file_modified_ms == file_modified_ms
}

impl CachedEntry {
	/// Captures the cacheable fields of a scanned item.
	pub fn from_item(item: &MediaItem) -> Self {
		Self {
			file_size_bytes: item.file_size_bytes,
			file_modified_ms: item.file_modified_ms,
			captured_wall_clock_iso: item.captured_at.wall_clock_iso.clone(),
			captured_source: item.captured_at.source.to_string(),
			latitude: item.location.as_ref().map(|location| location.latitude),
			longitude: item.location.as_ref().map(|location| location.longitude),
			altitude: item
				.location
				.as_ref()
				.and_then(|location| location.altitude),
			width: item.width,
			height: item.height,
			camera_make: item.camera_make.clone(),
			camera_model: item.camera_model.clone(),
		}
	}

	/// Rebuilds a `MediaItem` from this entry without touching EXIF.
	pub fn to_item(&self, path: &Path, relative_path: String) -> MediaItem {
		let file_name = path
			.file_name()
			.map(|name| name.to_string_lossy().to_string())
			.unwrap_or_default();
		let location = match (self.latitude, self.longitude) {
			(Some(latitude), Some(longitude)) => Some(GeoLocation {
				latitude,
				longitude,
				altitude: self.altitude,
				source: "exif",
			}),
			_ => None,
		};
		MediaItem {
			id: relative_path.clone(),
			kind: "photo",
			absolute_path: path.display().to_string(),
			relative_path,
			file_name,
			file_size_bytes: self.file_size_bytes,
			file_modified_ms: self.file_modified_ms,
			captured_at: CapturedAt {
				wall_clock_iso: self.captured_wall_clock_iso.clone(),
				source: if self.captured_source == "file" {
					"file"
				} else {
					"exif"
				},
			},
			location,
			width: self.width,
			height: self.height,
			camera_make: self.camera_make.clone(),
			camera_model: self.camera_model.clone(),
		}
	}
}

#[cfg(test)]
mod tests {
	use super::*;

	fn sample_entry() -> CachedEntry {
		CachedEntry {
			file_size_bytes: 1000,
			file_modified_ms: 1700000000000,
			captured_wall_clock_iso: "2024-05-14T15:23:41".to_string(),
			captured_source: "exif".to_string(),
			latitude: Some(47.3769),
			longitude: Some(8.5417),
			altitude: Some(408.5),
			width: Some(4000),
			height: Some(3000),
			camera_make: Some("TestMake".to_string()),
			camera_model: Some("TestCam".to_string()),
		}
	}

	#[test]
	fn round_trips_entries_through_disk() {
		let temp = tempfile::tempdir().expect("tempdir");
		let app_data = temp.path();
		let root = Path::new("/photos/trip");
		let mut entries = HashMap::new();
		entries.insert("day-1/a.jpg".to_string(), sample_entry());

		save_metadata_cache(app_data, root, entries).expect("save");
		let loaded = load_metadata_cache(app_data, root);

		assert_eq!(loaded.len(), 1);
		let entry = loaded.get("day-1/a.jpg").expect("entry");
		assert_eq!(entry.captured_wall_clock_iso, "2024-05-14T15:23:41");
		assert_eq!(entry.latitude, Some(47.3769));
	}

	#[test]
	fn returns_empty_for_other_roots_and_missing_files() {
		let temp = tempfile::tempdir().expect("tempdir");
		let app_data = temp.path();
		let mut entries = HashMap::new();
		entries.insert("a.jpg".to_string(), sample_entry());
		save_metadata_cache(app_data, Path::new("/photos/trip"), entries).expect("save");

		assert!(load_metadata_cache(app_data, Path::new("/photos/other")).is_empty());
	}

	#[test]
	fn discards_corrupt_and_wrong_version_files() {
		let temp = tempfile::tempdir().expect("tempdir");
		let app_data = temp.path();
		let root = Path::new("/photos/trip");
		let path = root_cache_path(app_data, root);
		fs::create_dir_all(path.parent().expect("parent")).expect("mkdir");

		fs::write(&path, "not json at all").expect("write");
		assert!(load_metadata_cache(app_data, root).is_empty());

		let wrong_version = format!(
			"{{\"version\":999,\"rootPath\":\"{}\",\"entries\":{{}}}}",
			root.display()
		);
		fs::write(&path, wrong_version).expect("write");
		assert!(load_metadata_cache(app_data, root).is_empty());
	}

	#[test]
	fn validates_entries_by_size_and_mtime() {
		let entry = sample_entry();
		assert!(is_entry_valid(&entry, 1000, 1700000000000));
		assert!(!is_entry_valid(&entry, 1001, 1700000000000));
		assert!(!is_entry_valid(&entry, 1000, 1700000000001));
	}

	#[test]
	fn rebuilds_media_items_from_entries() {
		let entry = sample_entry();
		let item = entry.to_item(
			Path::new("/photos/trip/day-1/a.jpg"),
			"day-1/a.jpg".to_string(),
		);
		assert_eq!(item.id, "day-1/a.jpg");
		assert_eq!(item.file_name, "a.jpg");
		assert_eq!(item.captured_at.source, "exif");
		let location = item.location.expect("location");
		assert_eq!(location.latitude, 47.3769);
		assert_eq!(location.source, "exif");
	}
}
