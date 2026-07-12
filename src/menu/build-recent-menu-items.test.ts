import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MenuItemOptions } from '@tauri-apps/api/menu';
import { buildRecentMenuItems } from './build-recent-menu-items.ts';

const noop = (): void => undefined;

test( 'returns a single disabled placeholder for an empty list', () =>
{
	const items = buildRecentMenuItems( [], noop, noop );

	assert.deepStrictEqual( items, [ {
		text: 'No Recent Directories',
		enabled: false,
	} ] );
} );

test( 'lists every path in order, then a separator and Clear Menu', () =>
{
	const items = buildRecentMenuItems( [ '/photos/2026', '/photos/2025' ], noop, noop );

	assert.strictEqual( items.length, 4 );
	assert.strictEqual( ( items[0] as MenuItemOptions ).text, '/photos/2026' );
	assert.strictEqual( ( items[1] as MenuItemOptions ).text, '/photos/2025' );
	assert.deepStrictEqual( items[2], { item: 'Separator' } );
	assert.strictEqual( ( items[3] as MenuItemOptions ).text, 'Clear Menu' );
} );

test( 'wires the open callback to the item path and the clear callback to Clear Menu', () =>
{
	const opened: string[] = [];
	let cleared = 0;

	const items = buildRecentMenuItems(
		[ '/photos/2026', '/photos/2025' ],
		( path ) => opened.push( path ),
		() => cleared++,
	);

	( items[1] as MenuItemOptions ).action?.( 'item-id' );
	( items[3] as MenuItemOptions ).action?.( 'item-id' );

	assert.deepStrictEqual( opened, [ '/photos/2025' ] );
	assert.strictEqual( cleared, 1 );
} );
