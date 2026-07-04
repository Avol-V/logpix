import { render } from 'solid-js/web';
import { App } from './app.tsx';
import './styles/global.css';

const root = document.getElementById( 'root' );

if ( !root )
{
	throw new Error( 'Root element "#root" not found in index.html' );
}

render( () => <App />, root );
