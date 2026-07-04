import { For, Show, createEffect, createSignal } from 'solid-js';
import { clearMetadataCache } from '../../ipc/clear-metadata-cache.ts';
import { clearThumbnailCache } from '../../ipc/clear-thumbnail-cache.ts';
import { getCacheInfo } from '../../ipc/get-cache-info.ts';
import { settingsState, updateSettings } from '../../stores/settings.ts';
import type { CacheInfo } from '../../types/cache-info.ts';
import type { LabelLanguageMode } from '../../utils/apply-label-language.ts';
import { formatBytes } from '../../utils/format-bytes.ts';
import styles from './settings-dialog.module.css';

const [ dialogOpen, setDialogOpen ] = createSignal( false );

/**
 * Opens the settings dialog (toolbar gear button, Ctrl/Cmd+,).
 */
export function openSettingsDialog(): void
{
	setDialogOpen( true );
}

/**
 * Closes the settings dialog.
 */
export function closeSettingsDialog(): void
{
	setDialogOpen( false );
}

/**
 * Whether the settings dialog is currently open — global shortcut
 * handlers check this to stay quiet while the dialog has the keyboard.
 */
export function isSettingsDialogOpen(): boolean
{
	return dialogOpen();
}

const labelLanguageModes: Array<{ value: LabelLanguageMode, label: string }> = [
	{
		value: 'local',
		label: 'Local names',
	},
	{
		value: 'latin',
		label: 'Latin names',
	},
	{
		value: 'latin-local',
		label: 'Latin + local names',
	},
];

/**
 * The modal settings dialog: caching controls with usage info,
 * map options and photo options.
 */
export function SettingsDialog()
{
	const [ cacheInfo, setCacheInfo ] = createSignal<CacheInfo | null>( null );

	const refreshCacheInfo = (): void =>
	{
		getCacheInfo()
			.then( setCacheInfo )
			.catch( () => setCacheInfo( null ) );
	};

	createEffect( () =>
	{
		if ( dialogOpen() )
		{
			refreshCacheInfo();
		}
	} );

	const runClear = ( action: Promise<void> ): void =>
	{
		action
			.catch( ( error ) => console.error( 'Cache clearing failed:', error ) )
			.finally( refreshCacheInfo );
	};

	const handleBackdropClick = ( event: MouseEvent ): void =>
	{
		if ( event.target === event.currentTarget )
		{
			closeSettingsDialog();
		}
	};

	const handleKeyDown = ( event: KeyboardEvent ): void =>
	{
		if ( event.key === 'Escape' )
		{
			event.preventDefault();
			closeSettingsDialog();
		}
	};

	return (
		<Show when={dialogOpen()}>
			<div class={styles.backdrop} onClick={handleBackdropClick} onKeyDown={handleKeyDown}>
				<div class={styles.dialog} role="dialog" aria-label="Settings">
					<header class={styles.header}>
						<h2 class={styles.title}>Settings</h2>
						<button
							type="button"
							class={styles.closeButton}
							title="Close (Esc)"
							onClick={closeSettingsDialog}
						>
							✕
						</button>
					</header>

					<section class={styles.section}>
						<h3 class={styles.sectionTitle}>Caching</h3>
						<label class={styles.row}>
							<input
								type="checkbox"
								checked={settingsState.metadataCacheEnabled}
								onChange={( event ) =>
									updateSettings( { metadataCacheEnabled: event.currentTarget.checked } )}
							/>
							Metadata cache (skip re-reading EXIF on the next open)
						</label>
						<label class={styles.row}>
							<input
								type="checkbox"
								checked={settingsState.thumbnailCacheEnabled}
								onChange={( event ) =>
									updateSettings( { thumbnailCacheEnabled: event.currentTarget.checked } )}
							/>
							Thumbnail cache on disk
						</label>

						<Show when={cacheInfo()}>
							{( info ) => (
								<div class={styles.cacheInfo}>
									<div class={styles.row}>
										<span class={styles.cacheLabel}>
											{`Metadata: ${formatBytes( info().metadataBytes )}`}
										</span>
										<button
											type="button"
											class={styles.smallButton}
											disabled={info().metadataBytes === 0}
											onClick={() => runClear( clearMetadataCache() )}
										>
											Clear all
										</button>
										<span class={styles.cacheLabel}>
											{`Thumbnails: ${formatBytes( info().thumbnailBytes )}`}
										</span>
										<button
											type="button"
											class={styles.smallButton}
											disabled={info().thumbnailBytes === 0}
											onClick={() => runClear( clearThumbnailCache() )}
										>
											Clear all
										</button>
									</div>
									<Show when={info().roots.length > 0}>
										<ul class={styles.rootList}>
											<For each={info().roots}>
												{( root ) => (
													<li class={styles.rootRow}>
														<span class={styles.rootPath} title={root.rootPath}>
															{root.rootPath}
														</span>
														<span class={styles.cacheLabel}>
															{formatBytes( root.metadataBytes + root.thumbnailBytes )}
														</span>
														<button
															type="button"
															class={styles.smallButton}
															title="Clear caches for this directory"
															onClick={() => runClear( Promise.all( [
																clearMetadataCache( root.rootPath ),
																clearThumbnailCache( root.rootPath ),
															] ).then( () => undefined ) )}
														>
															Clear
														</button>
													</li>
												)}
											</For>
										</ul>
									</Show>
								</div>
							)}
						</Show>
					</section>

					<section class={styles.section}>
						<h3 class={styles.sectionTitle}>Map</h3>
						<label class={styles.row}>
							Label language
							<select
								class={styles.select}
								value={settingsState.labelLanguageMode}
								onChange={( event ) => updateSettings( {
									labelLanguageMode: event.currentTarget.value as LabelLanguageMode,
								} )}
							>
								<For each={labelLanguageModes}>
									{( mode ) => <option value={mode.value}>{mode.label}</option>}
								</For>
							</select>
						</label>
						<label class={styles.row}>
							<input
								type="checkbox"
								checked={settingsState.markerThumbnails}
								onChange={( event ) =>
									updateSettings( { markerThumbnails: event.currentTarget.checked } )}
							/>
							Thumbnails on markers (heavier; capped at ~120 visible)
						</label>
						<label class={styles.row}>
							<input
								type="checkbox"
								checked={settingsState.connectingLine}
								onChange={( event ) =>
									updateSettings( { connectingLine: event.currentTarget.checked } )}
							/>
							Connecting line between photos (shooting order)
						</label>
					</section>

					<section class={styles.section}>
						<h3 class={styles.sectionTitle}>Photos</h3>
						<label class={styles.row}>
							<input
								type="checkbox"
								checked={settingsState.interpolateLocations}
								onChange={( event ) =>
									updateSettings( { interpolateLocations: event.currentTarget.checked } )}
							/>
							Estimate missing photo locations (interpolate between neighbors by time)
						</label>
					</section>
				</div>
			</div>
		</Show>
	);
}
