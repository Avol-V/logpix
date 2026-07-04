import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCaptureDate } from './format-capture-date.ts';

test( 'formats a regular wall-clock timestamp', () =>
{
	assert.strictEqual(
		formatCaptureDate( '2024-05-14T15:23:41' ),
		'14 May 2024, 15:23:41',
	);
} );

test( 'strips the leading zero from the day only', () =>
{
	assert.strictEqual(
		formatCaptureDate( '2023-01-05T09:07:03' ),
		'5 Jan 2023, 09:07:03',
	);
} );

test( 'keeps midnight time as written', () =>
{
	assert.strictEqual(
		formatCaptureDate( '2022-12-31T00:00:00' ),
		'31 Dec 2022, 00:00:00',
	);
} );

test( 'returns malformed input unchanged', () =>
{
	assert.strictEqual( formatCaptureDate( 'not-a-date' ), 'not-a-date' );
	assert.strictEqual( formatCaptureDate( '2024-05-14' ), '2024-05-14' );
	assert.strictEqual( formatCaptureDate( '' ), '' );
} );

test( 'returns input with an impossible month unchanged', () =>
{
	assert.strictEqual(
		formatCaptureDate( '2024-13-14T15:23:41' ),
		'2024-13-14T15:23:41',
	);
} );
