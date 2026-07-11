import { setTheme } from '@tauri-apps/api/app';

/**
 * Theme preference:
 * - 'system' — follow the OS light/dark setting,
 * - 'light' / 'dark' — force the theme regardless of the OS.
 */
export type ThemePreference = 'system' | 'light' | 'dark';

/**
 * Applies the theme preference app-wide via Tauri: forces the webview
 * `prefers-color-scheme` and the native window chrome of every window
 * (including ones created later). 'system' resets to the OS theme.
 */
export async function applyTheme( theme: ThemePreference ): Promise<void>
{
	await setTheme( ( theme === 'system' ) ? null : theme );
}
