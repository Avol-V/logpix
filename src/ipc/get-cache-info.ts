import { invoke } from '@tauri-apps/api/core';
import type { CacheInfo } from '../types/cache-info.ts';

/**
 * Reports metadata/thumbnail cache sizes for the settings screen.
 */
export async function getCacheInfo(): Promise<CacheInfo>
{
	return invoke<CacheInfo>( 'get_cache_info' );
}
