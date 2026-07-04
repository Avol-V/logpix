//! Command returning cached thumbnail paths (generating on miss).

use std::path::PathBuf;

use tauri::{AppHandle, Manager};

use crate::thumbnails::{
	get_or_create_thumbnail, persistent_thumbnails_dir, root_thumbnails_dir, session_thumbnails_dir,
};

/// Returns a filesystem path to the thumbnail of `path` at `size`
/// (256 or 512 px on the longest edge). The frontend converts the path
/// to an asset URL, so image bytes never travel through IPC.
///
/// `root` groups thumbnails by opened directory (enables per-directory
/// clearing); `use_disk_cache` picks the persistent app-data store or
/// the session temp store.
#[tauri::command]
pub async fn get_thumbnail(
	app: AppHandle,
	path: String,
	size: u32,
	root: Option<String>,
	use_disk_cache: bool,
) -> Result<String, String> {
	if size != 256 && size != 512 {
		return Err(format!("Unsupported thumbnail size: {size}"));
	}

	let base = if use_disk_cache {
		let app_data_dir = app
			.path()
			.app_data_dir()
			.map_err(|error| format!("Cannot resolve the app data directory: {error}"))?;
		persistent_thumbnails_dir(&app_data_dir)
	} else {
		session_thumbnails_dir()
	};

	let result = tauri::async_runtime::spawn_blocking(move || {
		let cache_dir = root_thumbnails_dir(&base, root.as_deref().unwrap_or("(no root)"))?;
		get_or_create_thumbnail(&cache_dir, &PathBuf::from(&path), size)
	})
	.await
	.map_err(|error| format!("Thumbnail task failed: {error}"))??;
	Ok(result.display().to_string())
}
