//! Command copying a photo's pixels to the system clipboard.

use tauri::AppHandle;
use tauri_plugin_clipboard_manager::ClipboardExt;

use crate::exif::read_photo_metadata;
use crate::thumbnails::apply_orientation;

/// Copies the photo at `path` to the system clipboard as an RGBA bitmap
/// with the EXIF orientation baked in. Decoding and the clipboard write
/// run on a blocking thread; the pixels never travel through IPC.
#[tauri::command]
pub async fn copy_image_to_clipboard(app: AppHandle, path: String) -> Result<(), String> {
	tauri::async_runtime::spawn_blocking(move || {
		let photo_path = std::path::Path::new(&path);
		let decoded = image::open(photo_path)
			.map_err(|error| format!("Cannot decode {}: {error}", photo_path.display()))?;
		let orientation = read_photo_metadata(photo_path).orientation;
		let rgba = apply_orientation(decoded, orientation).into_rgba8();
		let (width, height) = (rgba.width(), rgba.height());
		let clipboard_image = tauri::image::Image::new_owned(rgba.into_raw(), width, height);
		app.clipboard()
			.write_image(&clipboard_image)
			.map_err(|error| format!("Cannot write the image to the clipboard: {error}"))
	})
	.await
	.map_err(|error| format!("Clipboard task failed: {error}"))?
}
