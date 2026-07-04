mod commands;
mod exif;
mod model;
mod scanner;
mod thumbnails;

use tauri::Manager;

/// Builds and runs the Tauri application.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
	tauri::Builder::default()
		.plugin(tauri_plugin_dialog::init())
		.manage(scanner::ScanRegistry::default())
		.invoke_handler(tauri::generate_handler![
			commands::scan::scan_directory,
			commands::scan::cancel_scan,
			commands::thumbnails::get_thumbnail,
		])
		.setup(|app| {
			// Thumbnails are served through the asset protocol; allow their
			// storage directory once at startup.
			let thumbnails_dir = thumbnails::thumbnails_cache_dir();
			std::fs::create_dir_all(&thumbnails_dir)?;
			app.asset_protocol_scope()
				.allow_directory(&thumbnails_dir, true)?;
			Ok(())
		})
		.run(tauri::generate_context!())
		.expect("error while running tauri application");
}
