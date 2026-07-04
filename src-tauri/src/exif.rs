//! EXIF field extraction and normalization for photo files.
//!
//! Capture times are treated as naive wall-clock values exactly as written
//! in EXIF — no timezone conversion is ever applied (see the data model
//! description in `docs/ARCHITECTURE.md`).

use std::fs::File;
use std::io::BufReader;
use std::path::Path;

use exif::{Exif, In, Reader, Tag, Value};

/// GPS coordinates read from EXIF, already normalized
/// (hemisphere signs applied, invalid values rejected).
#[derive(Debug, Clone, Copy)]
pub struct GpsCoordinates {
	pub latitude: f64,
	pub longitude: f64,
	pub altitude: Option<f64>,
}

/// Metadata extracted from a photo's EXIF block.
#[derive(Debug, Clone)]
pub struct PhotoMetadata {
	/// Naive wall-clock capture time ('YYYY-MM-DDTHH:mm:ss').
	/// `None` when the file carries no usable EXIF date.
	pub captured_wall_clock: Option<String>,
	pub location: Option<GpsCoordinates>,
	/// EXIF orientation (1..=8); 1 when missing or invalid.
	pub orientation: u32,
	/// Pixel dimensions with orientation applied (5..=8 swap width/height),
	/// so they match what the user sees.
	pub width: Option<u32>,
	pub height: Option<u32>,
	pub camera_make: Option<String>,
	pub camera_model: Option<String>,
}

impl Default for PhotoMetadata {
	fn default() -> Self {
		Self {
			captured_wall_clock: None,
			location: None,
			orientation: 1,
			width: None,
			height: None,
			camera_make: None,
			camera_model: None,
		}
	}
}

/// Reads and extracts EXIF metadata from a photo file.
///
/// Never fails hard: unreadable files or corrupt EXIF blocks simply
/// produce an empty `PhotoMetadata` (the caller falls back to file
/// attributes).
pub fn read_photo_metadata(path: &Path) -> PhotoMetadata {
	let Ok(file) = File::open(path) else {
		return PhotoMetadata::default();
	};
	let mut reader = BufReader::new(file);
	match Reader::new().read_from_container(&mut reader) {
		Ok(exif) => extract_photo_metadata(&exif),
		Err(_) => PhotoMetadata::default(),
	}
}

/// Extracts the fields logpix cares about from a parsed EXIF block.
pub fn extract_photo_metadata(exif: &Exif) -> PhotoMetadata {
	let orientation = exif
		.get_field(Tag::Orientation, In::PRIMARY)
		.and_then(|field| field.value.get_uint(0))
		.filter(|value| (1u32..=8u32).contains(value))
		.unwrap_or(1);

	let captured_wall_clock = ascii_field(exif, Tag::DateTimeOriginal)
		.or_else(|| ascii_field(exif, Tag::DateTimeDigitized))
		.and_then(|raw| normalize_exif_datetime(&raw));

	let mut width = uint_field(exif, Tag::PixelXDimension);
	let mut height = uint_field(exif, Tag::PixelYDimension);
	if (5..=8).contains(&orientation) {
		std::mem::swap(&mut width, &mut height);
	}

	let latitude = gps_coordinate(exif, Tag::GPSLatitude, Tag::GPSLatitudeRef, 'S');
	let longitude = gps_coordinate(exif, Tag::GPSLongitude, Tag::GPSLongitudeRef, 'W');
	let location = match (latitude, longitude) {
		(Some(latitude), Some(longitude)) => {
			normalize_gps(latitude, longitude).map(|(latitude, longitude)| GpsCoordinates {
				latitude,
				longitude,
				altitude: gps_altitude(exif),
			})
		}
		_ => None,
	};

	PhotoMetadata {
		captured_wall_clock,
		location,
		orientation,
		width,
		height,
		camera_make: ascii_field(exif, Tag::Make),
		camera_model: ascii_field(exif, Tag::Model),
	}
}

