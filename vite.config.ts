import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

// Vite is configured for the Tauri workflow:
// - fixed port, because Tauri expects the dev server at a known URL;
// - no clearing of the terminal, so Rust build output stays visible;
// - envPrefix exposes TAURI_ENV_* variables to the frontend code.
export default defineConfig( {
	root: 'src',
	plugins: [ solid() ],
	clearScreen: false,
	server: {
		port: 1420,
		strictPort: true,
	},
	envPrefix: [ 'VITE_', 'TAURI_ENV_' ],
	build: {
		// The lowest common denominator of Tauri v2 webviews
		// (WebView2 on Windows, WKWebView on macOS, WebKitGTK on Linux).
		target: [ 'es2022', 'chrome105', 'safari15' ],
		outDir: '../dist',
		emptyOutDir: true,
		// Everything ships inside the app bundle; code-splitting brings
		// nothing, and maplibre-gl alone exceeds the default limit.
		chunkSizeWarningLimit: 1500,
		// Two HTML entries: the main window and the native settings
		// window. Paths resolve from the config file, not from `root`.
		rollupOptions: {
			input: {
				index: fileURLToPath( new URL( './src/index.html', import.meta.url ) ),
				settings: fileURLToPath( new URL( './src/settings.html', import.meta.url ) ),
			},
		},
	},
} );
