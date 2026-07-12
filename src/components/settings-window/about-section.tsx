import { For, Show, createSignal, onMount } from 'solid-js';
import { getName, getVersion } from '@tauri-apps/api/app';
import { openUrl } from '@tauri-apps/plugin-opener';
import { settingsState, updateSettings } from '../../stores/settings.ts';
import type { UpdateCheckInterval } from '../../types/settings.ts';
import { checkForUpdate } from '../../update-check/check-for-update.ts';
import type { UpdateCheckResult } from '../../update-check/check-for-update.ts';
import styles from './settings-window.module.css';

const REPOSITORY_URL = 'https://github.com/Avol-V/logpix';

const updateCheckIntervalOptions: Array<{ value: UpdateCheckInterval, label: string }> = [
	{
		value: 'never',
		label: 'Never',
	},
	{
		value: 'daily',
		label: 'Daily',
	},
	{
		value: 'weekly',
		label: 'Weekly',
	},
	{
		value: 'monthly',
		label: 'Monthly',
	},
];

/**
 * The About tab of the settings window: application name, version, a
 * link to the GitHub repository (opened in the system browser) and the
 * update-check settings with a manual "Check now" action.
 */
export function AboutSection()
{
	const [ appName, setAppName ] = createSignal( 'logpix' );
	const [ appVersion, setAppVersion ] = createSignal( '' );
	const [ checkPending, setCheckPending ] = createSignal( false );
	const [ checkOutcome, setCheckOutcome ] = createSignal<UpdateCheckResult | 'error' | null>( null );

	onMount( () =>
	{
		getName().then( setAppName ).catch( () => undefined );
		getVersion().then( setAppVersion ).catch( () => undefined );
	} );

	const openExternalUrl = ( event: MouseEvent, url: string ): void =>
	{
		// A plain external href would navigate the webview itself, so
		// the link is routed through the system browser instead.
		event.preventDefault();
		openUrl( url ).catch( ( error ) =>
		{
			console.error( 'Failed to open the link:', error );
		} );
	};

	const handleCheckNow = (): void =>
	{
		setCheckPending( true );
		setCheckOutcome( null );

		checkForUpdate()
			.then( ( result ) =>
			{
				setCheckOutcome( result );
				// A manual check counts: it pushes the next startup
				// check out by the configured interval.
				updateSettings( { updateCheckLastAt: Date.now() } );
			} )
			.catch( ( error ) =>
			{
				console.warn( 'Update check failed:', error );
				setCheckOutcome( 'error' );
			} )
			.finally( () =>
			{
				setCheckPending( false );
			} );
	};

	// The About tab always shows an available update, even for a
	// version skipped in the dialog.
	const availableUpdate = (): { tagName: string, htmlUrl: string } | null =>
	{
		const outcome = checkOutcome();

		return ( ( typeof outcome === 'object' ) && ( outcome !== null ) && ( outcome.status === 'update-available' ) )
			? outcome
			: null;
	};

	const checkStatusMessage = (): string =>
	{
		if ( checkPending() )
		{
			return 'Checking…';
		}

		const outcome = checkOutcome();

		if ( outcome === 'error' )
		{
			return 'Check failed — try again later.';
		}

		switch ( outcome?.status )
		{
			case 'up-to-date':
				return 'You are on the latest version.';

			case 'no-releases':
				return 'No releases published yet.';

			default:
				return '';
		}
	};

	return (
		<section class={styles.section}>
			<p class={styles.aboutName}>{appName()}</p>
			<Show when={appVersion()}>
				<p class={styles.row}>{`Version ${appVersion()}`}</p>
			</Show>
			<p class={styles.row}>
				Cross-platform desktop app for viewing photos tied to their locations on a map.
			</p>
			<p class={styles.row}>
				<a href={REPOSITORY_URL} onClick={( event ) => openExternalUrl( event, REPOSITORY_URL )}>
					GitHub Repository
				</a>
			</p>
			<label class={styles.row}>
				Check for updates
				<select
					class={styles.select}
					value={settingsState.updateCheckInterval}
					onChange={( event ) => updateSettings( {
						updateCheckInterval: event.currentTarget.value as UpdateCheckInterval,
					} )}
				>
					<For each={updateCheckIntervalOptions}>
						{( option ) => <option value={option.value}>{option.label}</option>}
					</For>
				</select>
			</label>
			<p class={styles.row}>
				<button
					type="button"
					class={styles.smallButton}
					disabled={checkPending()}
					onClick={handleCheckNow}
				>
					Check now
				</button>
				<Show
					when={availableUpdate()}
					keyed
					fallback={
						<Show when={checkStatusMessage()}>
							<span class={styles.cacheLabel}>{checkStatusMessage()}</span>
						</Show>
					}
				>
					{( release ) => (
						<a
							href={release.htmlUrl}
							onClick={( event ) => openExternalUrl( event, release.htmlUrl )}
						>
							{`Version ${release.tagName} available — open release page`}
						</a>
					)}
				</Show>
			</p>
		</section>
	);
}
