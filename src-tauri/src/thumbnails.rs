//! Thumbnail generation and the on-disk thumbnail store.
//!
//! Thumbnails are JPEGs (quality 80) with EXIF orientation baked in, sized
//! to `size` px on the longest edge. The cache key is derived from the
//! photo's absolute path, size and mtime, so a changed file automatically
//! produces a new key — no explicit invalidation is needed.
//!
//! Phase 1 keeps thumbnails in a per-user temp directory; the persistent
//! app-data cache with settings arrives in Phase 3.

use std::fs;
use std::path::{Path, PathBuf};

use image::DynamicImage;
use sha2::{Digest, Sha256};

use crate::exif::read_photo_metadata;

const JPEG_QUALITY: u8 = 80;

/// Directory where generated thumbnails are stored.
pub fn thumbnails_cache_dir() -> PathBuf {
	std::env::temp_dir().join("logpix-thumbnails")
}

/// Derives the cache file name (without extension) for a photo.
/// The key changes whenever the file's path, size or mtime changes.
pub fn thumbnail_cache_key(
	absolute_path: &str,
	file_size_bytes: u64,
	file_modified_ms: i64,
) -> String {
	let mut hasher = Sha256::new();
	hasher.update(absolute_path.as_bytes());
	hasher.update(b"|");
	hasher.update(file_size_bytes.to_le_bytes());
	hasher.update(b"|");
	hasher.update(file_modified_ms.to_le_bytes());
	let digest = hasher.finalize();
	digest.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// Returns the path of the cached thumbnail for `photo_path` at `size`,
/// generating it first when missing.
pub fn get_or_create_thumbnail(
	cache_dir: &Path,
	photo_path: &Path,
	size: u32,
) -> Result<PathBuf, String> {
	let metadata = fs::metadata(photo_path)
		.map_err(|error| format!("Cannot read {}: {error}", photo_path.display()))?;
	let modified_ms = metadata
		.modified()
		.ok()
		.and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
		.map(|duration| duration.as_millis() as i64)
		.unwrap_or(0);
	let key = thumbnail_cache_key(
		&photo_path.display().to_string(),
		metadata.len(),
		modified_ms,
	);

	let size_dir = cache_dir.join(size.to_string());
	let target = size_dir.join(format!("{key}.jpg"));
	if target.is_file() {
		return Ok(target);
	}

	fs::create_dir_all(&size_dir)
		.map_err(|error| format!("Cannot create thumbnail directory: {error}"))?;

	let decoded = image::open(photo_path)
		.map_err(|error| format!("Cannot decode {}: {error}", photo_path.display()))?;
	let orientation = read_photo_metadata(photo_path).orientation;
	let oriented = apply_orientation(decoded, orientation);
	let thumbnail = oriented.thumbnail(size, size);

	// Write to a unique temp file first so concurrent requests for the same
	// photo never observe a half-written thumbnail.
	let temp_path = size_dir.join(format!("{key}.{}.tmp", std::process::id()));
	let result = write_jpeg(&thumbnail, &temp_path);
	if let Err(error) = result {
		let _ = fs::remove_file(&temp_path);
		return Err(error);
	}
	if let Err(error) = fs::rename(&temp_path, &target) {
		let _ = fs::remove_file(&temp_path);
		if !target.is_file() {
			return Err(format!("Cannot store thumbnail: {error}"));
		}
	}
	Ok(target)
}

fn write_jpeg(image: &DynamicImage, path: &Path) -> Result<(), String> {
	let file =
		fs::File::create(path).map_err(|error| format!("Cannot create thumbnail: {error}"))?;
	let mut writer = std::io::BufWriter::new(file);
	let encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut writer, JPEG_QUALITY);
	image
		.to_rgb8()
		.write_with_encoder(encoder)
		.map_err(|error| format!("Cannot encode thumbnail: {error}"))
}

/// Applies an EXIF orientation (1..=8) so the pixels match the intended view.
fn apply_orientation(image: DynamicImage, orientation: u32) -> DynamicImage {
	match orientation {
		2 => image.fliph(),
		3 => image.rotate180(),
		4 => image.flipv(),
		5 => image.rotate90().fliph(),
		6 => image.rotate90(),
		7 => image.rotate270().fliph(),
		8 => image.rotate270(),
		_ => image,
	}
}

#[cfg(test)]
mod tests {
	use super::*;

	#[test]
	fn cache_key_is_stable_and_sensitive_to_inputs() {
		let base = thumbnail_cache_key("/photos/a.jpg", 1000, 1700000000000);
		assert_eq!(
			base,
			thumbnail_cache_key("/photos/a.jpg", 1000, 1700000000000)
		);
		assert_eq!(base.len(), 64);
		assert!(base.chars().all(|letter| letter.is_ascii_hexdigit()));
		assert_ne!(
			base,
			thumbnail_cache_key("/photos/b.jpg", 1000, 1700000000000)
		);
		assert_ne!(
			base,
			thumbnail_cache_key("/photos/a.jpg", 1001, 1700000000000)
		);
		assert_ne!(
			base,
			thumbnail_cache_key("/photos/a.jpg", 1000, 1700000000001)
		);
	}

	#[test]
	fn generates_and_reuses_thumbnails() {
		let temp = tempfile::tempdir().expect("tempdir");
		let photo_path = temp.path().join("photo.jpg");
		let source = image::DynamicImage::new_rgb8(64, 32);
		source
			.save_with_format(&photo_path, image::ImageFormat::Jpeg)
			.expect("save fixture");

		let cache_dir = temp.path().join("cache");
		let first = get_or_create_thumbnail(&cache_dir, &photo_path, 16).expect("thumbnail");
		assert!(first.is_file());
		let (width, height) = image::image_dimensions(&first).expect("dimensions");
		assert_eq!(width, 16);
		assert_eq!(height, 8);

		let second = get_or_create_thumbnail(&cache_dir, &photo_path, 16).expect("thumbnail");
		assert_eq!(first, second);
	}

	#[test]
	fn fails_gracefully_on_undecodable_files() {
		let temp = tempfile::tempdir().expect("tempdir");
		let photo_path = temp.path().join("broken.jpg");
		fs::write(&photo_path, b"not a jpeg").expect("write");
		let result = get_or_create_thumbnail(&temp.path().join("cache"), &photo_path, 16);
		assert!(result.is_err());
	}
}
