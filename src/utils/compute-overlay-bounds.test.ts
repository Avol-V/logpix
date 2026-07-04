import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeOverlayBounds } from './compute-overlay-bounds.ts';
import type { OverlayGroupNode } from '../types/overlay.ts';

test( 'spans waypoints and track points across nested groups', () =>
{
	const group: OverlayGroupNode = {
		id: 'g',
		name: 'Group',
		visible: true,
		type: 'group',
		children: [
			{
				id: 'w',
				name: 'Waypoint',
				visible: true,
				type: 'waypoint',
				location: {
					latitude: 10,
					longitude: -5,
				},
			},
			{
				id: 'inner',
				name: 'Inner',
				visible: true,
				type: 'group',
				children: [
					{
						id: 't',
						name: 'Track',
						visible: true,
						type: 'track',
						segments: [ [
							{
								latitude: -3,
								longitude: 20,
							},
							{
								latitude: 5,
								longitude: 7,
							},
						] ],
					},
				],
			},
		],
	};

	assert.deepStrictEqual( computeOverlayBounds( group ), [ [ -5, -3 ], [ 20, 10 ] ] );
} );

test( 'returns null for an empty group', () =>
{
	const group: OverlayGroupNode = {
		id: 'g',
		name: 'Empty',
		visible: true,
		type: 'group',
		children: [],
	};

	assert.strictEqual( computeOverlayBounds( group ), null );
} );
