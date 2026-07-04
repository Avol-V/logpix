import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRouteLine } from './build-route-line.ts';
import type { MediaItem } from '../types/media-item.ts';

function makeItem(
	id: string,
	location?: { latitude: number, longitude: number },
): MediaItem
{
	return {
		id,
		kind: 'photo',
		absolutePath: `/photos/${id}`,
		relativePath: id,
		fileName: id,
		fileSizeBytes: 1000,
		fileModifiedMs: 0,
		capturedAt: {
			wallClockIso: '2024-05-14T10:00:00',
			source: 'exif',
		},
		location: ( location === undefined )
			? undefined
			: {
				...location,
				source: 'exif',
			},
	};
}

test( 'builds a line through located items in the given order', () =>
{
	const feature = buildRouteLine( [
		makeItem( 'a.jpg', {
			latitude: 10,
			longitude: 20,
		} ),
		makeItem( 'b.jpg' ),
		makeItem( 'c.jpg', {
			latitude: 11,
			longitude: 21,
		} ),
		makeItem( 'd.jpg', {
			latitude: 12,
			longitude: 22,
		} ),
	] );

	assert.ok( feature );
	assert.deepStrictEqual( feature.geometry.coordinates, [
		[ 20, 10 ],
		[ 21, 11 ],
		[ 22, 12 ],
	] );
} );

test( 'returns null with fewer than two located points', () =>
{
	assert.strictEqual( buildRouteLine( [] ), null );
	assert.strictEqual( buildRouteLine( [ makeItem( 'a.jpg' ) ] ), null );
	assert.strictEqual(
		buildRouteLine( [
			makeItem( 'a.jpg', {
				latitude: 10,
				longitude: 20,
			} ),
			makeItem( 'b.jpg' ),
		] ),
		null,
	);
} );
