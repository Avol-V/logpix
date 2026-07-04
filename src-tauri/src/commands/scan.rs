//! Commands starting and cancelling directory scans.

use std::path::PathBuf;

use tauri::{AppHandle, Manager, State};

use crate::scanner::{run_scan, ScanRegistry};

/// Starts an asynchronous scan of `path`. Returns the scan id; results
/// arrive via `scan:progress` / `scan:items` / `scan:done` events.
#[tauri::command]
pub async fn scan_directory(
	app: AppHandle,
	registry: State<'_, ScanRegistry>,
	path: String,
) -> Result<String, String> {
	let root = PathBuf::from(&path);
	if !root.is_dir() {
		return Err(format!("Not a directory: {path}"));
	}

	// Full-size photos are displayed via the asset protocol, so the opened
	// tree must be allowed in its scope.
	app.asset_protocol_scope()
		.allow_directory(&root, true)
		.map_err(|error| format!("Cannot allow directory access: {error}"))?;

	let (scan_id, cancelled) = registry.begin();
	let thread_app = app.clone();
	let thread_scan_id = scan_id.clone();
	std::thread::spawn(move || {
		run_scan(&thread_app, &thread_scan_id, &root, &cancelled);
		thread_app.state::<ScanRegistry>().finish(&thread_scan_id);
	});
	Ok(scan_id)
}

/// Cancels an in-flight scan. Unknown ids are ignored.
#[tauri::command]
pub fn cancel_scan(registry: State<'_, ScanRegistry>, scan_id: String) {
	registry.cancel(&scan_id);
}
