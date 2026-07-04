import type { OverlayDocument, OverlayNode } from '../types/overlay.ts';

/** Fallback color for overlay items that carry no style. */
export const DEFAULT_OVERLAY_COLOR = '#e11d48';

type OverlayFeatureProperties = {
	documentId: string,
	nodeId: string,
	name: string,
	description: string,
	color: string,
	icon: string,
};

type OverlayPointFeature = {
	type: 'Feature',
	geometry: {
		type: 'Point',
		coordinates: [ number, number ],
	},
	properties: OverlayFeatureProperties,
};

type OverlayLineFeature = {
	type: 'Feature',
	geometry: {
		type: 'MultiLineString',
		coordinates: Array<Array<[ number, number ]>>,
	},
	properties: OverlayFeatureProperties,
};

/**
 * GeoJSON source data for the overlay map layers.
 */
export type OverlayFeatureCollections = {
	points: {
		type: 'FeatureCollection',
		features: OverlayPointFeature[],
	},
	lines: {
		type: 'FeatureCollection',
		features: OverlayLineFeature[],
	},
};

/**
 * Builds the map source data from the loaded overlay documents.
 * Only visible waypoints and tracks are included (group checkboxes
 * cascade their state down to these leaves when toggled).
 */
export function buildOverlayFeatures(
	documents: OverlayDocument[],
): OverlayFeatureCollections
{
	const points: OverlayPointFeature[] = [];
	const lines: OverlayLineFeature[] = [];

	const visit = ( node: OverlayNode, documentId: string ): void =>
	{
		if ( node.type === 'group' )
		{
			for ( const child of node.children )
			{
				visit( child, documentId );
			}

			return;
		}

		if ( !node.visible )
		{
			return;
		}

		const properties: OverlayFeatureProperties = {
			documentId,
			nodeId: node.id,
			name: node.name,
			description: node.description ?? '',
			color: node.style?.color ?? DEFAULT_OVERLAY_COLOR,
			icon: node.style?.icon ?? 'dot',
		};

		if ( node.type === 'waypoint' )
		{
			points.push( {
				type: 'Feature',
				geometry: {
					type: 'Point',
					coordinates: [ node.location.longitude, node.location.latitude ],
				},
				properties,
			} );
		}
		else
		{
			lines.push( {
				type: 'Feature',
				geometry: {
					type: 'MultiLineString',
					coordinates: node.segments.map( ( segment ) =>
						segment.map( ( point ): [ number, number ] =>
							[ point.longitude, point.latitude ] ) ),
				},
				properties,
			} );
		}
	};

	for ( const document of documents )
	{
		visit( document.root, document.id );
	}

	return {
		points: {
			type: 'FeatureCollection',
			features: points,
		},
		lines: {
			type: 'FeatureCollection',
			features: lines,
		},
	};
}
