import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareVersions } from './compare-versions.ts';

test( 'returns 0 for equal versions', () =>
{
	assert.strictEqual( compareVersions( '0.1.0', '0.1.0' ), 0 );
	assert.strictEqual( compareVersions( '1.2.3', '1.2.3' ), 0 );
} );

test( 'ignores a leading v prefix', () =>
{
	assert.strictEqual( compareVersions( 'v0.2.0', '0.2.0' ), 0 );
	assert.strictEqual( compareVersions( 'V1.0.0', 'v1.0.0' ), 0 );
	assert.strictEqual( compareVersions( 'v0.2.0', '0.1.0' ), 1 );
} );

test( 'orders by major, minor and patch numerically', () =>
{
	assert.strictEqual( compareVersions( '1.0.0', '0.9.9' ), 1 );
	assert.strictEqual( compareVersions( '0.9.9', '1.0.0' ), -1 );
	assert.strictEqual( compareVersions( '0.2.0', '0.1.9' ), 1 );
	assert.strictEqual( compareVersions( '0.1.1', '0.1.2' ), -1 );
	assert.strictEqual( compareVersions( '0.10.0', '0.9.0' ), 1 );
} );

test( 'treats missing segments as 0', () =>
{
	assert.strictEqual( compareVersions( '1.0', '1.0.0' ), 0 );
	assert.strictEqual( compareVersions( '1.0.1', '1.0' ), 1 );
	assert.strictEqual( compareVersions( '1', '1.0.0' ), 0 );
} );

test( 'ignores prerelease and build suffixes', () =>
{
	assert.strictEqual( compareVersions( '0.2.0-beta.1', '0.2.0' ), 0 );
	assert.strictEqual( compareVersions( '0.2.0+build5', '0.2.0' ), 0 );
	assert.strictEqual( compareVersions( '0.2.0-rc1', '0.1.0' ), 1 );
} );

test( 'collapses malformed versions to 0.0.0', () =>
{
	assert.strictEqual( compareVersions( 'garbage', '0.1.0' ), -1 );
	assert.strictEqual( compareVersions( 'garbage', 'nonsense' ), 0 );
	assert.strictEqual( compareVersions( '0.1.0', '' ), 1 );
} );
