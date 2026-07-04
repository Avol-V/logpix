/**
 * Visual style of an overlay item, normalized from GPX extensions and
 * KML styles.
 */
export type OverlayStyle = {
	/** CSS color */
	color?: string,
	/** Symbol name mapped onto the app's built-in icon set */
	icon?: string,
};

/**
 * A point of interest from an overlay file.
 */
export type OverlayWaypointNode = {
	id: string,
	name: string,
	visible: boolean,
	type: 'waypoint',
	location: {
		latitude: number,
		longitude: number,
	},
	description?: string,
	style?: OverlayStyle,
};

/**
 * A track (or route) from an overlay file; one or more segments of
 * consecutive points.
 */
export type OverlayTrackNode = {
	id: string,
	name: string,
	visible: boolean,
	type: 'track',
	segments: Array<Array<{
		latitude: number,
		longitude: number,
	}>>,
	description?: string,
	style?: OverlayStyle,
};

/**
 * A grouping node (KML folders/documents; the root of any overlay).
 */
export type OverlayGroupNode = {
	id: string,
	name: string,
	visible: boolean,
	type: 'group',
	children: OverlayNode[],
};

/**
 * Any node of an overlay document tree.
 */
export type OverlayNode = OverlayGroupNode | OverlayWaypointNode | OverlayTrackNode;

/**
 * A loaded overlay file as shown in the overlay panel and on the map.
 */
export type OverlayDocument = {
	id: string,
	fileName: string,
	format: 'gpx' | 'kml' | 'kmz',
	root: OverlayGroupNode,
};

/**
 * What an overlay parser produces: the node tree plus human-readable
 * notices about skipped content (broken points, unsupported polygons).
 */
export type OverlayParseResult = {
	root: OverlayGroupNode,
	notices: string[],
};
