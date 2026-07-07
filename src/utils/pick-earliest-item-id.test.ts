import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickEarliestItemId } from './pick-earliest-item-id.ts';

test( 'picks the id with the smallest index regardless of array order', () =>
{
	const indexById = new Map( [
		[ 'a', 5 ],
		[ 'b', 2 ],
		[ 'c', 9 ],
	] );

	assert.strictEqual( pickEarliestItemId( [ 'c', 'a', 'b' ], indexById ), 'b' );
	assert.strictEqual( pickEarliestItemId( [ 'a', 'c' ], indexById ), 'a' );
} );

test( 'skips ids missing from the index map', () =>
{
	const indexById = new Map( [
		[ 'a', 3 ],
	] );

	assert.strictEqual( pickEarliestItemId( [ 'missing', 'a' ], indexById ), 'a' );
} );

test( 'returns null when no id resolves', () =>
{
	assert.strictEqual(
		pickEarliestItemId( [ 'x', 'y' ], new Map( [ [ 'a', 0 ] ] ) ),
		null,
	);
} );

test( 'returns null for an empty id list', () =>
{
	assert.strictEqual( pickEarliestItemId( [], new Map( [ [ 'a', 0 ] ] ) ), null );
} );
