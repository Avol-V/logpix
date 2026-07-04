//! Data model shared between the Rust core and the frontend.
//!
//! Serialized field names are camelCase to match the TypeScript types
//! in `src/types/`.

use serde::Serialize;

/// Geographic location of a media item.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GeoLocation {
	pub latitude: f64,
	pub longitude: f64,
	#[serde(skip_serializing_if = "Option::is_none")]
	pub altitude: Option<f64>,
	/// `exif` — read from the file; `interpolated` — estimated in the UI layer.
	pub source: &'static str,
}

/// Capture time as naive wall-clock time exactly as written in EXIF.
/// No timezone conversion is ever applied.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapturedAt {
	/// 'YYYY-MM-DDTHH:mm:ss'
	pub wall_clock_iso: String,
	/// `exif` — from EXIF date tags; `file` — from file modification time.
	pub source: &'static str,
}

/// A discovered media file. In v1 the only kind is `photo` (JPEG).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaItem {
	/// Stable identifier: path relative to the opened root.
	pub id: String,
	pub kind: &'static str,
	pub absolute_path: String,
	pub relative_path: String,
	pub file_name: String,
	pub file_size_bytes: u64,
	pub file_modified_ms: i64,
	pub captured_at: CapturedAt,
	#[serde(skip_serializing_if = "Option::is_none")]
	pub location: Option<GeoLocation>,
	#[serde(skip_serializing_if = "Option::is_none")]
	pub width: Option<u32>,
	#[serde(skip_serializing_if = "Option::is_none")]
	pub height: Option<u32>,
	#[serde(skip_serializing_if = "Option::is_none")]
	pub camera_make: Option<String>,
	#[serde(skip_serializing_if = "Option::is_none")]
	pub camera_model: Option<String>,
}

/// A per-file problem encountered during a scan. Never aborts the scan.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanError {
	pub path: String,
	pub message: String,
}
