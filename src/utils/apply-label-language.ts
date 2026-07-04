/**
 * Map label language modes:
 * - 'local' — the tile's default names,
 * - 'latin' — latin names where available,
 * - 'latin-local' — latin name with the local (non-latin) name on a
 *   second line when they differ.
 */
export type LabelLanguageMode = 'local' | 'latin' | 'latin-local';

/**
 * Loose structural view of a MapLibre style document — only what this
 * transformation touches.
 */
export type MapStyleLike = {
	layers?: Array<{
		type?: unknown,
		layout?: Record<string, unknown>,
		[key: string]: unknown,
	}>,
	[key: string]: unknown,
};

/**
 * Rewrites `text-field` expressions of symbol layers in an OpenMapTiles
 * style (e.g. OpenFreeMap Liberty) to the requested label language mode.
 * Relies on the schema's `name:latin` / `name:nonlatin` fields.
 *
 * The input style is not mutated; a transformed deep copy is returned.
 */
export function applyLabelLanguage<StyleType extends MapStyleLike>(
	style: StyleType,
	mode: LabelLanguageMode,
): StyleType
{
	const copy = structuredClone( style );

	if ( !Array.isArray( copy.layers ) )
	{
		return copy;
	}

	for ( const layer of copy.layers )
	{
		if ( layer.type !== 'symbol' || layer.layout === undefined )
		{
			continue;
		}

		const textField = layer.layout['text-field'];

		if ( textField === undefined || !referencesName( textField ) )
		{
			continue;
		}

		layer.layout['text-field'] = labelExpression( mode );
	}

	return copy;
}

/**
 * A text-field is a "place label" when it references any `name` variant
 * ('{name}' tokens, ['get', 'name:latin'] expressions, …). Fields like
 * road shield refs stay untouched.
 */
function referencesName( textField: unknown ): boolean
{
	if ( typeof textField === 'string' )
	{
		return textField.includes( '{name' );
	}

	if ( Array.isArray( textField ) )
	{
		return JSON.stringify( textField ).includes( '"name' );
	}

	return false;
}

function labelExpression( mode: LabelLanguageMode ): unknown
{
	const localName = [ 'coalesce', [ 'get', 'name' ], [ 'get', 'name:latin' ] ];
	const latinName = [ 'coalesce', [ 'get', 'name:latin' ], [ 'get', 'name' ] ];

	switch ( mode )
	{
		case 'local':
			return localName;

		case 'latin':
			return latinName;

		case 'latin-local':
			// The OpenMapTiles schema only sets name:nonlatin when the
			// local name actually contains a non-latin part, so its
			// presence is exactly "the names differ".
			return [
				'case',
				[ 'has', 'name:nonlatin' ],
				[ 'concat', latinName, '\n', [ 'get', 'name:nonlatin' ] ],
				latinName,
			];

		default:
			return latinName;
	}
}
