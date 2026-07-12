import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSettingsTab } from './is-settings-tab.ts';

test( 'accepts every known tab id', () =>
{
	assert.strictEqual( isSettingsTab( 'appearance' ), true );
	assert.strictEqual( isSettingsTab( 'map' ), true );
	assert.strictEqual( isSettingsTab( 'photos' ), true );
	assert.strictEqual( isSettingsTab( 'caching' ), true );
	assert.strictEqual( isSettingsTab( 'about' ), true );
} );

test( 'rejects unknown ids and non-string values', () =>
{
	assert.strictEqual( isSettingsTab( 'general' ), false );
	assert.strictEqual( isSettingsTab( '' ), false );
	assert.strictEqual( isSettingsTab( null ), false );
	assert.strictEqual( isSettingsTab( undefined ), false );
	assert.strictEqual( isSettingsTab( 42 ), false );
} );
