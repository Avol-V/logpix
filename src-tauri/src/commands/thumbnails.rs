//! Command returning cached thumbnail paths (generating on miss).

use std::path::PathBuf;

use crate::thumbnails::{get_or_create_thumbnail, thumbnails_cache_dir};

/// Returns a filesystem path to the thumbnail of `path` at `size`
/// (256 or 512 px on the longest edge). The frontend converts the path
/// to an asset URL, so image bytes never travel through IPC.
#[tauri::command]
pub async fn get_thumbnail(path: String, size: u32) -> Result<String, String> {
	if size != 256 && size != 512 {
		return Err(format!("Unsupported thumbnail size: {size}"));
	}
	let result = tauri::async_runtime::spawn_blocking(move || {
		get_or_create_thumbnail(&thumbnails_cache_dir(), &PathBuf::from(&path), size)
	})
	.await
	.map_err(|error| format!("Thumbnail task failed: {error}"))??;
	Ok(result.display().to_string())
}
