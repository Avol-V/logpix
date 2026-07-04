//! Command reading overlay files (GPX/KML text, KMZ unzipped).

use std::path::PathBuf;

use crate::overlays::{read_overlay_file as read_overlay, OverlayFileContent};

/// Reads a GPX / KML / KMZ overlay file and returns its XML text.
#[tauri::command]
pub async fn read_overlay_file(path: String) -> Result<OverlayFileContent, String> {
	tauri::async_runtime::spawn_blocking(move || read_overlay(&PathBuf::from(&path)))
		.await
		.map_err(|error| format!("Overlay task failed: {error}"))?
}