/// Normalizes an EXIF datetime string ('YYYY:MM:DD HH:MM:SS', tolerating
/// '-' date separators and a 'T' time separator) into the app-wide
/// 'YYYY-MM-DDTHH:mm:ss' form. Returns `None` for malformed or impossible
/// values, including the common all-zero placeholder.
pub(crate) fn normalize_exif_datetime(raw: &str) -> Option<String> {
	let trimmed = raw.trim_matches(char::from(0)).trim();
	if trimmed.len() < 19 || !trimmed.is_char_boundary(19) {
		return None;
	}
	let bytes = trimmed[..19].as_bytes();

	let digits = |range: std::ops::Range<usize>| -> Option<u32> {
		let mut value: u32 = 0;
		for index in range {
			let byte = bytes[index];
			if !byte.is_ascii_digit() {
				return None;
			}
			value = value * 10 + u32::from(byte - b'0');
		}
		Some(value)
	};

	let date_separator_ok = |index: usize| bytes[index] == b':' || bytes[index] == b'-';
	if !date_separator_ok(4) || !date_separator_ok(7) {
		return None;
	}
	if bytes[10] != b' ' && bytes[10] != b'T' {
		return None;
	}
	if bytes[13] != b':' || bytes[16] != b':' {
		return None;
	}

	let year = digits(0..4)?;
	let month = digits(5..7)?;
	let day = digits(8..10)?;
	let hours = digits(11..13)?;
	let minutes = digits(14..16)?;
	let seconds = digits(17..19)?;

	let plausible = year >= 1
		&& (1..=12).contains(&month)
		&& (1..=31).contains(&day)
		&& hours <= 23
		&& minutes <= 59
		&& seconds <= 60;
	if !plausible {
		return None;
	}

	Some(format!(
		"{year:04}-{month:02}-{day:02}T{hours:02}:{minutes:02}:{seconds:02}"
	))
}

/// Validates a coordinate pair. Exactly `(0, 0)` is treated as missing
/// (a common camera firmware bug), as are non-finite and out-of-range values.
pub(crate) fn normalize_gps(latitude: f64, longitude: f64) -> Option<(f64, f64)> {
	if !latitude.is_finite() || !longitude.is_finite() {
		return None;
	}
	if latitude == 0.0 && longitude == 0.0 {
		return None;
	}
	if latitude.abs() > 90.0 || longitude.abs() > 180.0 {
		return None;
	}
	Some((latitude, longitude))
}

fn ascii_field(exif: &Exif, tag: Tag) -> Option<String> {
	let field = exif.get_field(tag, In::PRIMARY)?;
	if let Value::Ascii(ref lines) = field.value {
		let first = lines.first()?;
		let text = String::from_utf8_lossy(first);
		let cleaned = text.trim_matches(char::from(0)).trim();
		if cleaned.is_empty() {
			return None;
		}
		return Some(cleaned.to_string());
	}
	None
}

fn uint_field(exif: &Exif, tag: Tag) -> Option<u32> {
	exif.get_field(tag, In::PRIMARY)
		.and_then(|field| field.value.get_uint(0))
		.filter(|value| *value > 0)
}

/// Converts a degrees/minutes/seconds rational triple into decimal degrees.
fn dms_to_decimal(value: &Value) -> Option<f64> {
	if let Value::Rational(ref parts) = *value {
		let degrees = parts.first()?.to_f64();
		let minutes = parts.get(1).map(|part| part.to_f64()).unwrap_or(0.0);
		let seconds = parts.get(2).map(|part| part.to_f64()).unwrap_or(0.0);
		let decimal = degrees + minutes / 60.0 + seconds / 3600.0;
		return decimal.is_finite().then_some(decimal);
	}
	None
}

fn gps_coordinate(exif: &Exif, value_tag: Tag, ref_tag: Tag, negative_ref: char) -> Option<f64> {
	let field = exif.get_field(value_tag, In::PRIMARY)?;
	let magnitude = dms_to_decimal(&field.value)?;
	let reference = ascii_field(exif, ref_tag).unwrap_or_default();
	let is_negative = reference
		.chars()
		.next()
		.is_some_and(|letter| letter.eq_ignore_ascii_case(&negative_ref));
	Some(if is_negative { -magnitude } else { magnitude })
}

fn gps_altitude(exif: &Exif) -> Option<f64> {
	let field = exif.get_field(Tag::GPSAltitude, In::PRIMARY)?;
	let magnitude = match field.value {
		Value::Rational(ref parts) => parts.first()?.to_f64(),
		_ => return None,
	};
	if !magnitude.is_finite() {
		return None;
	}
	let below_sea_level = exif
		.get_field(Tag::GPSAltitudeRef, In::PRIMARY)
		.and_then(|field| field.value.get_uint(0))
		== Some(1);
	Some(if below_sea_level {
		-magnitude
	} else {
		magnitude
	})
}

#[cfg(test)]
mod tests {
	use super::*;

	// --- Minimal TIFF/EXIF fixture builder -------------------------------
	//
	// Builds a little-endian TIFF buffer with IFD0, an Exif sub-IFD and a
	// GPS sub-IFD, which `exif::Reader::read_raw` parses like a real file's
	// EXIF block. This keeps fixtures deterministic and in-code.

	struct TiffEntry {
		tag: u16,
		value_type: u16,
		count: u32,
		payload: Vec<u8>,
	}

