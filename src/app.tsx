import { Show, createEffect, onCleanup, onMount } from 'solid-js';
import { FilterBar } from './components/filter-bar/filter-bar.tsx';
import { MapView } from './components/map-view/map-view.tsx';
import { PhotoGrid } from './components/photo-grid/photo-grid.tsx';
import { PhotoViewer } from './components/photo-viewer/photo-viewer.tsx';
import { ScanErrorsNotice } from './components/scan-errors-notice/scan-errors-notice.tsx';
import { SplitLayout } from './components/split-layout/split-layout.tsx';
import { StatusBar } from './components/status-bar/status-bar.tsx';
import { Toolbar } from './components/toolbar/toolbar.tsx';
import { filteredItems } from './stores/filter.ts';
import { layoutState, setLayoutMode, setSplitRatio, viewerMode } from './stores/layout.ts';
import { currentItemId, selectItem } from './stores/selection.ts';
import { setupAppMenu } from './menu/setup-app-menu.ts';
import { initLibrary, openDirectory } from './stores/library.ts';
import { initSettings, initSettingsSync, settingsLoaded, settingsState } from './stores/settings.ts';
import { runStartupUpdateCheck } from './update-check/run-startup-update-check.ts';
import { applyTheme } from './utils/apply-theme.ts';
import { isEditableTarget } from './utils/is-editable-target.ts';
import { isMacos } from './utils/is-macos.ts';
import { openSettingsWindow } from './windows/open-settings-window.ts';
import styles from './app.module.css';

/**
 * Root application component: toolbar on top, the photo and map panes
 * in the middle (split or single-window layout), status bar at the
 * bottom.
 */
export function App()
{
	onMount( () =>
	{
		void ( async () =>
		{
			await initSettings();
			await initSettingsSync();
			await initLibrary();
			await setupAppMenu();
			runStartupUpdateCheck();
		} )();

		// On macOS the same chords belong to the native menu accelerators;
		// a DOM handler with `preventDefault` would starve them.
		const nativeMenuActive = isMacos();

		const handleKeyDown = ( event: KeyboardEvent ): void =>
		{
			if ( !nativeMenuActive
				&& ( event.metaKey || event.ctrlKey ) && event.key.toLowerCase() === 'o' )
			{
				event.preventDefault();
				void openDirectory();

				return;
			}

			if ( !nativeMenuActive
				&& ( event.metaKey || event.ctrlKey ) && event.key === ',' )
			{
				event.preventDefault();
				void openSettingsWindow();

				return;
			}

			// In single-window mode Tab flips between Photos and Map.
			if ( event.key === 'Tab'
				&& layoutState.layoutMode !== 'split'
				&& !isEditableTarget( event.target ) )
			{
				event.preventDefault();
				setLayoutMode( ( layoutState.layoutMode === 'map' ) ? 'photos' : 'map' );
			}
		};

		window.addEventListener( 'keydown', handleKeyDown );
		onCleanup( () => window.removeEventListener( 'keydown', handleKeyDown ) );
	} );

	// Apply the theme preference app-wide once the settings are loaded
	// and whenever it changes (locally or via a sync from another window).
	createEffect( () =>
	{
		if ( settingsLoaded() )
		{
			void applyTheme( settingsState.theme );
		}
	} );

	// Keep a valid selection: pick the first item when nothing is
	// selected, drop the selection when the filtered list loses it.
	createEffect( () =>
	{
		const items = filteredItems();
		const id = currentItemId();

		if ( id === null )
		{
			if ( items.length > 0 )
			{
				selectItem( items[0]?.id ?? null );
			}

			return;
		}

		if ( items.length === 0 )
		{
			selectItem( null );
		}
	} );

	return (
		<div class={styles.app}>
			<Show when={settingsLoaded()}>
				<Toolbar />
				<FilterBar />
				<ScanErrorsNotice />
				<main class={styles.main}>
					<SplitLayout
						mode={layoutState.layoutMode}
						orientation={layoutState.splitOrientation}
						order={layoutState.paneOrder}
						ratio={layoutState.splitRatio}
						onRatioChange={setSplitRatio}
						photoPane={
							<Show when={viewerMode() === 'single'} fallback={<PhotoGrid />}>
								<PhotoViewer />
							</Show>
						}
						mapPane={<MapView />}
					/>
				</main>
				<StatusBar />
			</Show>
		</div>
	);
}
