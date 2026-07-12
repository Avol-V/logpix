const LATEST_RELEASE_URL = 'https://api.github.com/repos/Avol-V/logpix/releases/latest';

/**
 * The subset of a GitHub release used by the update check.
 */
export type LatestRelease = {
	tagName: string,
	htmlUrl: string,
};

/**
 * Fetches the latest published GitHub release of the app. Returns
 * `null` when the repository has no releases yet (the API responds
 * with 404); throws on network errors, other HTTP errors and
 * unexpected response shapes.
 */
export async function fetchLatestRelease(): Promise<LatestRelease | null>
{
	const response = await fetch( LATEST_RELEASE_URL, {
		headers: { Accept: 'application/vnd.github+json' },
	} );

	if ( response.status === 404 )
	{
		return null;
	}

	if ( !response.ok )
	{
		throw new Error( `GitHub API responded with ${response.status}` );
	}

	const release = await response.json() as Record<string, unknown>;
	const tagName = release['tag_name'];
	const htmlUrl = release['html_url'];

	// The URL is later passed to the system browser, so remote data is
	// only trusted when it points back to GitHub.
	if (
		( typeof tagName !== 'string' )
		|| ( typeof htmlUrl !== 'string' )
		|| !htmlUrl.startsWith( 'https://github.com/' )
	)
	{
		throw new Error( 'Unexpected GitHub API response shape' );
	}

	return {
		tagName,
		htmlUrl,
	};
}
