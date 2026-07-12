import { For, Show, createMemo } from 'solid-js';
import {
	cancelActiveScan,
	libraryState,
	openDirectory,
	openDirectoryPath,
	rescan,
} from '../../stores/library.ts';
import {
	layoutState,
	setLayoutMode,
	setViewerMode,
	togglePaneOrder,
	toggleSplitOrientation,
	viewerMode,
} from '../../stores/layout.ts';
import type { LayoutMode } from '../../stores/layout.ts';
import { currentItemId } from '../../stores/selection.ts';
import { settingsState } from '../../stores/settings.ts';
import { isMacos } from '../../utils/is-macos.ts';
import { openSettingsWindow } from '../../windows/open-settings-window.ts';
import styles from './toolbar.module.css';

const layoutModes: Array<{ mode: LayoutMode, label: string, hint: string }> = [
	{
		mode: 'split',
		label: 'Split',
		hint: 'Photos and map side by side',
	},
	{
		mode: 'photos',
		label: 'Photos',
		hint: 'Photos only (Tab switches to the map)',
	},
	{
		mode: 'map',
		label: 'Map',
		hint: 'Map only (Tab switches to the photos)',
	},
];

/**
 * Application toolbar: directory actions, scan progress and the
 * grid/single view toggle.
 */
export function Toolbar()
{
	let recentDropdown: HTMLDetailsElement | undefined;

	const progressText = createMemo( () =>
	{
		if ( libraryState.scanStatus === 'scanning' )
		{
			const discovered = libraryState.discovered.toLocaleString( 'en-US' );
			const processed = libraryState.processed.toLocaleString( 'en-US' );

			return `${processed} / ${discovered} photos`;
		}

		if ( libraryState.scanStatus === 'done' )
		{
			return `${libraryState.items.length.toLocaleString( 'en-US' )} photos`;
		}

		return '';
	} );

	const openRecent = ( path: string ): void =>
	{
		recentDropdown?.removeAttribute( 'open' );
		void openDirectoryPath( path );
	};

	return (
		<header class={styles.toolbar}>
			<button
				type="button"
				class={styles.button}
				title={`Open a directory of photos (${isMacos() ? '⌘ ' : 'Ctrl+'}O)`}
				onClick={() => void openDirectory()}
			>
				Open Directory…
			</button>

			<Show when={settingsState.recentDirectories.length > 0}>
				<details class={styles.dropdown} ref={recentDropdown}>
					<summary class={styles.button}>Recent ▾</summary>
					<ul class={styles.dropdownList}>
						<For each={settingsState.recentDirectories}>
							{( path ) => (
								<li>
									<button
										type="button"
										class={styles.dropdownItem}
										title={path}
										onClick={() => openRecent( path )}
									>
										{path}
									</button>
								</li>
							)}
						</For>
					</ul>
				</details>
			</Show>

			<button
				type="button"
				class={styles.button}
				disabled={libraryState.rootPath === null || libraryState.scanStatus === 'scanning'}
				title="Scan the current directory again"
				onClick={() => void rescan()}
			>
				Rescan
			</button>

			<Show when={libraryState.scanStatus === 'scanning'}>
				<button
					type="button"
					class={styles.button}
					onClick={() => void cancelActiveScan()}
				>
					Cancel
				</button>
			</Show>

			<span class={styles.rootPath} title={libraryState.rootPath ?? ''}>
				{libraryState.rootPath ?? ''}
			</span>

			<span class={styles.progress}>{progressText()}</span>

			<div class={styles.viewToggle}>
				<For each={layoutModes}>
					{( entry ) => (
						<button
							type="button"
							class={`${styles.button} ${( layoutState.layoutMode === entry.mode ) ? styles.buttonActive : ''}`}
							title={entry.hint}
							onClick={() => setLayoutMode( entry.mode )}
						>
							{entry.label}
						</button>
					)}
				</For>
			</div>

			<Show when={layoutState.layoutMode === 'split'}>
				<button
					type="button"
					class={styles.button}
					title={`Switch to a ${( layoutState.splitOrientation === 'horizontal' ) ? 'vertical' : 'horizontal'} split`}
					onClick={toggleSplitOrientation}
				>
					{( layoutState.splitOrientation === 'horizontal' ) ? '◫' : '⊟'}
				</button>
				<button
					type="button"
					class={styles.button}
					title="Swap the photo and map panes"
					onClick={togglePaneOrder}
				>
					⇄
				</button>
			</Show>

			<div class={styles.viewToggle}>
				<button
					type="button"
					class={`${styles.button} ${( viewerMode() === 'grid' ) ? styles.buttonActive : ''}`}
					title="Thumbnail grid"
					onClick={() => setViewerMode( 'grid' )}
				>
					Grid
				</button>
				<button
					type="button"
					class={`${styles.button} ${( viewerMode() === 'single' ) ? styles.buttonActive : ''}`}
					disabled={currentItemId() === null}
					title="Single photo (Enter)"
					onClick={() => setViewerMode( 'single' )}
				>
					Photo
				</button>
			</div>

			<button
				type="button"
				class={styles.button}
				title={`Settings (${isMacos() ? '⌘ ' : 'Ctrl+'},)`}
				onClick={() => void openSettingsWindow()}
			>
				⚙
			</button>
		</header>
	);
}
