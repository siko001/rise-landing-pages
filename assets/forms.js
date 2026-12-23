/** Mount each TeamUp form in its own section, using the shared provider script. */
( function () {
	'use strict';

	document
		.querySelectorAll( '.rise-lp [data-rise-teamup]' )
		.forEach( ( target ) => {
			if ( ! window.teamup?.lead_form ) {
				target.hidden = false;
				return;
			}

			// TeamUp asynchronously inserts an untitled iframe before its target.
			const container = target.parentElement;
			const observer = new MutationObserver( () => {
				const frame = container.querySelector( 'iframe' );
				if ( frame ) {
					frame.title = frame.title || target.dataset.formTitle;
					observer.disconnect();
					window.clearTimeout( timeout );
					target.hidden = true;
				}
			} );
			observer.observe( container, { childList: true, subtree: true } );
			const timeout = window.setTimeout( () => {
				observer.disconnect();
				target.hidden = false;
			}, 15000 );
			window.teamup.lead_form( {
				provider_id: Number( target.dataset.riseTeamup ),
				lead_form_id: target.dataset.formId,
				version: 3,
				width: '100%',
				target_element_id: target.id,
			} );
		} );
} )();
