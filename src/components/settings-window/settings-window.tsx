import { For, Match, Show, Switch, createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { SETTINGS_SHOW_TAB_EVENT } from '../../constants/settings-show-tab-event.ts';
import { clearMetadataCache } from '../../ipc/clear-metadata-cache.ts';
import { clearThumbnailCache } from '../../ipc/clear-thumbnail-cache.ts';
import { getCacheInfo } from '../../ipc/get-cache-info.ts';
import { settingsState, updateSettings } from '../../stores/settings.ts';
import type { CacheInfo } from '../../types/cache-info.ts';
import { settingsTabIds } from '../../types/settings-tab.ts';
import type { SettingsTab } from '../../types/settings-tab.ts';
import type { LabelLanguageMode } from '../../utils/apply-label-language.ts';
import { applyTheme } from '../../utils/apply-theme.ts';
import { formatBytes } from '../../utils/format-bytes.ts';
import { isSettingsTab } from '../../utils/is-settings-tab.ts';
import { AboutSection } from './about-section.tsx';
import { AppearanceSection } from './appearance-section.tsx';
import styles from './settings-window.module.css';

const settingsTabLabels: Record<SettingsTab, string> = {
	appearance: 'Appearance',
	map: 'Map',
	photos: 'Photos',
	caching: 'Caching',
	about: 'About',
};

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

type SettingsWindowProps = {
	initialTab?: SettingsTab,
};

/**
 * Root component of the native settings window: appearance (theme and
 * layout), map options, photo options, caching controls with usage
 * info and the About tab, split into tabs. Changes are applied to the
 * shared settings store and broadcast to the other windows. The active
 * tab starts at `initialTab` and can be switched from outside via the
 * `settings:show-tab` event (used by the macOS "About logpix" item).
 */
export function SettingsWindow( props: SettingsWindowProps )
{
	const [ activeTab, setActiveTab ] = createSignal<SettingsTab>( props.initialTab ?? 'appearance' );
	const [ cacheInfo, setCacheInfo ] = createSignal<CacheInfo | null>( null );

	// Apply the theme instantly on a change made in this window instead
	// of waiting for the sync round-trip through the main window. The
	// call is app-wide and idempotent, so both windows applying it is
	// harmless. No `settingsLoaded` gate is needed: this window renders
	// only after the settings have been loaded.
	createEffect( () =>
	{
		void applyTheme( settingsState.theme );
	} );

	const refreshCacheInfo = (): void =>
	{
		getCacheInfo()
			.then( setCacheInfo )
			.catch( () => setCacheInfo( null ) );
	};

	const runClear = ( action: Promise<void> ): void =>
	{
		action
			.catch( ( error ) => console.error( 'Cache clearing failed:', error ) )
			.finally( refreshCacheInfo );
	};

	onMount( () =>
	{
		refreshCacheInfo();

		const handleKeyDown = ( event: KeyboardEvent ): void =>
		{
			const closeCombo = ( event.key === 'Escape' )
				|| ( ( event.metaKey || event.ctrlKey ) && event.key.toLowerCase() === 'w' );

			if ( closeCombo )
			{
				event.preventDefault();
				void getCurrentWindow().close();
			}
		};

		window.addEventListener( 'keydown', handleKeyDown );
		onCleanup( () => window.removeEventListener( 'keydown', handleKeyDown ) );

		// Tab switch requests from the other windows (the payload is
		// validated: events are a cross-window boundary).
		const unlistenShowTab = listen<{ tab: unknown }>( SETTINGS_SHOW_TAB_EVENT, ( event ) =>
		{
			if ( isSettingsTab( event.payload.tab ) )
			{
				setActiveTab( event.payload.tab );
			}
		} );

		onCleanup( () => void unlistenShowTab.then( ( unlisten ) => unlisten() ) );
	} );

	return (
		<div class={styles.window}>
			<nav class={styles.tabs} role="tablist">
				<For each={settingsTabIds}>
					{( tabId ) => (
						<button
							type="button"
							role="tab"
							aria-selected={activeTab() === tabId}
							class={`${styles.tab} ${( activeTab() === tabId ) ? styles.tabActive : ''}`}
							onClick={() => setActiveTab( tabId )}
						>
							{settingsTabLabels[tabId]}
						</button>
					)}
				</For>
			</nav>

			<Switch>
				<Match when={activeTab() === 'appearance'}>
					<AppearanceSection />
				</Match>

				<Match when={activeTab() === 'map'}>
					<section class={styles.section}>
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
				</Match>

				<Match when={activeTab() === 'photos'}>
					<section class={styles.section}>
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
				</Match>

				<Match when={activeTab() === 'caching'}>
					<section class={styles.section}>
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
				</Match>

				<Match when={activeTab() === 'about'}>
					<AboutSection />
				</Match>
			</Switch>
		</div>
	);
}
