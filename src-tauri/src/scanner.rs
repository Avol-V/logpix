//! Recursive photo discovery and parallel EXIF extraction.
//!
//! A scan runs on its own thread: it first walks the directory tree
//! collecting JPEG files (hidden entries are skipped), then parses EXIF in
//! parallel with rayon. Results stream to the frontend as batched events
//! (`scan:items`, throttled `scan:progress`, final `scan:done`) so the UI
//! populates progressively even at 20k-photo scale.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Instant, UNIX_EPOCH};

use rayon::prelude::*;
use serde::Serialize;
use tauri::{AppHandle, Emitter};

use crate::exif::read_photo_metadata;
use crate::model::{CapturedAt, GeoLocation, MediaItem, ScanError};

const ITEMS_BATCH_SIZE: usize = 200;
const PROGRESS_INTERVAL_MS: u128 = 250;

/// Tracks in-flight scans so they can be cancelled by id.
#[derive(Default)]
pub struct ScanRegistry {
	scans: Mutex<HashMap<String, Arc<AtomicBool>>>,
	next_id: AtomicU64,
}

impl ScanRegistry {
	/// Registers a new scan and returns its id and cancellation flag.
	pub fn begin(&self) -> (String, Arc<AtomicBool>) {
		let id = format!("scan-{}", self.next_id.fetch_add(1, Ordering::Relaxed));
		let cancelled = Arc::new(AtomicBool::new(false));
		self.scans
			.lock()
			.expect("scan registry lock poisoned")
			.insert(id.clone(), cancelled.clone());
		(id, cancelled)
	}

	/// Requests cancellation of an in-flight scan. Unknown ids are ignored.
	pub fn cancel(&self, scan_id: &str) {
		if let Some(flag) = self
			.scans
			.lock()
			.expect("scan registry lock poisoned")
			.get(scan_id)
		{
			flag.store(true, Ordering::Relaxed);
		}
	}

	/// Removes a finished scan from the registry.
	pub fn finish(&self, scan_id: &str) {
		self.scans
			.lock()
			.expect("scan registry lock poisoned")
			.remove(scan_id);
	}
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanProgressPayload<'a> {
	scan_id: &'a str,
	discovered: usize,
	processed: usize,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanItemsPayload<'a> {
	scan_id: &'a str,
	items: &'a [MediaItem],
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanDonePayload<'a> {
	scan_id: &'a str,
	total: usize,
	cancelled: bool,
	errors: &'a [ScanError],
}

/// Runs a full scan of `root`, emitting events on `app`.
/// Designed to be called on a dedicated thread (see `commands::scan`).
pub fn run_scan(app: &AppHandle, scan_id: &str, root: &Path, cancelled: &Arc<AtomicBool>) {
	let mut files: Vec<PathBuf> = Vec::new();
	let mut errors: Vec<ScanError> = Vec::new();
	let mut last_progress = Instant::now();

	collect_photo_files(
		root,
		&mut files,
		&mut errors,
		cancelled,
		&mut |discovered| {
			if last_progress.elapsed().as_millis() >= PROGRESS_INTERVAL_MS {
				last_progress = Instant::now();
				emit_progress(app, scan_id, discovered, 0);
			}
		},
	);

	let discovered = files.len();
	emit_progress(app, scan_id, discovered, 0);

	let (sender, receiver) = std::sync::mpsc::channel::<Result<MediaItem, ScanError>>();
	{
		let root = root.to_path_buf();
		let cancelled = cancelled.clone();
		rayon::spawn(move || {
			files.into_par_iter().for_each_with(sender, |sender, file| {
				if cancelled.load(Ordering::Relaxed) {
					return;
				}
				let _ = sender.send(process_file(&root, &file));
			});
		});
	}

	let mut batch: Vec<MediaItem> = Vec::with_capacity(ITEMS_BATCH_SIZE);
	let mut processed = 0;
	let mut total = 0;
	let mut last_progress = Instant::now();

	for result in receiver {
		processed += 1;
		match result {
			Ok(item) => {
				total += 1;
				batch.push(item);
				if batch.len() >= ITEMS_BATCH_SIZE {
					emit_items(app, scan_id, &batch);
					batch.clear();
				}
			}
			Err(error) => errors.push(error),
		}
		if last_progress.elapsed().as_millis() >= PROGRESS_INTERVAL_MS {
			last_progress = Instant::now();
			emit_progress(app, scan_id, discovered, processed);
		}
	}
	if !batch.is_empty() {
		emit_items(app, scan_id, &batch);
	}

	emit_progress(app, scan_id, discovered, processed);
	let done = ScanDonePayload {
		scan_id,
		total,
		cancelled: cancelled.load(Ordering::Relaxed),
		errors: &errors,
	};
	if let Err(error) = app.emit("scan:done", &done) {
		eprintln!("failed to emit scan:done: {error}");
	}
}

