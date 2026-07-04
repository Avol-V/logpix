//! Reading overlay files: GPX and KML as text, KMZ unzipped to its KML.
//!
//! XML parsing happens in the webview via the built-in `DOMParser`
//! (see `src/utils/parse-gpx.ts` / `parse-kml.ts`); the core only does
//! filesystem and archive work.

use std::fs;
use std::io::Read;
use std::path::Path;

use serde::Serialize;

/// Overlay file content handed to the frontend parsers.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayFileContent {
	/// `gpx` or `kml` (a KMZ yields `kml`).
	pub kind: String,
	pub xml_text: String,
}

/// Reads a GPX / KML / KMZ overlay file.
pub fn read_overlay_file(path: &Path) -> Result<OverlayFileContent, String> {
	let extension = path
		.extension()
		.and_then(|extension| extension.to_str())
		.map(|extension| extension.to_ascii_lowercase())
		.unwrap_or_default();

	match extension.as_str() {
		"gpx" => Ok(OverlayFileContent {
			kind: "gpx".to_string(),
			xml_text: read_text(path)?,
		}),
		"kml" => Ok(OverlayFileContent {
			kind: "kml".to_string(),
			xml_text: read_text(path)?,
		}),
		"kmz" => Ok(OverlayFileContent {
			kind: "kml".to_string(),
			xml_text: read_kmz(path)?,
		}),
		other => Err(format!("Unsupported overlay file type: .{other}")),
	}
}

fn read_text(path: &Path) -> Result<String, String> {
	let bytes =
		fs::read(path).map_err(|error| format!("Cannot read {}: {error}", path.display()))?;
	Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// A KMZ is a zipped KML; the main document is conventionally `doc.kml`,
/// with any `.kml` entry as the fallback.
fn read_kmz(path: &Path) -> Result<String, String> {
	let file =
		fs::File::open(path).map_err(|error| format!("Cannot read {}: {error}", path.display()))?;
	let mut archive = zip::ZipArchive::new(file)
		.map_err(|error| format!("Cannot open {} as a KMZ archive: {error}", path.display()))?;

	let kml_name = archive
		.file_names()
		.find(|name| name.eq_ignore_ascii_case("doc.kml"))
		.map(str::to_string)
		.or_else(|| {
			archive
				.file_names()
				.find(|name| name.to_ascii_lowercase().ends_with(".kml"))
				.map(str::to_string)
		})
		.ok_or_else(|| format!("{} contains no KML document", path.display()))?;

	let mut entry = archive
		.by_name(&kml_name)
		.map_err(|error| format!("Cannot read {kml_name} from the archive: {error}"))?;
	let mut bytes = Vec::new();
	entry
		.read_to_end(&mut bytes)
		.map_err(|error| format!("Cannot read {kml_name} from the archive: {error}"))?;
	Ok(String::from_utf8_lossy(&bytes).into_owned())
}

#[cfg(test)]
mod tests {
	use super::*;
	use std::io::Write;

	fn write_kmz(path: &Path, entry_name: &str, content: &str) {
		let file = fs::File::create(path).expect("create kmz");
		let mut writer = zip::ZipWriter::new(file);
		writer
			.start_file::<_, ()>(entry_name, zip::write::FileOptions::default())
			.expect("start entry");
		writer.write_all(content.as_bytes()).expect("write entry");
		writer.finish().expect("finish kmz");
	}

	#[test]
	fn reads_gpx_and_kml_as_text() {
		let temp = tempfile::tempdir().expect("tempdir");
		let gpx_path = temp.path().join("route.GPX");
		fs::write(&gpx_path, "<gpx></gpx>").expect("write");

		let gpx = read_overlay_file(&gpx_path).expect("gpx");
		assert_eq!(gpx.kind, "gpx");
		assert_eq!(gpx.xml_text, "<gpx></gpx>");

		let kml_path = temp.path().join("places.kml");
		fs::write(&kml_path, "<kml></kml>").expect("write");

		let kml = read_overlay_file(&kml_path).expect("kml");
		assert_eq!(kml.kind, "kml");
	}

	#[test]
	fn unzips_kmz_to_its_kml_document() {
		let temp = tempfile::tempdir().expect("tempdir");
		let kmz_path = temp.path().join("trip.kmz");
		write_kmz(&kmz_path, "doc.kml", "<kml>kmz content</kml>");

		let result = read_overlay_file(&kmz_path).expect("kmz");
		assert_eq!(result.kind, "kml");
		assert_eq!(result.xml_text, "<kml>kmz content</kml>");
	}

	#[test]
	fn falls_back_to_any_kml_entry_in_a_kmz() {
		let temp = tempfile::tempdir().expect("tempdir");
		let kmz_path = temp.path().join("trip.kmz");
		write_kmz(&kmz_path, "files/other.kml", "<kml>fallback</kml>");

		let result = read_overlay_file(&kmz_path).expect("kmz");
		assert_eq!(result.xml_text, "<kml>fallback</kml>");
	}

	#[test]
	fn rejects_kmz_without_kml_and_unknown_extensions() {
		let temp = tempfile::tempdir().expect("tempdir");
		let kmz_path = temp.path().join("broken.kmz");
		write_kmz(&kmz_path, "readme.txt", "no kml here");
		assert!(read_overlay_file(&kmz_path).is_err());

		let text_path = temp.path().join("notes.txt");
		fs::write(&text_path, "hello").expect("write");
		assert!(read_overlay_file(&text_path).is_err());
	}
}
