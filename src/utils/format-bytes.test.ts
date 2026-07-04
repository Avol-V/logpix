import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatBytes } from './format-bytes.ts';

test( 'formats plain byte counts', () =>
{
	assert.strictEqual( formatBytes( 0 ), '0 B' );
	assert.strictEqual( formatBytes( 812 ), '812 B' );
	assert.strictEqual( formatBytes( 1023 ), '1023 B' );
} );

test( 'formats kilobytes and megabytes with one decimal', () =>
{
	assert.strictEqual( formatBytes( 1536 ), '1.5 KB' );
	assert.strictEqual( formatBytes( 1024 ), '1 KB' );
	assert.strictEqual( formatBytes( 213909504 ), '204 MB' );
} );

test( 'formats gigabytes', () =>
{
	assert.strictEqual( formatBytes( 5.5 * 1024 * 1024 * 1024 ), '5.5 GB' );
} );

test( 'treats invalid input as zero', () =>
{
	assert.strictEqual( formatBytes( -5 ), '0 B' );
	assert.strictEqual( formatBytes( Number.NaN ), '0 B' );
} );