fn emit_progress(app: &AppHandle, scan_id: &str, discovered: usize, processed: usize) {
	let payload = ScanProgressPayload {
		scan_id,
		discovered,
		processed,
	};
	if let Err(error) = app.emit("scan:progress", &payload) {
		eprintln!("failed to emit scan:progress: {error}");
	}
}

fn emit_items(app: &AppHandle, scan_id: &str, items: &[MediaItem]) {
	let payload = ScanItemsPayload { scan_id, items };
	if let Err(error) = app.emit("scan:items", &payload) {
		eprintln!("failed to emit scan:items: {error}");
	}
}

/// Recursively collects JPEG files under `directory`.
///
/// Hidden entries (names starting with a dot) and symlinks are skipped;
/// unreadable directories are recorded as scan errors and skipped.
fn collect_photo_files(
	directory: &Path,
	files: &mut Vec<PathBuf>,
	errors: &mut Vec<ScanError>,
	cancelled: &Arc<AtomicBool>,
	on_discovered: &mut dyn FnMut(usize),
) {
	if cancelled.load(Ordering::Relaxed) {
		return;
	}
	let entries = match fs::read_dir(directory) {
		Ok(entries) => entries,
		Err(error) => {
			errors.push(ScanError {
				path: directory.display().to_string(),
				message: format!("Cannot read directory: {error}"),
			});
			return;
		}
	};
	for entry in entries {
		if cancelled.load(Ordering::Relaxed) {
			return;
		}
		let Ok(entry) = entry else {
			continue;
		};
		let name = entry.file_name();
		let name_text = name.to_string_lossy();
		if name_text.starts_with('.') {
			continue;
		}
		let path = entry.path();
		let Ok(file_type) = entry.file_type() else {
			continue;
		};
		if file_type.is_symlink() {
			continue;
		}
		if file_type.is_dir() {
			collect_photo_files(&path, files, errors, cancelled, on_discovered);
		} else if is_photo_file(&name_text) {
			files.push(path);
			on_discovered(files.len());
		}
	}
}

/// Returns `true` for file names logpix treats as photos (v1: JPEG only).
pub(crate) fn is_photo_file(file_name: &str) -> bool {
	let Some((_, extension)) = file_name.rsplit_once('.') else {
		return false;
	};
	extension.eq_ignore_ascii_case("jpg") || extension.eq_ignore_ascii_case("jpeg")
}

/// Reads one photo file into a `MediaItem`, falling back to file attributes
/// when EXIF data is missing or corrupt.
fn process_file(root: &Path, path: &Path) -> Result<MediaItem, ScanError> {
	let file_metadata = fs::metadata(path).map_err(|error| ScanError {
		path: path.display().to_string(),
		message: format!("Cannot read file: {error}"),
	})?;
	let file_size_bytes = file_metadata.len();
	let file_modified_ms = file_metadata
		.modified()
		.ok()
		.and_then(|time| time.duration_since(UNIX_EPOCH).ok())
		.map(|duration| duration.as_millis() as i64)
		.unwrap_or(0);

	let photo = read_photo_metadata(path);

	let captured_at = match photo.captured_wall_clock {
		Some(wall_clock_iso) => CapturedAt {
			wall_clock_iso,
			source: "exif",
		},
		None => CapturedAt {
			wall_clock_iso: wall_clock_from_unix_ms(file_modified_ms),
			source: "file",
		},
	};

	let (mut width, mut height) = (photo.width, photo.height);
	if width.is_none() || height.is_none() {
		if let Ok((pixel_width, pixel_height)) = image::image_dimensions(path) {
			if (5..=8).contains(&photo.orientation) {
				width = Some(pixel_height);
				height = Some(pixel_width);
			} else {
				width = Some(pixel_width);
				height = Some(pixel_height);
			}
		}
	}

	let relative = path.strip_prefix(root).unwrap_or(path);
	let relative_path = relative
		.components()
		.map(|component| component.as_os_str().to_string_lossy())
		.collect::<Vec<_>>()
		.join("/");
	let file_name = path
		.file_name()
		.map(|name| name.to_string_lossy().to_string())
		.unwrap_or_default();

	Ok(MediaItem {
		id: relative_path.clone(),
		kind: "photo",
		absolute_path: path.display().to_string(),
		relative_path,
		file_name,
		file_size_bytes,
		file_modified_ms,
		captured_at,
		location: photo.location.map(|coordinates| GeoLocation {
			latitude: coordinates.latitude,
			longitude: coordinates.longitude,
			altitude: coordinates.altitude,
			source: "exif",
		}),
		width,
		height,
		camera_make: photo.camera_make,
		camera_model: photo.camera_model,
	})
}

