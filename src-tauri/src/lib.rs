mod commands;
mod exif;
mod hash;
mod metadata_cache;
mod model;
mod overlays;
mod scanner;
mod settings;
mod thumbnails;

use tauri::Manager;

/// Builds and runs the Tauri application.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
	tauri::Builder::default()
		.plugin(tauri_plugin_clipboard_manager::init())
		.plugin(tauri_plugin_dialog::init())
		.plugin(tauri_plugin_opener::init())
		.plugin(tauri_plugin_os::init())
		.manage(scanner::ScanRegistry::default())
		.invoke_handler(tauri::generate_handler![
			commands::clipboard::copy_image_to_clipboard,
			commands::scan::scan_directory,
			commands::scan::cancel_scan,
			commands::thumbnails::get_thumbnail,
			commands::cache::get_cache_info,
			commands::cache::clear_metadata_cache,
			commands::cache::clear_thumbnail_cache,
			commands::settings::load_settings,
			commands::settings::save_settings,
			commands::overlays::read_overlay_file,
		])
		.setup(|app| {
			// Thumbnails are served through the asset protocol; allow both
			// stores once at startup. The session store (used while the
			// thumbnail cache is disabled) is wiped on every launch.
			let session_dir = thumbnails::session_thumbnails_dir();
			let _ = std::fs::remove_dir_all(&session_dir);
			std::fs::create_dir_all(&session_dir)?;
			app.asset_protocol_scope()
				.allow_directory(&session_dir, true)?;

			let app_data_dir = app.path().app_data_dir()?;
			let persistent_dir = thumbnails::persistent_thumbnails_dir(&app_data_dir);
			std::fs::create_dir_all(&persistent_dir)?;
			app.asset_protocol_scope()
				.allow_directory(&persistent_dir, true)?;
			Ok(())
		})
		.on_window_event(|window, event| {
			// The settings window has no life of its own: close it together
			// with the main window, otherwise it would keep the app alive.
			if window.label() == "main" {
				if let tauri::WindowEvent::Destroyed = event {
					if let Some(settings_window) =
						window.app_handle().get_webview_window("settings")
					{
						let _ = settings_window.close();
					}
				}
			}
		})
		.run(tauri::generate_context!())
		.expect("error while running tauri application");
}
