import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getGroupVisibilityState } from './get-group-visibility-state.ts';
import type { OverlayGroupNode } from '../types/overlay.ts';

function groupWithVisibility( visibilities: boolean[] ): OverlayGroupNode
{
	return {
		id: 'g',
		name: 'Group',
		visible: true,
		type: 'group',
		children: visibilities.map( ( visible, index ) => ( {
			id: `w-${index}`,
			name: `Waypoint ${index}`,
			visible,
			type: 'waypoint' as const,
			location: {
				latitude: index,
				longitude: index,
			},
		} ) ),
	};
}

test( 'derives checked, unchecked and mixed states from leaves', () =>
{
	assert.strictEqual( getGroupVisibilityState( groupWithVisibility( [ true, true ] ) ), 'checked' );
	assert.strictEqual( getGroupVisibilityState( groupWithVisibility( [ false, false ] ) ), 'unchecked' );
	assert.strictEqual( getGroupVisibilityState( groupWithVisibility( [ true, false ] ) ), 'mixed' );
} );

test( 'looks through nested groups', () =>
{
	const outer: OverlayGroupNode = {
		id: 'outer',
		name: 'Outer',
		visible: true,
		type: 'group',
		children: [ groupWithVisibility( [ false ] ) ],
	};

	assert.strictEqual( getGroupVisibilityState( outer ), 'unchecked' );
} );

test( 'treats an empty group as checked', () =>
{
	assert.strictEqual( getGroupVisibilityState( groupWithVisibility( [] ) ), 'checked' );
} );