/// Formats a unix timestamp (milliseconds) as local naive wall-clock time.
/// Used only as the fallback when a file has no EXIF capture date.
fn wall_clock_from_unix_ms(unix_ms: i64) -> String {
	use chrono::TimeZone;
	match chrono::Local.timestamp_millis_opt(unix_ms) {
		chrono::LocalResult::Single(moment) => moment.format("%Y-%m-%dT%H:%M:%S").to_string(),
		_ => "1970-01-01T00:00:00".to_string(),
	}
}

#[cfg(test)]
mod tests {
	use super::*;

	#[test]
	fn recognizes_jpeg_extensions_case_insensitively() {
		assert!(is_photo_file("photo.jpg"));
		assert!(is_photo_file("photo.JPG"));
		assert!(is_photo_file("photo.jpeg"));
		assert!(is_photo_file("photo.JPEG"));
		assert!(!is_photo_file("photo.png"));
		assert!(!is_photo_file("photo.jpg.txt"));
		assert!(!is_photo_file("photo"));
	}

	#[test]
	fn collects_nested_files_and_skips_hidden_entries() {
		let temp = tempfile::tempdir().expect("tempdir");
		let root = temp.path();
		fs::create_dir_all(root.join("day-1/.thumbs")).expect("mkdir");
		fs::create_dir_all(root.join("day-2")).expect("mkdir");
		fs::write(root.join("day-1/a.jpg"), b"x").expect("write");
		fs::write(root.join("day-1/.thumbs/b.jpg"), b"x").expect("write");
		fs::write(root.join("day-1/.hidden.jpg"), b"x").expect("write");
		fs::write(root.join("day-2/c.JPEG"), b"x").expect("write");
		fs::write(root.join("day-2/notes.txt"), b"x").expect("write");
		fs::write(root.join("top.jpeg"), b"x").expect("write");

		let mut files = Vec::new();
		let mut errors = Vec::new();
		let cancelled = Arc::new(AtomicBool::new(false));
		collect_photo_files(root, &mut files, &mut errors, &cancelled, &mut |_| {});

		let mut names: Vec<String> = files
			.iter()
			.map(|path| {
				path.strip_prefix(root)
					.expect("inside root")
					.to_string_lossy()
					.replace('\\', "/")
			})
			.collect();
		names.sort();
		assert_eq!(names, vec!["day-1/a.jpg", "day-2/c.JPEG", "top.jpeg"]);
		assert!(errors.is_empty());
	}

	#[test]
	fn process_file_falls_back_to_file_time_without_exif() {
		let temp = tempfile::tempdir().expect("tempdir");
		let root = temp.path();
		fs::create_dir_all(root.join("nested")).expect("mkdir");
		let path = root.join("nested/photo.jpg");
		// Not a decodable JPEG: EXIF and dimensions fall back gracefully.
		fs::write(&path, b"not really a jpeg").expect("write");

		let item = process_file(root, &path).expect("item");
		assert_eq!(item.id, "nested/photo.jpg");
		assert_eq!(item.relative_path, "nested/photo.jpg");
		assert_eq!(item.file_name, "photo.jpg");
		assert_eq!(item.kind, "photo");
		assert_eq!(item.captured_at.source, "file");
		assert!(item.location.is_none());
		assert!(item.width.is_none());
	}
}
