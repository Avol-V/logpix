import { Show, createSignal, onMount } from 'solid-js';
import { getName, getVersion } from '@tauri-apps/api/app';
import { openUrl } from '@tauri-apps/plugin-opener';
import styles from './settings-window.module.css';

const REPOSITORY_URL = 'https://github.com/Avol-V/logpix';

/**
 * The About tab of the settings window: application name, version and
 * a link to the GitHub repository (opened in the system browser).
 */
export function AboutSection()
{
	const [ appName, setAppName ] = createSignal( 'logpix' );
	const [ appVersion, setAppVersion ] = createSignal( '' );

	onMount( () =>
	{
		getName().then( setAppName ).catch( () => undefined );
		getVersion().then( setAppVersion ).catch( () => undefined );
	} );

	const openRepository = ( event: MouseEvent ): void =>
	{
		// A plain external href would navigate the webview itself, so
		// the link is routed through the system browser instead.
		event.preventDefault();
		openUrl( REPOSITORY_URL ).catch( ( error ) =>
		{
			console.error( 'Failed to open the repository link:', error );
		} );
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
				<a href={REPOSITORY_URL} onClick={openRepository}>
					GitHub Repository
				</a>
			</p>
		</section>
	);
}
