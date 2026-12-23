/** Run with node tests/team.cjs. No WordPress installation required. */
const assert = require( 'node:assert/strict' );
const path = require( 'node:path' );
const { chromium } = require( 'playwright' );

const assets = path.resolve( __dirname, '../assets' );
const portrait =
	'data:image/svg+xml,' +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="500" height="600"><rect width="500" height="600" fill="navy"/></svg>'
	);

function card( id ) {
	const name = `Member ${ id }`;
	const summary = id.endsWith( '1' )
		? 'A longer introduction to the work of this team member. '.repeat( 3 )
		: 'Short introduction.';
	return `<article class="rise-lp__service-card">
		<div class="rise-lp__service-media" style="--rise-team-ratio:4 / 5">
			<img class="rise-lp__service-image" src="${ portrait }" width="500" height="600" alt="" style="--rise-media-position:40% 25%;object-fit:cover">
		</div>
		<div class="rise-lp__service-content">
			<h3 class="rise-lp__card-title">${ name }</h3>
			<p class="rise-lp__team-role">Team lead</p>
			<div class="rise-lp__card-copy">${ summary }</div>
			<button class="rise-lp__team-more" data-rise-biography aria-haspopup="dialog" aria-controls="${ id }">Read more</button>
			<dialog class="rise-lp__profile" data-rise-profile data-lenis-prevent id="${ id }" aria-labelledby="${ id }-title">
				<button class="rise-lp__profile-close" data-rise-close autofocus aria-label="Close biography"><span aria-hidden="true">&times;</span></button>
				<div class="rise-lp__profile-content">
					<div class="rise-lp__profile-header">
						<div class="rise-lp__service-media" style="--rise-team-ratio:4 / 5">
							<img class="rise-lp__service-image" src="${ portrait }" alt="">
						</div>
						<div><h2 class="rise-lp__card-title" id="${ id }-title">${ name }</h2>
						<p class="rise-lp__team-role">Team lead</p></div>
					</div>
					<div class="rise-lp__card-copy">${ 'Long biography. '.repeat( 350 ) }</div>
				</div>
			</dialog>
		</div>
	</article>`;
}

function section( slider ) {
	const mode = slider ? 'slider' : 'grid';
	return `<section class="rise-lp__section rise-lp__services" style="--rise-services-columns:4">
		<div class="rise-lp__container">
			<div class="rise-lp__services-grid rise-lp__services-grid--team${
				slider ? ' rise-lp__services-grid--slider' : ''
			}" ${ slider ? 'data-rise-slider' : '' }>
				${ [ 1, 2, 3, 4 ].map( ( n ) => card( mode + n ) ).join( '' ) }
			</div>
			${
				slider
					? '<div data-slider-controls hidden><button data-slide-previous>Previous</button><button data-slide-next>Next</button></div>'
					: ''
			}
		</div>
	</section>`;
}

function profileAnimations( profile ) {
	return profile.evaluate( ( el ) => [
		getComputedStyle( el ).animationName,
		getComputedStyle( el, '::backdrop' ).animationName,
	] );
}

