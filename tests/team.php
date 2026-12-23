<?php
/** Run with wp eval-file tests/team.php. */
use RiseLandingPages\Frontend\Renderer;

if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) {
	exit( 'Run through WP-CLI.' );
}
$assert = static function ( $condition, $message ) {
	if ( ! $condition ) {
		WP_CLI::error( $message );
	}
	WP_CLI::log( 'PASS ' . $message );
};

$services = WP_Block_Type_Registry::get_instance()->get_registered( 'rise-landing/services' );
$assert( $services && in_array( 'team', $services->attributes['cardLayout']['enum'], true ), 'WordPress registers Team as a Services layout' );
$editor = file_get_contents( RISE_LP_PATH . 'build/editor.js' );
$assert( false !== strpos( $editor, 'Rise Team' ) && false !== strpos( $editor, 'team members' ), 'The installed editor includes the Team inserter and layout option' );
$member = array( 'title' => 'Morgan', 'role' => 'Coach', 'description' => 'Summary', 'imageUrl' => 'https://example.com/team.jpg', 'focalX' => 999, 'biography' => '<strong>Full profile</strong><img src=x onerror=alert(1)>', 'ctaUrl' => 'https://example.com/hidden' );
$team = Renderer::render( 'services', array( 'cardLayout' => 'team', 'displayMode' => 'grid', 'teamImageRatio' => '5:6', 'items' => array( $member, $member, array( 'title' => 'Sam', 'biography' => '<br>&nbsp;' ), array() ) ) );
$assert( 3 === substr_count( $team, '<article' ) && 2 === substr_count( $team, 'data-rise-biography' ) && false === strpos( $team, 'example.com/hidden' ), 'Team cards skip blank entries, empty biographies and inherited service CTAs' );
$assert( false !== strpos( $team, '--rise-team-ratio:5 / 6' ) && false !== strpos( $team, '--rise-media-position:100% 35%' ), 'Team portraits use the selected ratio and bounded focal points' );
$assert( false !== strpos( $team, '<strong>Full profile</strong>' ) && false === strpos( $team, 'onerror' ), 'Biographies keep safe formatting and reject embedded media' );
$assert( 4 === substr_count( $team, 'src="https://example.com/team.jpg"' ) && 2 === substr_count( $team, 'rise-lp__profile-header' ), 'Each biography repeats the selected card portrait' );
preg_match_all( '/aria-controls="(rise-profile-[0-9]+)"/', $team, $profiles );
$assert( 2 === count( array_unique( $profiles[1] ) ) && false !== strpos( $team, 'id="' . $profiles[1][0] . '"' ), 'Duplicate names get distinct profile dialogs' );
$team_slider = Renderer::render( 'services', array( 'cardLayout' => 'team', 'teamImageRatio' => 'bad;position:absolute', 'teamImageFit' => 'contain', 'items' => array_fill( 0, 25, $member ) ) );
$assert( 24 === substr_count( $team_slider, '<article' ) && false !== strpos( $team_slider, 'data-rise-slider' ) && false !== strpos( $team_slider, '--rise-team-ratio:4 / 5' ) && false !== strpos( $team_slider, '--rise-media-position:50% 50%' ), 'Team sliders limit members, reject invalid ratios and centre uncropped photos' );
