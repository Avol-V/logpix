import type { OverlayGroupNode, OverlayNode } from '../types/overlay.ts';

/**
 * Tri-state checkbox value of an overlay group, derived from the
 * visibility of the waypoints and tracks beneath it.
 */
export type GroupVisibilityState = 'checked' | 'unchecked' | 'mixed';

/**
 * Derives a group's checkbox state from its leaves: all visible →
 * 'checked', none visible → 'unchecked', otherwise 'mixed'.
 * A group without any leaves counts as 'checked'.
 */
export function getGroupVisibilityState( group: OverlayGroupNode ): GroupVisibilityState
{
	let visibleLeaves = 0;
	let totalLeaves = 0;

	const visit = ( node: OverlayNode ): void =>
	{
		if ( node.type === 'group' )
		{
			for ( const child of node.children )
			{
				visit( child );
			}

			return;
		}

		totalLeaves += 1;
		if ( node.visible )
		{
			visibleLeaves += 1;
		}
	};

	visit( group );

	if ( totalLeaves === 0 || visibleLeaves === totalLeaves )
	{
		return 'checked';
	}

	return ( visibleLeaves === 0 ) ? 'unchecked' : 'mixed';
}
