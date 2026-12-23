import { InspectorControls } from '@wordpress/block-editor';
import {
	Button,
	Modal,
	Notice,
	PanelBody,
	RangeControl,
	SelectControl,
	TextareaControl,
	ToggleControl,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { SectionFrame, SectionHeading, TextAlignmentControl } from './common';

const layouts = [
	{
		value: 'below',
		label: __( 'Layout 1 — Form below title', 'rise-landing-pages' ),
	},
	{
		value: 'right',
		label: __( 'Layout 2 — Form on the right', 'rise-landing-pages' ),
	},
	{
		value: 'left',
		label: __( 'Layout 3 — Form on the left', 'rise-landing-pages' ),
	},
	{
		value: 'only',
		label: __( 'Layout 4 — Form only', 'rise-landing-pages' ),
	},
];

// Recognise the standard TeamUp v3 snippet, including chat-escaped tags.
// Leave custom options and other providers intact for the HTML editor.
function readTeamUp( code ) {
	const compact = code
		.replace( /\\(?=[<:]|[\r\n]|$)/g, '' )
		.replace( /\s+/g, '' )
		.replace( /'/g, '"' )
		.replace( /type="text\/javascript"/g, '' );
	const match = compact.match(
		/^<scriptsrc="https:\/\/teamupstatic\.com\/teamup\.js"><\/script><script>teamup\.lead_form\(\{provider_id:([1-9]\d{0,14}),width:"100%",version:3,lead_form_id:"([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})",?\}\);?<\/script>$/i
	);
	return match && { teamupProviderId: match[ 1 ], teamupFormId: match[ 2 ] };
}

function embedCode( { teamupProviderId, teamupFormId, embed } ) {
	if ( ! teamupFormId ) {
		return embed;
	}
	return `<script src="https://teamupstatic.com/teamup.js"></script>
<script>
teamup.lead_form({
    provider_id: ${ teamupProviderId },
    width: "100%",
    version: 3,
    lead_form_id: "${ teamupFormId }",
});
</script>`;
}

function EmbedDialog( { attributes, setAttributes, canEmbed, onClose } ) {
	const [ code, setCode ] = useState( () => embedCode( attributes ) );
	const trimmed = code.trim();
	const teamup = readTeamUp( trimmed );
	const invalid =
		!! trimmed && ! teamup && ( ! canEmbed || ! trimmed.startsWith( '<' ) );
	function apply() {
		setAttributes(
			teamup
				? { ...teamup, embed: '' }
				: {
						embed: trimmed,
						teamupProviderId: '',
						teamupFormId: '',
				  }
		);
		onClose();
	}
	return (
		<Modal
			title={ __( 'Form embed code', 'rise-landing-pages' ) }
			onRequestClose={ onClose }
			size="medium"
		>
			<TextareaControl
				label={ __( 'Embed code', 'rise-landing-pages' ) }
				help={
					canEmbed
						? __(
								'Paste the complete snippet from a trusted provider. Scripts run on the landing page and in page previews.',
								'rise-landing-pages'
						  )
						: __(
								'Paste a standard TeamUp lead form snippet. WordPress limits custom HTML to users with unfiltered HTML permission.',
								'rise-landing-pages'
						  )
				}
				value={ code }
				dir="ltr"
				spellCheck={ false }
				rows={ 10 }
				onChange={ setCode }
			/>
			{ teamup && (
				<Notice status="success" isDismissible={ false }>
					{ __(
						'TeamUp lead form detected. Only the provider and form IDs will be saved.',
						'rise-landing-pages'
					) }
				</Notice>
			) }
			{ invalid && (
				<Notice status="warning" isDismissible={ false }>
					{ canEmbed
						? __(
								'Paste HTML starting with a tag, including any scripts.',
								'rise-landing-pages'
						  )
						: __(
								'This is not a standard TeamUp lead form snippet.',
								'rise-landing-pages'
						  ) }
				</Notice>
			) }
			<div className="rise-lp-editor__button-toolbar-actions">
				<Button variant="tertiary" onClick={ onClose }>
					{ __( 'Cancel', 'rise-landing-pages' ) }
				</Button>
				<Button
					variant="primary"
					isDestructive={ ! trimmed }
					disabled={
						invalid || ( ! trimmed && ! embedCode( attributes ) )
					}
					onClick={ apply }
				>
					{ trimmed
						? __( 'Apply embed', 'rise-landing-pages' )
						: __( 'Remove embed', 'rise-landing-pages' ) }
				</Button>
			</div>
		</Modal>
	);
}

export default function Form( { attributes, setAttributes } ) {
	const [ open, setOpen ] = useState( false );
	const canEmbed = window.riseLandingEditor?.canEmbedHTML;
	const {
		layout,
		alignment,
		formWidth,
		formBackground,
		styleFields,
		teamupFormId,
		embed,
	} = attributes;
	const filled = !! ( teamupFormId || embed.trim() );
	const restricted = ! canEmbed && !! embed.trim();
	const editButton = (
		<Button
			className="rise-lp-editor__embed-button"
			variant="secondary"
			onClick={ () => setOpen( true ) }
			aria-haspopup="dialog"
		>
			{ filled
				? __( 'Edit embed code', 'rise-landing-pages' )
				: __( 'Add embed code', 'rise-landing-pages' ) }
		</Button>
	);
	return (
		<SectionFrame
			{ ...{ attributes, setAttributes } }
			title={ __( 'Form & HTML', 'rise-landing-pages' ) }
		>
			<InspectorControls>
				<PanelBody title={ __( 'Form layout', 'rise-landing-pages' ) }>
					<SelectControl
						label={ __( 'Layout', 'rise-landing-pages' ) }
						options={ layouts }
						value={ layout }
						onChange={ ( value ) =>
							setAttributes( { layout: value } )
						}
					/>
					{ layout !== 'only' && (
						<TextAlignmentControl
							{ ...{ attributes, setAttributes } }
						/>
					) }
					<RangeControl
						label={ __(
							'Maximum form width (px)',
							'rise-landing-pages'
						) }
						min={ 320 }
						max={ 1860 }
						step={ 10 }
						value={ formWidth }
						onChange={ ( value ) =>
							setAttributes( { formWidth: value } )
						}
					/>
					<SelectControl
						label={ __( 'Form background', 'rise-landing-pages' ) }
						value={ formBackground }
						options={ [
							{
								value: 'none',
								label: __( 'None', 'rise-landing-pages' ),
							},
							{
								value: 'surface',
								label: __(
									'Card colour',
									'rise-landing-pages'
								),
							},
							{
								value: 'white',
								label: __( 'White', 'rise-landing-pages' ),
							},
						] }
						onChange={ ( value ) =>
							setAttributes( { formBackground: value } )
						}
					/>
					{ ! teamupFormId && (
						<ToggleControl
							label={ __(
								'Use Rise form styles',
								'rise-landing-pages'
							) }
							help={ __(
								'Applies to HTML fields and submit buttons. Iframes keep their own styles.',
								'rise-landing-pages'
							) }
							checked={ styleFields }
							onChange={ ( value ) =>
								setAttributes( { styleFields: value } )
							}
						/>
					) }
					{ ! restricted && editButton }
				</PanelBody>
			</InspectorControls>
			<section
				className="rise-lp__section rise-lp__form"
				style={ { '--rise-form-width': `${ formWidth }px` } }
			>
				<div className="rise-lp__container">
					<div
						className={ `rise-lp__form-layout rise-lp__form-layout--${ layout } rise-lp__form-text--${ alignment }` }
					>
						{ layout !== 'only' && (
							<SectionHeading
								{ ...{ attributes, setAttributes } }
							/>
						) }
						<div
							className={ `rise-lp__form-embed rise-lp__form-embed--${ formBackground }` }
						>
							<div className="rise-lp-editor__form-placeholder">
								{ restricted ? (
									<Notice
										status="warning"
										isDismissible={ false }
									>
										{ __(
											'WordPress may remove this embed if you save. Ask an editor with unfiltered HTML permission to update this page.',
											'rise-landing-pages'
										) }
									</Notice>
								) : (
									<>
										<strong>
											{ teamupFormId
												? __(
														'TeamUp lead form',
														'rise-landing-pages'
												  )
												: __(
														'HTML embed',
														'rise-landing-pages'
												  ) }
										</strong>
										<span>
											{ filled
												? __(
														'Use Preview to see the live widget.',
														'rise-landing-pages'
												  )
												: __(
														'Paste your CRM form or widget code. Empty sections stay hidden.',
														'rise-landing-pages'
												  ) }
										</span>
										{ editButton }
									</>
								) }
							</div>
						</div>
					</div>
				</div>
			</section>
			{ open && (
				<EmbedDialog
					{ ...{ attributes, setAttributes, canEmbed } }
					onClose={ () => setOpen( false ) }
				/>
			) }
		</SectionFrame>
	);
}
