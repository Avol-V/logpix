//! Settings load/save commands. The blob's schema is owned by the
//! frontend (see `src/stores/settings.ts`).

use tauri::{AppHandle, Manager};

use crate::settings;

fn config_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
	app.path()
		.app_config_dir()
		.map_err(|error| format!("Cannot resolve the config directory: {error}"))
}

/// Loads the persisted settings blob (`null` when none exists yet).
#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<serde_json::Value, String> {
	Ok(settings::load_settings(&config_dir(&app)?))
}

/// Persists the settings blob.
#[tauri::command]
pub fn save_settings(app: AppHandle, settings_value: serde_json::Value) -> Result<(), String> {
	settings::save_settings(&config_dir(&app)?, &settings_value)
}
