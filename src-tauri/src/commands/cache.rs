//! Cache-inspection and cache-clearing commands for the settings screen.

use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::metadata_cache::{metadata_cache_dir, root_cache_path};
use crate::thumbnails::{
	clear_thumbnails, persistent_thumbnails_dir, session_thumbnails_dir, thumbnail_roots_info,
};

/// Cache usage of one opened root directory.
#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RootCacheInfo {
	pub root_path: String,
	pub metadata_bytes: u64,
	pub thumbnail_bytes: u64,
}

/// Overall cache usage, plus the per-root breakdown.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheInfo {
	pub metadata_bytes: u64,
	pub thumbnail_bytes: u64,
	pub roots: Vec<RootCacheInfo>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CacheFileHeader {
	root_path: String,
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
	app.path()
		.app_data_dir()
		.map_err(|error| format!("Cannot resolve the app data directory: {error}"))
}

/// Reports cache sizes for the settings screen.
#[tauri::command]
pub fn get_cache_info(app: AppHandle) -> Result<CacheInfo, String> {
	let app_data = app_data_dir(&app)?;
	let mut roots: HashMap<String, RootCacheInfo> = HashMap::new();
	let mut metadata_total = 0;

	let metadata_dir = metadata_cache_dir(&app_data);
	if let Ok(entries) = fs::read_dir(&metadata_dir) {
		for entry in entries.flatten() {
			let path = entry.path();
			if path.extension().is_none_or(|extension| extension != "json") {
				continue;
			}
			let Ok(metadata) = entry.metadata() else {
				continue;
			};
			metadata_total += metadata.len();
			let Ok(raw) = fs::read_to_string(&path) else {
				continue;
			};
			if let Ok(header) = serde_json::from_str::<CacheFileHeader>(&raw) {
				let info = roots.entry(header.root_path.clone()).or_default();
				info.root_path = header.root_path;
				info.metadata_bytes = metadata.len();
			}
		}
	}

	let thumbnails_base = persistent_thumbnails_dir(&app_data);
	let mut thumbnail_total = 0;
	for (root_path, bytes) in thumbnail_roots_info(&thumbnails_base) {
		thumbnail_total += bytes;
		let info = roots.entry(root_path.clone()).or_default();
		info.root_path = root_path;
		info.thumbnail_bytes = bytes;
	}

	let mut roots: Vec<RootCacheInfo> = roots.into_values().collect();
	roots.sort_by(|first, second| first.root_path.cmp(&second.root_path));

	Ok(CacheInfo {
		metadata_bytes: metadata_total,
		thumbnail_bytes: thumbnail_total,
		roots,
	})
}

/// Clears the metadata cache — everything, or one root's file.
#[tauri::command]
pub fn clear_metadata_cache(app: AppHandle, root: Option<String>) -> Result<(), String> {
	let app_data = app_data_dir(&app)?;
	match root {
		Some(root_path) => {
			let path = root_cache_path(&app_data, std::path::Path::new(&root_path));
			if path.is_file() {
				fs::remove_file(&path)
					.map_err(|error| format!("Cannot clear metadata cache: {error}"))?;
			}
			Ok(())
		}
		None => {
			let directory = metadata_cache_dir(&app_data);
			if directory.exists() {
				fs::remove_dir_all(&directory)
					.map_err(|error| format!("Cannot clear metadata cache: {error}"))?;
			}
			Ok(())
		}
	}
}

/// Clears thumbnails — everything (both stores), or one root's subtree.
#[tauri::command]
pub fn clear_thumbnail_cache(app: AppHandle, root: Option<String>) -> Result<(), String> {
	let app_data = app_data_dir(&app)?;
	clear_thumbnails(&persistent_thumbnails_dir(&app_data), root.as_deref())?;
	clear_thumbnails(&session_thumbnails_dir(), root.as_deref())?;
	Ok(())
}
