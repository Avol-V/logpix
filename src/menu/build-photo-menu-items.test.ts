import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MenuItemOptions } from '@tauri-apps/api/menu';
import type { PhotoMenuActions } from './build-photo-menu-items.ts';
import { buildPhotoMenuItems } from './build-photo-menu-items.ts';
import type { MediaItem } from '../types/media-item.ts';

function makeItem( location?: MediaItem['location'] ): MediaItem
{
	return {
		id: 'a.jpg',
		kind: 'photo',
		absolutePath: '/photos/a.jpg',
		relativePath: 'a.jpg',
		fileName: 'a.jpg',
		fileSizeBytes: 1000,
		fileModifiedMs: 0,
		capturedAt: {
			wallClockIso: '2024-05-14T10:00:00',
			source: 'exif',
		},
		location,
	};
}

function makeActions(): { actions: PhotoMenuActions, calls: string[] }
{
	const calls: string[] = [];
	const actions: PhotoMenuActions = {
		onReveal: () => calls.push( 'reveal' ),
		onOpen: () => calls.push( 'open' ),
		onCopyPhoto: () => calls.push( 'copyPhoto' ),
		onCopyPath: () => calls.push( 'copyPath' ),
		onCopyName: () => calls.push( 'copyName' ),
		onCopyGpsLocation: () => calls.push( 'copyGpsLocation' ),
	};

	return { actions, calls };
}

test( 'lists the items in order with a separator after the open actions', () =>
{
	const items = buildPhotoMenuItems( makeItem(), true, makeActions().actions );

	assert.strictEqual( items.length, 7 );
	assert.strictEqual( ( items[0] as MenuItemOptions ).text, 'Reveal in Finder' );
	assert.strictEqual( ( items[1] as MenuItemOptions ).text, 'Open in System Viewer' );
	assert.deepStrictEqual( items[2], { item: 'Separator' } );
	assert.strictEqual( ( items[3] as MenuItemOptions ).text, 'Copy Photo' );
	assert.strictEqual( ( items[4] as MenuItemOptions ).text, 'Copy Path' );
	assert.strictEqual( ( items[5] as MenuItemOptions ).text, 'Copy Name' );
	assert.strictEqual( ( items[6] as MenuItemOptions ).text, 'Copy GPS Location' );
} );

test( 'uses the file-manager label outside macOS', () =>
{
	const items = buildPhotoMenuItems( makeItem(), false, makeActions().actions );

	assert.strictEqual( ( items[0] as MenuItemOptions ).text, 'Show in File Manager' );
} );

test( 'disables the GPS item when the photo has no location', () =>
{
	const items = buildPhotoMenuItems( makeItem(), true, makeActions().actions );

	assert.strictEqual( ( items[6] as MenuItemOptions ).enabled, false );
} );

test( 'enables the GPS item when the photo has a location', () =>
{
	const located = makeItem( {
		latitude: 59.9343,
		longitude: 30.3351,
		source: 'exif',
	} );
	const items = buildPhotoMenuItems( located, true, makeActions().actions );

	assert.strictEqual( ( items[6] as MenuItemOptions ).enabled, true );
} );

test( 'wires every action callback to its item', () =>
{
	const { actions, calls } = makeActions();
	const items = buildPhotoMenuItems( makeItem(), true, actions );

	for ( const options of items )
	{
		( options as MenuItemOptions ).action?.( 'item-id' );
	}

	assert.deepStrictEqual(
		calls,
		[ 'reveal', 'open', 'copyPhoto', 'copyPath', 'copyName', 'copyGpsLocation' ],
	);
} );