	fn ascii_entry(tag: u16, text: &str) -> TiffEntry {
		let mut payload = text.as_bytes().to_vec();
		payload.push(0);
		TiffEntry {
			tag,
			value_type: 2,
			count: payload.len() as u32,
			payload,
		}
	}

	fn short_entry(tag: u16, value: u16) -> TiffEntry {
		TiffEntry {
			tag,
			value_type: 3,
			count: 1,
			payload: value.to_le_bytes().to_vec(),
		}
	}

	fn long_entry(tag: u16, value: u32) -> TiffEntry {
		TiffEntry {
			tag,
			value_type: 4,
			count: 1,
			payload: value.to_le_bytes().to_vec(),
		}
	}

	fn byte_entry(tag: u16, value: u8) -> TiffEntry {
		TiffEntry {
			tag,
			value_type: 1,
			count: 1,
			payload: vec![value],
		}
	}

	fn rational_entry(tag: u16, parts: &[(u32, u32)]) -> TiffEntry {
		let mut payload = Vec::new();
		for (numerator, denominator) in parts {
			payload.extend_from_slice(&numerator.to_le_bytes());
			payload.extend_from_slice(&denominator.to_le_bytes());
		}
		TiffEntry {
			tag,
			value_type: 5,
			count: parts.len() as u32,
			payload,
		}
	}

	fn ifd_size(entry_count: usize) -> u32 {
		(2 + 12 * entry_count + 4) as u32
	}

	fn build_tiff(
		mut ifd0: Vec<TiffEntry>,
		exif_ifd: Vec<TiffEntry>,
		gps_ifd: Vec<TiffEntry>,
	) -> Vec<u8> {
		let ifd0_count =
			ifd0.len() + usize::from(!exif_ifd.is_empty()) + usize::from(!gps_ifd.is_empty());
		let exif_offset = 8 + ifd_size(ifd0_count);
		let exif_size = if exif_ifd.is_empty() {
			0
		} else {
			ifd_size(exif_ifd.len())
		};
		let gps_offset = exif_offset + exif_size;
		let gps_size = if gps_ifd.is_empty() {
			0
		} else {
			ifd_size(gps_ifd.len())
		};

		if !exif_ifd.is_empty() {
			// 0x8769 = Exif IFD pointer
			ifd0.push(long_entry(0x8769, exif_offset));
		}
		if !gps_ifd.is_empty() {
			// 0x8825 = GPS IFD pointer
			ifd0.push(long_entry(0x8825, gps_offset));
		}

		let mut buffer = vec![0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0];
		let mut data_area: Vec<u8> = Vec::new();
		let mut data_offset = gps_offset + gps_size;

		let mut write_ifd = |buffer: &mut Vec<u8>, mut entries: Vec<TiffEntry>| {
			entries.sort_by_key(|entry| entry.tag);
			buffer.extend_from_slice(&(entries.len() as u16).to_le_bytes());
			for entry in entries {
				buffer.extend_from_slice(&entry.tag.to_le_bytes());
				buffer.extend_from_slice(&entry.value_type.to_le_bytes());
				buffer.extend_from_slice(&entry.count.to_le_bytes());
				if entry.payload.len() <= 4 {
					let mut inline = entry.payload.clone();
					inline.resize(4, 0);
					buffer.extend_from_slice(&inline);
				} else {
					buffer.extend_from_slice(&data_offset.to_le_bytes());
					data_area.extend_from_slice(&entry.payload);
					data_offset += entry.payload.len() as u32;
					if entry.payload.len() % 2 == 1 {
						data_area.push(0);
						data_offset += 1;
					}
				}
			}
			buffer.extend_from_slice(&[0, 0, 0, 0]);
		};

		write_ifd(&mut buffer, ifd0);
		if !exif_ifd.is_empty() {
			write_ifd(&mut buffer, exif_ifd);
		}
		if !gps_ifd.is_empty() {
			write_ifd(&mut buffer, gps_ifd);
		}
		buffer.extend_from_slice(&data_area);
		buffer
	}

	fn parse(ifd0: Vec<TiffEntry>, exif_ifd: Vec<TiffEntry>, gps_ifd: Vec<TiffEntry>) -> Exif {
		Reader::new()
			.read_raw(build_tiff(ifd0, exif_ifd, gps_ifd))
			.expect("fixture EXIF should parse")
	}

	fn zurich_gps() -> Vec<TiffEntry> {
		vec![
			ascii_entry(0x0001, "N"),
			rational_entry(0x0002, &[(47, 1), (22, 1), (3684, 100)]),
			ascii_entry(0x0003, "E"),
			rational_entry(0x0004, &[(8, 1), (32, 1), (3012, 100)]),
			byte_entry(0x0005, 0),
			rational_entry(0x0006, &[(4085, 10)]),
		]
	}

