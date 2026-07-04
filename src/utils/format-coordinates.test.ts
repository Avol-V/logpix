import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCoordinates } from './format-coordinates.ts';

test( 'formats north-east coordinates', () =>
{
	assert.strictEqual(
		formatCoordinates( 47.3769, 8.5417 ),
		'47.3769° N, 8.5417° E',
	);
} );

test( 'formats south-west coordinates', () =>
{
	assert.strictEqual(
		formatCoordinates( -33.8568, -70.6693 ),
		'33.8568° S, 70.6693° W',
	);
} );

test( 'rounds to four decimal places', () =>
{
	assert.strictEqual(
		formatCoordinates( 1.23456789, 2.98765432 ),
		'1.2346° N, 2.9877° E',
	);
} );

test( 'treats zero as north and east', () =>
{
	assert.strictEqual( formatCoordinates( 0, 0 ), '0.0000° N, 0.0000° E' );
} );
