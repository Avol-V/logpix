/**
 * Geographic location of a media item.
 */
export type GeoLocation = {
	latitude: number,
	longitude: number,
	altitude?: number,
	/** 'exif' — read from the file; 'interpolated' — estimated between neighbors by time */
	source: 'exif' | 'interpolated',
};

/**
 * Capture time as naive wall-clock time exactly as written in EXIF
 * (DateTimeOriginal, falling back to CreateDate, falling back to file
 * modification time — the source is recorded).
 * No timezone conversion is ever applied.
 */
export type CapturedAt = {
	/** 'YYYY-MM-DDTHH:mm:ss' */
	wallClockIso: string,
	source: 'exif' | 'file',
};

/**
 * A discovered media file. In v1 the only kind is 'photo' (JPEG);
 * the abstraction exists so video support can slot in post-v1.
 */
export type MediaItem = {
	/** Stable identifier: path relative to the opened root */
	id: string,
	kind: 'photo',
	absolutePath: string,
	relativePath: string,
	fileName: string,
	fileSizeBytes: number,
	fileModifiedMs: number,
	capturedAt: CapturedAt,
	/** Undefined when the file has no GPS EXIF (interpolation may fill a location later, in the UI layer) */
	location?: GeoLocation,
	width?: number,
	height?: number,
	cameraMake?: string,
	cameraModel?: string,
};
