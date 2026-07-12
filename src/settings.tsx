import { render } from 'solid-js/web';
import { SettingsWindow } from './components/settings-window/settings-window.tsx';
import { initSettings, initSettingsSync, requestSettingsFromOtherWindows } from './stores/settings.ts';
import { isSettingsTab } from './utils/is-settings-tab.ts';
import './styles/global.css';

const root = document.getElementById( 'root' );

if ( !root )
{
	throw new Error( 'Root element "#root" not found in settings.html' );
}

// A fresh window can be asked to open on a specific tab (e.g. the
// macOS "About logpix" menu item) via the `tab` query parameter.
const requestedTab = new URLSearchParams( window.location.search ).get( 'tab' );
const initialTab = isSettingsTab( requestedTab ) ? requestedTab : undefined;

// Load the persisted settings first, then ask the other windows for
// their live state — it is fresher than the disk file while the main
// window's save debounce is pending. The answer arrives as a normal
// `settings:sync` broadcast and updates the store reactively.
void ( async () =>
{
	await initSettings();
	await initSettingsSync();
	await requestSettingsFromOtherWindows();

	render( () => <SettingsWindow initialTab={initialTab} />, root );
} )();
