/**
 * The app's built-in overlay icon set, drawn programmatically on a
 * canvas as white glyphs on transparent background. A colored circle
 * layer underneath provides the per-item color, so one white glyph per
 * icon name is enough.
 */

const ICON_SIZE = 32;

type IconName = 'dot' | 'pin' | 'flag' | 'star' | 'camera' | 'food' | 'lodging' | 'summit';

const iconNames: IconName[] = [ 'dot', 'pin', 'flag', 'star', 'camera', 'food', 'lodging', 'summit' ];

/**
 * Renders every built-in overlay icon; keys are icon names as used in
 * feature properties, registered on the map as `overlay-icon-<name>`.
 */
export function createOverlayIconImages(): Map<string, ImageData>
{
	const images = new Map<string, ImageData>();

	for ( const name of iconNames )
	{
		const canvas = document.createElement( 'canvas' );

		canvas.width = ICON_SIZE;
		canvas.height = ICON_SIZE;
		const context = canvas.getContext( '2d' );

		if ( context === null )
		{
			continue;
		}

		context.fillStyle = '#ffffff';
		context.strokeStyle = '#ffffff';
		context.lineWidth = 3;
		context.lineCap = 'round';
		context.lineJoin = 'round';
		drawIcon( context, name );
		images.set( name, context.getImageData( 0, 0, ICON_SIZE, ICON_SIZE ) );
	}

	return images;
}

function drawIcon( context: CanvasRenderingContext2D, name: IconName ): void
{
	const center = ICON_SIZE / 2;

	switch ( name )
	{
		case 'dot':
			context.beginPath();
			context.arc( center, center, 5, 0, Math.PI * 2 );
			context.fill();
			break;

		case 'pin':
			// Droplet: circle head with a tail down to the point.
			context.beginPath();
			context.arc( center, 13, 7, Math.PI * 0.85, Math.PI * 0.15 );
			context.lineTo( center, 27 );
			context.closePath();
			context.fill();
			break;

		case 'flag':
			context.beginPath();
			context.moveTo( 11, 27 );
			context.lineTo( 11, 6 );
			context.stroke();
			context.beginPath();
			context.moveTo( 12, 7 );
			context.lineTo( 24, 10.5 );
			context.lineTo( 12, 14 );
			context.closePath();
			context.fill();
			break;

		case 'star':
		{
			context.beginPath();
			for ( let point = 0; point < 10; point++ )
			{
				const radius = ( point % 2 === 0 ) ? 10 : 4.5;
				const angle = -Math.PI / 2 + ( point * Math.PI ) / 5;
				const x = center + radius * Math.cos( angle );
				const y = center + radius * Math.sin( angle );

				if ( point === 0 )
				{
					context.moveTo( x, y );
				}
				else
				{
					context.lineTo( x, y );
				}
			}
			context.closePath();
			context.fill();
			break;
		}

		case 'camera':
			context.beginPath();
			context.roundRect( 7, 11, 18, 12, 2 );
			context.fill();
			context.fillRect( 12, 8, 8, 4 );
			context.save();
			context.globalCompositeOperation = 'destination-out';
			context.beginPath();
			context.arc( center, 17, 3.5, 0, Math.PI * 2 );
			context.fill();
			context.restore();
			break;

		case 'food':
			// Fork (left) and knife (right).
			context.beginPath();
			context.moveTo( 12, 6 );
			context.lineTo( 12, 26 );
			context.moveTo( 9, 6 );
			context.lineTo( 9, 12 );
			context.moveTo( 15, 6 );
			context.lineTo( 15, 12 );
			context.moveTo( 9, 12 );
			context.quadraticCurveTo( 12, 15, 15, 12 );
			context.stroke();
			context.beginPath();
			context.moveTo( 21, 6 );
			context.quadraticCurveTo( 25, 12, 21, 17 );
			context.lineTo( 21, 26 );
			context.stroke();
			break;

		case 'lodging':
			// A bed: headboard, mattress line, legs.
			context.beginPath();
			context.moveTo( 7, 10 );
			context.lineTo( 7, 24 );
			context.moveTo( 7, 19 );
			context.lineTo( 25, 19 );
			context.moveTo( 25, 14 );
			context.lineTo( 25, 24 );
			context.stroke();
			context.beginPath();
			context.roundRect( 9, 14, 16, 5, 2 );
			context.fill();
			break;

		case 'summit':
			context.beginPath();
			context.moveTo( center, 8 );
			context.lineTo( 26, 25 );
			context.lineTo( 6, 25 );
			context.closePath();
			context.fill();
			break;

		default:
			break;
	}
}
