import { ask } from '@tauri-apps/plugin-dialog';
import { openUrl } from '@tauri-apps/plugin-opener';
import { updateSettings } from '../stores/settings.ts';
import type { LatestRelease } from './fetch-latest-release.ts';

/**
 * Shows the native "Update Available" dialog for `release`: "Open
 * Release Page" opens the release in the system browser, "Skip This
 * Version" persists the tag so the same release is never prompted
 * again (newer releases still are).
 */
export async function promptUpdateAvailable( release: LatestRelease ): Promise<void>
{
	const openRelease = await ask(
		`Version ${release.tagName} of logpix is available.`,
		{
			title: 'Update Available',
			kind: 'info',
			okLabel: 'Open Release Page',
			cancelLabel: 'Skip This Version',
		},
	);

	if ( openRelease )
	{
		await openUrl( release.htmlUrl );
	}
	else
	{
		updateSettings( { updateCheckSkippedVersion: release.tagName } );
	}
}
