const iconPatterns: Array<{ icon: string, patterns: string[] }> = [
	{
		icon: 'flag',
		patterns: [ 'flag' ],
	},
	{
		icon: 'star',
		patterns: [ 'star' ],
	},
	{
		icon: 'camera',
		patterns: [ 'camera', 'photo' ],
	},
	{
		icon: 'food',
		patterns: [ 'food', 'restaurant', 'dining', 'bar', 'cafe' ],
	},
	{
		icon: 'lodging',
		patterns: [ 'lodging', 'hotel', 'camp' ],
	},
	{
		icon: 'summit',
		patterns: [ 'summit', 'peak', 'mountain' ],
	},
	{
		icon: 'pin',
		patterns: [ 'pin' ],
	},
];

/**
 * Maps a GPX `sym` value or KML icon href onto the app's built-in icon
 * set: flag, pin, star, camera, food, lodging, summit — with the
 * generic 'dot' as the fallback for anything unknown.
 */
export function mapSymbolToIcon( symbol: string ): string
{
	const lowered = symbol.toLowerCase();

	for ( const entry of iconPatterns )
	{
		if ( entry.patterns.some( ( pattern ) => lowered.includes( pattern ) ) )
		{
			return entry.icon;
		}
	}

	return 'dot';
}
