//! Settings persistence: a single JSON file in the OS config directory.
//!
//! The Rust core treats settings as an opaque JSON blob — the frontend
//! owns the schema and passes any core-relevant flags (cache toggles)
//! explicitly as command arguments.

use std::fs;
use std::path::{Path, PathBuf};

/// Settings file path inside the app's config directory.
pub fn settings_file_path(config_dir: &Path) -> PathBuf {
	config_dir.join("settings.json")
}

/// Loads the settings blob. A missing or corrupt file yields `null`
/// (the frontend then applies its defaults and rewrites the file).
pub fn load_settings(config_dir: &Path) -> serde_json::Value {
	let path = settings_file_path(config_dir);
	let Ok(raw) = fs::read_to_string(&path) else {
		return serde_json::Value::Null;
	};
	serde_json::from_str(&raw).unwrap_or(serde_json::Value::Null)
}

/// Atomically writes the settings blob.
pub fn save_settings(config_dir: &Path, value: &serde_json::Value) -> Result<(), String> {
	fs::create_dir_all(config_dir)
		.map_err(|error| format!("Cannot create config directory: {error}"))?;
	let json = serde_json::to_string_pretty(value)
		.map_err(|error| format!("Cannot serialize settings: {error}"))?;

	let target = settings_file_path(config_dir);
	let temp = target.with_extension(format!("tmp-{}", std::process::id()));
	fs::write(&temp, json).map_err(|error| format!("Cannot write settings: {error}"))?;
	fs::rename(&temp, &target).map_err(|error| {
		let _ = fs::remove_file(&temp);
		format!("Cannot store settings: {error}")
	})
}

#[cfg(test)]
mod tests {
	use super::*;

	#[test]
	fn round_trips_settings() {
		let temp = tempfile::tempdir().expect("tempdir");
		let value = serde_json::json!({
			"metadataCacheEnabled": true,
			"labelLanguageMode": "latin-local",
		});

		save_settings(temp.path(), &value).expect("save");
		assert_eq!(load_settings(temp.path()), value);
	}

	#[test]
	fn returns_null_for_missing_or_corrupt_files() {
		let temp = tempfile::tempdir().expect("tempdir");
		assert_eq!(load_settings(temp.path()), serde_json::Value::Null);

		fs::write(settings_file_path(temp.path()), "{broken").expect("write");
		assert_eq!(load_settings(temp.path()), serde_json::Value::Null);
	}
}
