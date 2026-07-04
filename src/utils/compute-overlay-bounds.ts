import type { OverlayNode } from '../types/overlay.ts';
import type { GeoBounds } from './compute-geo-bounds.ts';

/**
 * Computes the bounding box of everything under an overlay node
 * (waypoints and all track points), or `null` when it contains no
 * coordinates. Used by the overlay panel's zoom-to action.
 */
export function computeOverlayBounds( node: OverlayNode ): GeoBounds | null
{
	let west = Number.POSITIVE_INFINITY;
	let south = Number.POSITIVE_INFINITY;
	let east = Number.NEGATIVE_INFINITY;
	let north = Number.NEGATIVE_INFINITY;
	let found = false;

	const include = ( latitude: number, longitude: number ): void =>
	{
		found = true;
		west = Math.min( west, longitude );
		east = Math.max( east, longitude );
		south = Math.min( south, latitude );
		north = Math.max( north, latitude );
	};

	const visit = ( current: OverlayNode ): void =>
	{
		if ( current.type === 'group' )
		{
			for ( const child of current.children )
			{
				visit( child );
			}
		}
		else if ( current.type === 'waypoint' )
		{
			include( current.location.latitude, current.location.longitude );
		}
		else
		{
			for ( const segment of current.segments )
			{
				for ( const point of segment )
				{
					include( point.latitude, point.longitude );
				}
			}
		}
	};

	visit( node );

	if ( !found )
	{
		return null;
	}

	return [ [ west, south ], [ east, north ] ];
}
