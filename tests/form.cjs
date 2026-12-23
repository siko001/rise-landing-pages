/** Run with node tests/form.cjs. Uses only local CSS and inline form widgets. */
const assert = require( 'node:assert/strict' );
const path = require( 'node:path' );
const { chromium } = require( 'playwright' );

const presets = {
	generic: [ '', '' ],
	fitness: [ 'rise-lp--fitness-buttons', '--rise-primary:#ec1c2b;--rise-background:#000;--rise-text:#fff;--rise-muted:#bcbcbc' ],
	physio: [ 'rise-lp--physio', '--rise-primary:#61ffd6;--rise-background:#000;--rise-text:#fff;--rise-muted:#bcbcbc' ],
	medical: [ 'rise-lp--medical-layout', '--rise-medical-page-background:#001c55;--rise-medical-text:#fff;--rise-medical-muted:#dbe9ff' ],
};

function section( layout ) {
	const heading = `<div class="rise-lp__section-header">
		<p class="rise-lp__eyebrow">Contact us</p>
		<h2 class="rise-lp__heading">Get in touch</h2>
		<div class="rise-lp__intro">Tell us how we can help.</div>
	</div>`;
	return `<section class="rise-lp__section rise-lp__form">
		<div class="rise-lp__container">
			<div class="rise-lp__form-layout rise-lp__form-layout--${ layout }">
				${ layout === 'only' ? '' : heading }
				<div class="rise-lp__form-embed">
					<iframe title="Contact form" width="900" height="360"
						srcdoc="<form><label><input type=checkbox>Contact me</label></form>"></iframe>
				</div>
			</div>
		</div>
	</section>`;
}

async function checkAlignment( row, label ) {
	const states = await row.evaluate( ( el ) => {
		const header = el.querySelector( '.rise-lp__section-header' );
		const range = document.createRange();
		range.selectNodeContents( header.querySelector( '.rise-lp__intro' ) );
		return [ '', 'left', 'center', 'right' ].map( ( setting ) => {
			const name = 'rise-lp__form-text--' + setting;
			if ( setting ) el.classList.add( name );
			const align = setting || 'left';
			const edge = ( rect ) => rect.x + rect.width * { left: 0, center: 0.5, right: 1 }[ align ];
			const state = {
				align,
				text: Array.from( header.children, ( child ) => getComputedStyle( child ).textAlign ),
				offset: edge( range.getBoundingClientRect() ) - edge( header.getBoundingClientRect() ),
				form: el.querySelector( '.rise-lp__form-embed' ).getBoundingClientRect().toJSON(),
			};
			el.classList.remove( name );
			return state;
		} );
	} );
	for ( const { align, text, offset, form } of states ) {
		assert.deepEqual( text, [ align, align, align ], label + ' aligns eyebrow, title and introduction ' + align );
		assert.ok( Math.abs( offset ) < 1, label + ' aligns the narrower introduction with the header' );
		assert.deepEqual( form, states[ 0 ].form, label + ' keeps the widget in place' );
	}
}

( async () => {
	const browser = await chromium.launch( { channel: 'chrome' } );
	try {
		const page = await browser.newPage();
		const layouts = [ 'below', 'right', 'left', 'only' ];
		for ( const [ preset, [ classes, variables ] ] of Object.entries( presets ) ) {
			await page.setContent( `<!doctype html><html class="lenis lenis-smooth">
				<body class="${ preset === 'medical' ? 'rise-medical-lp' : '' }">
					<div class="rise-lp ${ classes }" style="--rise-content-width:1860px;${ variables }">${ layouts.map( section ).join( '' ) }</div>
				</body></html>` );
			await page.addStyleTag( { path: path.resolve( __dirname, '../assets/frontend.css' ) } );
			for ( const width of [ 1680, 1440, 1024, 375 ] ) {
				await page.setViewportSize( { width, height: 900 } );
				const label = `${ preset } at ${ width }px`;
				assert.ok( await page.evaluate( () => document.documentElement.scrollWidth <= innerWidth ), label + ' has no horizontal overflow' );
				for ( const layout of layouts ) {
					const row = page.locator( '.rise-lp__form-layout--' + layout );
					const widget = await row.locator( '.rise-lp__form-embed' ).boundingBox();
					const frame = await row.locator( 'iframe' ).boundingBox();
					const check = `${ label }, ${ layout }`;
					assert.ok( frame.width > 0 && frame.width <= widget.width + 1, check + ' fits the embed' );
					if ( layout === 'only' ) {
						continue;
					}
					await checkAlignment( row, check );
					const text = await row.locator( '.rise-lp__section-header' ).boundingBox();
					if ( layout === 'below' ) {
						assert.ok( Math.abs( widget.x + widget.width / 2 - width / 2 ) < 1, check + ' is centred' );
					}
					if ( layout === 'below' || width === 375 ) {
						assert.ok( widget.y >= text.y + text.height, check + ' stacks text first' );
					} else if ( layout === 'left' ) {
						assert.ok( widget.x + widget.width <= text.x, check + ' places form on left' );
					} else {
						assert.ok( text.x + text.width <= widget.x, check + ' places form on right' );
					}
				}
				const box = page.frameLocator( '.rise-lp__form-layout--below iframe' ).getByRole( 'checkbox' );
				await box.click( { timeout: 3000 } );
				assert.ok( await box.isChecked(), label + ' accepts clicks during smooth scrolling' );
				await box.uncheck();
			}
		}
		console.log( 'PASS responsive form layouts, text alignment and interactive iframes across all four presets' );
		// Model TeamUp's asynchronous insertion without contacting an actual CRM.
		const target = ( id ) => `<div class="rise-lp__form-embed"><div id="widget-${ id }" hidden
			data-rise-teamup="123" data-form-id="form-${ id }" data-form-title="Contact form"></div></div>`;
		await page.setContent( `<div class="rise-lp">${ target( 1 ) }${ target( 2 ) }</div>` );
		await page.evaluate( () => {
			window.teamup = {
				lead_form( options ) {
					const frame = document.createElement( 'iframe' );
					frame.dataset.form = options.lead_form_id;
					frame.style.width = options.width;
					setTimeout( () => document.getElementById( options.target_element_id ).before( frame ), 0 );
				},
			};
		} );
		await page.addScriptTag( { path: path.resolve( __dirname, '../assets/forms.js' ) } );
		await page.locator( 'iframe[title="Contact form"]' ).nth( 1 ).waitFor();
		assert.deepEqual( await page.locator( 'iframe' ).evaluateAll( ( frames ) =>
			frames.map( ( frame ) => [ frame.dataset.form, frame.style.width ] )
		), [ [ 'form-1', '100%' ], [ 'form-2', '100%' ] ] );
		console.log( 'PASS multiple lead forms receive separate targets and accessible titles' );
	} finally {
		await browser.close();
	}
} )();