	#[test]
	fn extracts_full_metadata() {
		let exif = parse(
			vec![
				ascii_entry(0x010f, "TestMake"),
				ascii_entry(0x0110, "TestCam X100"),
				short_entry(0x0112, 6),
			],
			vec![
				ascii_entry(0x9003, "2024:05:14 15:23:41"),
				long_entry(0xa002, 4000),
				long_entry(0xa003, 3000),
			],
			zurich_gps(),
		);
		let metadata = extract_photo_metadata(&exif);

		assert_eq!(
			metadata.captured_wall_clock.as_deref(),
			Some("2024-05-14T15:23:41")
		);
		assert_eq!(metadata.orientation, 6);
		// Orientation 6 is a 90° rotation: reported dimensions are swapped.
		assert_eq!(metadata.width, Some(3000));
		assert_eq!(metadata.height, Some(4000));
		assert_eq!(metadata.camera_make.as_deref(), Some("TestMake"));
		assert_eq!(metadata.camera_model.as_deref(), Some("TestCam X100"));

		let location = metadata.location.expect("location should be present");
		assert!((location.latitude - 47.3769).abs() < 0.0001);
		assert!((location.longitude - 8.5417).abs() < 0.0001);
		assert_eq!(location.altitude, Some(408.5));
	}

	#[test]
	fn treats_zero_zero_gps_as_missing() {
		let exif = parse(
			vec![],
			vec![],
			vec![
				ascii_entry(0x0001, "N"),
				rational_entry(0x0002, &[(0, 1), (0, 1), (0, 1)]),
				ascii_entry(0x0003, "E"),
				rational_entry(0x0004, &[(0, 1), (0, 1), (0, 1)]),
			],
		);
		assert!(extract_photo_metadata(&exif).location.is_none());
	}

	#[test]
	fn applies_south_west_hemisphere_signs() {
		let exif = parse(
			vec![],
			vec![],
			vec![
				ascii_entry(0x0001, "S"),
				rational_entry(0x0002, &[(33, 1), (51, 1), (0, 1)]),
				ascii_entry(0x0003, "W"),
				rational_entry(0x0004, &[(70, 1), (40, 1), (0, 1)]),
			],
		);
		let location = extract_photo_metadata(&exif)
			.location
			.expect("location should be present");
		assert!(location.latitude < 0.0);
		assert!(location.longitude < 0.0);
	}

	#[test]
	fn falls_back_to_date_time_digitized() {
		let exif = parse(
			vec![],
			vec![ascii_entry(0x9004, "2023:01:02 03:04:05")],
			vec![],
		);
		assert_eq!(
			extract_photo_metadata(&exif).captured_wall_clock.as_deref(),
			Some("2023-01-02T03:04:05")
		);
	}

	#[test]
	fn missing_date_yields_none() {
		let exif = parse(vec![ascii_entry(0x010f, "TestMake")], vec![], vec![]);
		assert!(extract_photo_metadata(&exif).captured_wall_clock.is_none());
	}

	#[test]
	fn invalid_orientation_defaults_to_one() {
		let exif = parse(vec![short_entry(0x0112, 42)], vec![], vec![]);
		assert_eq!(extract_photo_metadata(&exif).orientation, 1);
	}

	// --- Pure helpers -----------------------------------------------------

	#[test]
	fn normalizes_standard_exif_datetime() {
		assert_eq!(
			normalize_exif_datetime("2024:05:14 15:23:41").as_deref(),
			Some("2024-05-14T15:23:41")
		);
	}

	#[test]
	fn normalizes_dashed_and_t_separated_datetime() {
		assert_eq!(
			normalize_exif_datetime("2024-05-14T15:23:41").as_deref(),
			Some("2024-05-14T15:23:41")
		);
	}

	#[test]
	fn rejects_placeholder_and_garbage_datetimes() {
		assert_eq!(normalize_exif_datetime("0000:00:00 00:00:00"), None);
		assert_eq!(normalize_exif_datetime("garbage"), None);
		assert_eq!(normalize_exif_datetime(""), None);
		assert_eq!(normalize_exif_datetime("2024:13:14 15:23:41"), None);
		assert_eq!(normalize_exif_datetime("2024:05:14 25:23:41"), None);
	}

	#[test]
	fn rejects_out_of_range_coordinates() {
		assert_eq!(normalize_gps(91.0, 10.0), None);
		assert_eq!(normalize_gps(10.0, 181.0), None);
		assert_eq!(normalize_gps(f64::NAN, 10.0), None);
		assert_eq!(normalize_gps(0.0, 0.0), None);
		assert_eq!(normalize_gps(47.3769, 8.5417), Some((47.3769, 8.5417)));
	}
}
