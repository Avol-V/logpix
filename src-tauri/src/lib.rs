/// Builds and runs the Tauri application.
///
/// Command handlers are registered here as they are added in later phases.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
	tauri::Builder::default()
		.run(tauri::generate_context!())
		.expect("error while running tauri application");
}
