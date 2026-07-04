import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPhotoFeatures } from './build-photo-features.ts';
import type { MediaItem } from '../types/media-item.ts';

function makeItem( id: string, location?: MediaItem['location'] ): MediaItem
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
		location,
	};
}

test( 'skips items without a location', () =>
{
	const collection = buildPhotoFeatures( [
		makeItem( 'a.jpg' ),
		makeItem( 'b.jpg', {
			latitude: 47.3769,
			longitude: 8.5417,
			source: 'exif',
		} ),
	] );

	assert.strictEqual( collection.features.length, 1 );
	assert.strictEqual( collection.features[0]?.properties.id, 'b.jpg' );
} );

test( 'uses GeoJSON longitude-latitude coordinate order', () =>
{
	const collection = buildPhotoFeatures( [
		makeItem( 'a.jpg', {
			latitude: 47.3769,
			longitude: 8.5417,
			source: 'exif',
		} ),
	] );

	assert.deepStrictEqual(
		collection.features[0]?.geometry.coordinates,
		[ 8.5417, 47.3769 ],
	);
} );

test( 'records the location source for marker styling', () =>
{
	const collection = buildPhotoFeatures( [
		makeItem( 'a.jpg', {
			latitude: 1,
			longitude: 2,
			source: 'interpolated',
		} ),
	] );

	assert.strictEqual( collection.features[0]?.properties.locationSource, 'interpolated' );
} );

test( 'returns an empty collection for an empty list', () =>
{
	assert.deepStrictEqual( buildPhotoFeatures( [] ), {
		type: 'FeatureCollection',
		features: [],
	} );
} );
