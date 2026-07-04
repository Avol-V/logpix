import { Show, createEffect, onCleanup, onMount } from 'solid-js';
import { PhotoGrid } from './components/photo-grid/photo-grid.tsx';
import { PhotoViewer } from './components/photo-viewer/photo-viewer.tsx';
import { ScanErrorsNotice } from './components/scan-errors-notice/scan-errors-notice.tsx';
import { StatusBar } from './components/status-bar/status-bar.tsx';
import { Toolbar } from './components/toolbar/toolbar.tsx';
import { filteredItems } from './stores/filter.ts';
import { viewerMode } from './stores/layout.ts';
import { currentItemId, selectItem } from './stores/selection.ts';
import { initLibrary, openDirectory } from './stores/library.ts';
import styles from './app.module.css';

/**
 * Root application component: toolbar on top, the photo window in the
 * middle (grid or single view), status bar at the bottom.
 *
 * Phase 2 adds the map pane and the split layout here.
 */
export function App()
{
	onMount( () =>
	{
		void initLibrary();

		const handleKeyDown = ( event: KeyboardEvent ): void =>
		{
			if ( ( event.metaKey || event.ctrlKey ) && event.key.toLowerCase() === 'o' )
			{
				event.preventDefault();
				void openDirectory();
			}
		};

		window.addEventListener( 'keydown', handleKeyDown );
		onCleanup( () => window.removeEventListener( 'keydown', handleKeyDown ) );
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
			<Toolbar />
			<ScanErrorsNotice />
			<main class={styles.main}>
				<Show when={viewerMode() === 'single'} fallback={<PhotoGrid />}>
					<PhotoViewer />
				</Show>
			</main>
			<StatusBar />
		</div>
	);
}
