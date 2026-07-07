/**
 * Picks the id with the smallest index in `indexById` — i.e. the item
 * that comes first in the filtered list order (capture time). Ids
 * missing from the map are skipped (stale map tiles can reference
 * items filtered out meanwhile). Returns null when none resolve.
 */
export function pickEarliestItemId(
	itemIds: string[],
	indexById: Map<string, number>,
): string | null
{
	let earliestId: string | null = null;
	let earliestIndex = Infinity;

	for ( const itemId of itemIds )
	{
		const index = indexById.get( itemId );

		if ( index !== undefined && index < earliestIndex )
		{
			earliestId = itemId;
			earliestIndex = index;
		}
	}

	return earliestId;
}
