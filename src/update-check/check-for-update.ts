import { getVersion } from '@tauri-apps/api/app';
import { compareVersions } from '../utils/compare-versions.ts';
import { fetchLatestRelease } from './fetch-latest-release.ts';

/**
 * Outcome of a single update check.
 */
export type UpdateCheckResult =
	| {
		status: 'update-available',
		tagName: string,
		htmlUrl: string,
	}
	| { status: 'up-to-date' }
	| { status: 'no-releases' };

/**
 * Fetches the latest GitHub release and compares it with the running
 * app version. Throws on network or GitHub API errors; callers decide
 * how to surface them.
 */
export async function checkForUpdate(): Promise<UpdateCheckResult>
{
	const release = await fetchLatestRelease();

	if ( release === null )
	{
		return { status: 'no-releases' };
	}

	const currentVersion = await getVersion();

	// Equal and older releases both count as up to date, so a rolled
	// back release never prompts.
	if ( compareVersions( release.tagName, currentVersion ) > 0 )
	{
		return {
			status: 'update-available',
			tagName: release.tagName,
			htmlUrl: release.htmlUrl,
		};
	}

	return { status: 'up-to-date' };
}
