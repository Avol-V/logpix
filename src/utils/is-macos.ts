import { isTauri } from '@tauri-apps/api/core';
import { platform } from '@tauri-apps/plugin-os';

/**
 * Returns `true` when the app runs on macOS. Used to gate macOS-only
 * behavior (the native app menu). The platform comes from the OS
 * plugin (values injected by the Rust side at webview startup), not
 * from user-agent parsing; outside a Tauri webview (plain-Vite runs,
 * unit tests) it safely reports `false`.
 */
export function isMacos(): boolean
{
	return isTauri() && ( platform() === 'macos' );
}
