<?php
/** Run with wp eval-file tests/form.php on a disposable site with the plugin active. */
use RiseLandingPages\Editor\Editor;
use RiseLandingPages\Pages;

if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) {
	exit( 'Run through WP-CLI.' );
}
$assert = static function ( $condition, $message ) {
	if ( ! $condition ) {
		throw new RuntimeException( $message );
	}
	WP_CLI::log( 'PASS ' . $message );
};
$ids = array();
$draft = static function ( $result ) use ( &$ids ) {
	if ( is_wp_error( $result ) ) {
		throw new RuntimeException( $result->get_error_message() );
	}
	$ids[] = $result;
	return $result;
};
$form = static function ( $attrs, $html = '<form><input type="email"></form>' ) {
	return get_comment_delimited_block_content( 'rise-landing/form', $attrs, $html );
};
$restrict_html = static function ( $caps, $cap ) {
	return 'unfiltered_html' === $cap ? array( 'do_not_allow' ) : $caps;
};
$initial_user = get_current_user_id();
$initial_post = $GLOBALS['post'] ?? null;
$initial_query = $_GET;
$admins = get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) );
$assert( $admins && user_can( $admins[0], 'unfiltered_html' ), 'Test administrator can save unfiltered HTML' );
try {
	wp_set_current_user( $admins[0] );
	$id = $draft( Pages::create() );
	$context = new WP_Block_Editor_Context( array( 'post' => get_post( $id ) ) );
	$editor = new Editor();
	$assert( in_array( 'rise-landing/form', get_allowed_block_types( $context ), true ) && ! has_block( 'rise-landing/form', $context->post ), 'Form editing is available without adding a form to new drafts' );

	$widget = '<iframe title="Contact" src="https://crm.example.test/form?a=1&amp;b=2"></iframe>' . "\n" . '<script async src="https://crm.example.test/widget.js"></script>';
	$content = $form( array(), $widget );
	$assert( $id === wp_update_post( array( 'ID' => $id, 'post_content' => wp_slash( $content ) ), true ) && $content === get_post_field( 'post_content', $id, 'raw' ), 'WordPress saves trusted CRM markup verbatim in the block body' );
	$copy = $draft( Pages::duplicate( $id ) );
	$GLOBALS['post'] = get_post( $copy );
	$assert( $content === $GLOBALS['post']->post_content, 'Duplicate preserves the embed exactly' );
	$_GET['rise_lp_editor_preview'] = '1';
	$assert( '' === do_blocks( $content ), 'Editor chrome previews omit the widget' );
	unset( $_GET['rise_lp_editor_preview'] );

	wp_set_current_user( 0 );
	$html = do_blocks( $GLOBALS['post']->post_content );
	$assert( 1 === substr_count( $html, $widget ) && false !== strpos( $html, 'Get in touch' ) && strpos( $html, 'Get in touch' ) < strpos( $html, $widget ), 'Visitors see the widget once below the default heading' );
	$assert( false !== strpos( $html, 'rise-lp__form-layout--below' ) && false !== strpos( $html, '--rise-form-width:720px' ) && false !== strpos( $html, 'rise-lp__form-embed--styled' ), 'Default layout uses the standard width and branded fields' );
	$assert( false !== strpos( $html, 'rise-lp__form-text--left' ), 'Form text defaults to left alignment' );
	foreach ( array( 'left' => 'left', 'center' => 'center', 'right' => 'right', 'invalid' => 'left' ) as $choice => $expected ) {
		$aligned = do_blocks( $form( array( 'alignment' => $choice, 'layout' => 'right' ) ) );
		$assert( false !== strpos( $aligned, 'rise-lp__form-text--' . $expected ) && false !== strpos( $aligned, 'rise-lp__form-layout--right' ), 'Text alignment is independent of form position for ' . $choice );
	}
	$assert( preg_match( '/aria-labelledby="(rise-form-\d+)"/', $html, $label ) && false !== strpos( $html, 'id="' . $label[1] . '"' ), 'Section label references the rendered heading' );
	$assert( '' === do_blocks( $form( array( 'hidden' => true ) ) . $form( array(), " \n " ) . $form( array( 'embed' => $widget ), '' ) ), 'Hidden, blank and JSON-only widgets produce no markup' );

	foreach ( array( 'left', 'right' ) as $layout ) {
		$html = do_blocks( $form( array( 'layout' => $layout, 'formBackground' => 'surface', 'formWidth' => 9999, 'styleFields' => false, 'headingFont' => 'poppins', 'sectionBackground' => 'offwhite' ) ) );
		$assert( false !== strpos( $html, 'rise-lp__form-layout--' . $layout ) && false !== strpos( $html, 'rise-lp__form-embed--surface' ) && false === strpos( $html, '--styled' ) && false !== strpos( $html, '--rise-form-width:1860px' ) && false !== strpos( $html, 'rise-lp__section--font-poppins' ) && false !== strpos( $html, 'rise-lp__section--bg-offwhite' ), 'Form on the ' . $layout . ' respects styles and the maximum width' );
	}
	$only = do_blocks( $form( array( 'layout' => 'only', 'intro' => 'Hidden copy' ) ) . $form( array( 'layout' => 'right', 'heading' => '' ) ) );
	$assert( 2 === substr_count( $only, 'rise-lp__form-layout--only' ) && 2 === substr_count( $only, '<form>' ) && ! preg_match( '/section-header|aria-labelledby|Hidden copy/', $only ), 'Form-only and empty introductions omit the header and its label' );
	$safe = do_blocks( $form( array( 'heading' => '<strong>Start</strong><script>bad</script>', 'intro' => '<img onerror="bad">', 'layout' => 'invalid', 'formWidth' => 1 ) ) );
	$assert( false !== strpos( $safe, '<strong>Start</strong>' ) && ! preg_match( '/<script|onerror/', $safe ) && false !== strpos( $safe, 'rise-lp__form-layout--below' ) && false !== strpos( $safe, '--rise-form-width:320px' ), 'Intro text remains filtered and invalid settings fall back safely' );

	wp_set_current_user( $admins[0] );
	$normal = $draft( wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'Rise form test' ), true ) );
	$GLOBALS['post'] = get_post( $normal );
	$assert( '' === do_blocks( $content ) && array() === $editor->settings( array(), new WP_Block_Editor_Context( array( 'post' => $GLOBALS['post'] ) ) ), 'Ordinary pages omit the widget and keep their editor settings' );

	// Simulate a page editor without unfiltered_html, including WordPress save filters.
	$GLOBALS['post'] = get_post( $id );
	add_filter( 'map_meta_cap', $restrict_html, 10, 2 );
	kses_init();
	$assert( current_user_can( 'edit_post', $id ) && ! current_user_can( 'unfiltered_html' ), 'Restricted editors can edit the page but cannot enter unfiltered HTML' );
	$restricted = $form( array(), '<p>Keep this</p>' . $widget );
	$assert( $id === wp_update_post( array( 'ID' => $id, 'post_content' => wp_slash( $restricted ) ), true ), 'Restricted save succeeds' );
	$saved = get_post_field( 'post_content', $id, 'raw' );
	$assert( false !== strpos( do_blocks( $saved ), '<p>Keep this</p>' ) && ! preg_match( '/<(iframe|script)\b/i', $saved ), 'WordPress strips executable widget tags and retains safe content' );

	$teamup = array( 'teamupProviderId' => '12345', 'teamupFormId' => wp_generate_uuid4() );
	$invalid = array_merge( $teamup, array( 'teamupProviderId' => '123"><script>' ) );
	$assert( '' === do_blocks( $form( $invalid, '' ) . $form( array_merge( $teamup, array( 'hidden' => true ) ), '' ) ) && ! wp_script_is( 'rise-landing-teamup', 'enqueued' ), 'Custom HTML, hidden and invalid forms never load TeamUp' );
	$teamup_content = $form( $teamup, '' );
	wp_update_post( array( 'ID' => $id, 'post_content' => wp_slash( $teamup_content ) ) );
	$saved = get_post_field( 'post_content', $id, 'raw' );
	$assert( $saved === $teamup_content && false === strpos( $saved, '<script' ), 'Standard TeamUp forms survive restricted saves without storing scripts' );
	$widgets = do_blocks( $saved . $saved );
	preg_match_all( '/id="(rise-form-\d+-widget)" data-rise-teamup="12345"/', $widgets, $matches );
	$assert( 2 === count( array_unique( $matches[1] ) ) && 2 === substr_count( $widgets, $teamup['teamupFormId'] ), 'Two TeamUp sections get independent mount points' );
	$assert( wp_script_is( 'rise-landing-teamup', 'enqueued' ) && wp_script_is( 'rise-landing-forms', 'enqueued' ), 'TeamUp and its initializer are enqueued when a valid form is present' );
} finally {
	remove_filter( 'map_meta_cap', $restrict_html, 10 );
	wp_set_current_user( $admins[0] );
	kses_init();
	$_GET = $initial_query;
	$GLOBALS['post'] = $initial_post;
	foreach ( $ids as $cleanup_id ) {
		wp_delete_post( $cleanup_id, true );
	}
	wp_set_current_user( $initial_user );
}
