import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_OVERLAY_COLOR, buildOverlayFeatures } from './build-overlay-features.ts';
import type { OverlayDocument } from '../types/overlay.ts';

function fixtureDocument(): OverlayDocument
{
	return {
		id: 'doc-1',
		fileName: 'trip.gpx',
		format: 'gpx',
		root: {
			id: 'doc-1:root',
			name: 'Trip',
			visible: true,
			type: 'group',
			children: [
				{
					id: 'doc-1:node-1',
					name: 'Zurich',
					visible: true,
					type: 'waypoint',
					location: {
						latitude: 47.37,
						longitude: 8.54,
					},
					description: 'Start',
					style: {
						color: '#ff0000',
						icon: 'flag',
					},
				},
				{
					id: 'doc-1:node-2',
					name: 'Hidden',
					visible: false,
					type: 'waypoint',
					location: {
						latitude: 1,
						longitude: 2,
					},
				},
				{
					id: 'doc-1:node-3',
					name: 'Day 1',
					visible: true,
					type: 'track',
					segments: [
						[
							{
								latitude: 1,
								longitude: 2,
							},
							{
								latitude: 3,
								longitude: 4,
							},
						],
						[
							{
								latitude: 5,
								longitude: 6,
							},
						],
					],
				},
			],
		},
	};
}

test( 'builds point and line collections from visible leaves', () =>
{
	const { points, lines } = buildOverlayFeatures( [ fixtureDocument() ] );

	assert.strictEqual( points.features.length, 1 );
	assert.strictEqual( lines.features.length, 1 );

	const point = points.features[0];

	assert.deepStrictEqual( point?.geometry.coordinates, [ 8.54, 47.37 ] );
	assert.strictEqual( point?.properties.name, 'Zurich' );
	assert.strictEqual( point?.properties.color, '#ff0000' );
	assert.strictEqual( point?.properties.icon, 'flag' );

	const line = lines.features[0];

	assert.strictEqual( line?.geometry.type, 'MultiLineString' );
	assert.deepStrictEqual( line?.geometry.coordinates, [
		[ [ 2, 1 ], [ 4, 3 ] ],
		[ [ 6, 5 ] ],
	] );
	assert.strictEqual( line?.properties.color, DEFAULT_OVERLAY_COLOR );
	assert.strictEqual( line?.properties.icon, 'dot' );
} );

test( 'returns empty collections without documents', () =>
{
	const { points, lines } = buildOverlayFeatures( [] );

	assert.strictEqual( points.features.length, 0 );
	assert.strictEqual( lines.features.length, 0 );
} );