( async () => {
	const browser = await chromium.launch( { channel: 'chrome' } );
	try {
		const page = await browser.newPage( {
			viewport: { width: 1440, height: 900 },
			reducedMotion: 'no-preference',
		} );
		await page.setContent(
			`<!doctype html><div class="rise-lp">${ section(
				false
			) }${ section( true ) }</div>`
		);
		await page.addStyleTag( { path: path.join( assets, 'frontend.css' ) } );
		await page.addScriptTag( { path: path.join( assets, 'media.js' ) } );
		const grid = page.locator( '.rise-lp__services-grid' ).first();
		const buttons = grid.locator( '[data-rise-biography]' );
		const tops = await buttons.evaluateAll( ( elements ) =>
			elements.map( ( button ) => button.getBoundingClientRect().top )
		);
		assert.equal(
			new Set( tops ).size,
			1,
			'Uneven descriptions keep the four grid actions aligned'
		);
		const image = grid.locator( 'img' ).first();
		const { width, height } = await image.boundingBox();
		assert.ok( Math.abs( width / height - 4 / 5 ) < 0.01 );
		assert.equal(
			await image.evaluate(
				( el ) => getComputedStyle( el ).objectPosition
			),
			'40% 25%'
		);
		await image.evaluate( ( el ) =>
			el.parentElement.style.setProperty( '--rise-team-ratio', 'auto' )
		);
		const original = await image.boundingBox();
		assert.ok(
			Math.abs( original.width / original.height - 5 / 6 ) < 0.01
		);
		await page.setViewportSize( { width: 1054, height: 900 } );
		assert.equal(
			await grid.evaluate(
				( el ) =>
					getComputedStyle( el ).gridTemplateColumns.split( ' ' )
						.length
			),
			2,
			'Four profiles wrap into two columns at 1054px'
		);
		const opener = buttons.nth( 1 );
		const profile = page.getByRole( 'dialog', { name: 'Member grid2' } );
		await opener.evaluate( ( el ) => {
			el.addEventListener( 'transitionend', ( event ) => {
				if (
					event.pseudoElement === '::after' &&
					event.propertyName === 'translate'
				) {
					el.dataset.arrow = getComputedStyle(
						el,
						'::after'
					).translate;
				}
			} );
		} );
		await opener.hover();
		await grid.locator( '[data-arrow="6px"]' ).waitFor();
		assert.equal(
			await opener.evaluate(
				( el ) => getComputedStyle( el ).textDecorationLine
			),
			'none'
		);
		await page.mouse.move( 0, 0 );
		await grid.locator( '[data-arrow="0px"]' ).waitFor();
		await opener.click();
		assert.deepEqual( await profileAnimations( profile ), [
			'rise-profile-in',
			'rise-backdrop-in',
		] );
		await page.keyboard.press( 'Escape' );
		await profile.waitFor( { state: 'hidden' } );

		await page.emulateMedia( { reducedMotion: 'reduce' } );
		await page.setViewportSize( { width: 375, height: 640 } );
		assert.ok(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= innerWidth
			)
		);
		assert.ok(
			( await image.boundingBox() ).width > 280,
			'One column on phones'
		);

		await opener.hover();
		assert.equal(
			await opener.evaluate(
				( el ) => getComputedStyle( el, '::after' ).translate
			),
			'none',
			'Reduced motion keeps the arrow stationary'
		);
		await opener.press( 'Enter' );
		assert.ok( await profile.isVisible() );
		assert.deepEqual( await profileAnimations( profile ), [
			'none',
			'none',
		] );
		const photo = await profile.locator( 'img' ).boundingBox();
		assert.ok(
			photo.width > 0 &&
				Math.abs( photo.width / photo.height - 0.8 ) < 0.01
		);
		assert.ok( await profile.locator( '[data-rise-close]:focus' ).count() );
		assert.ok(
			await profile.evaluate( ( el ) => {
				const rect = el.getBoundingClientRect();
				const content = el.querySelector( '.rise-lp__profile-content' );
				return (
					rect.top >= 0 &&
					rect.bottom <= innerHeight &&
					( el.scrollHeight > el.clientHeight ||
						content.scrollHeight > content.clientHeight )
				);
			} ),
			'Long biographies scroll within the phone viewport'
		);
		const content = profile.locator( '.rise-lp__profile-content' );
		assert.ok(
			await content.evaluate( ( el ) => {
				el.scrollTop = 100;
				return el.scrollTop > 0;
			} )
		);
		await page.keyboard.press( 'Escape' );
		await page.locator( '[aria-controls="grid2"]:focus' ).waitFor();
		await opener.click();
		assert.equal(
			await content.evaluate( ( el ) => el.scrollTop ),
			0,
			'Reopening starts at the beginning'
		);
		await page.mouse.click( 2, 2 );
		await profile.waitFor( { state: 'hidden' } );

		await page.locator( '[data-slide-next]' ).click();
		await page.waitForFunction(
			() => document.querySelector( '[data-rise-slider]' ).scrollLeft > 10
		);
		await page.locator( '[aria-controls="slider2"]' ).click();
		await page
			.getByRole( 'dialog', { name: 'Member slider2' } )
			.getByRole( 'button', { name: 'Close' } )
			.click();
		await page.locator( '[aria-controls="slider2"]:focus' ).waitFor();
		assert.equal( await page.locator( 'dialog[open]' ).count(), 0 );
		console.log(
			'PASS responsive team cards, portrait framing, hover and dialog motion, reduced motion and slider navigation'
		);
	} finally {
		await browser.close();
	}
} )();
