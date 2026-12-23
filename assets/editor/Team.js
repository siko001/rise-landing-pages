import { MediaUpload, MediaUploadCheck } from '@wordpress/block-editor';
import {
	Button,
	FocalPointPicker,
	Modal,
	SelectControl,
	TextControl,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { BODY_FORMATS, HEADING_FORMATS } from './common';
import { LandingRichText as RichText } from './outline-format';

const readMore = __( 'Read more', 'rise-landing-pages' );
const hasText = ( value ) => !! value?.replace( /<[^>]*>|&nbsp;/gi, '' ).trim();

export function TeamLayoutControls( { attributes, setAttributes } ) {
	return (
		<>
			<SelectControl
				label={ __( 'Image aspect ratio', 'rise-landing-pages' ) }
				value={ attributes.teamImageRatio }
				options={ [
					{
						value: '4:5',
						label: __( 'Portrait (4:5)', 'rise-landing-pages' ),
					},
					{
						value: '5:6',
						label: __( 'Portrait (5:6)', 'rise-landing-pages' ),
					},
					{
						value: '3:4',
						label: __( 'Portrait (3:4)', 'rise-landing-pages' ),
					},
					{
						value: '1:1',
						label: __( 'Square (1:1)', 'rise-landing-pages' ),
					},
					{
						value: '4:3',
						label: __( 'Landscape (4:3)', 'rise-landing-pages' ),
					},
					{
						value: '3:2',
						label: __( 'Landscape (3:2)', 'rise-landing-pages' ),
					},
					{
						value: 'original',
						label: __(
							'Original proportions',
							'rise-landing-pages'
						),
					},
				] }
				onChange={ ( teamImageRatio ) =>
					setAttributes( { teamImageRatio } )
				}
			/>
			{ attributes.teamImageRatio !== 'original' && (
				<SelectControl
					label={ __( 'Image fit', 'rise-landing-pages' ) }
					value={ attributes.teamImageFit }
					options={ [
						{
							value: 'cover',
							label: __( 'Fill and crop', 'rise-landing-pages' ),
						},
						{
							value: 'contain',
							label: __(
								'Show full image',
								'rise-landing-pages'
							),
						},
					] }
					onChange={ ( teamImageFit ) =>
						setAttributes( { teamImageFit } )
					}
				/>
			) }
			<TextControl
				label={ __( 'Biography button text', 'rise-landing-pages' ) }
				help={ __(
					'The button only appears for members with a biography.',
					'rise-landing-pages'
				) }
				value={ attributes.biographyLabel }
				placeholder={ readMore }
				onChange={ ( biographyLabel ) =>
					setAttributes( { biographyLabel } )
				}
			/>
		</>
	);
}

function BiographyButton( { item, onChange, buttonLabel, sidebar } ) {
	const [ open, setOpen ] = useState( false );
	const filled = hasText( item.biography );
	const label = filled
		? __( 'Edit biography', 'rise-landing-pages' )
		: __( 'Add biography', 'rise-landing-pages' );
	return (
		<>
			{ sidebar || ! filled ? (
				<Button variant="secondary" onClick={ () => setOpen( true ) }>
					{ label }
				</Button>
			) : (
				<button
					type="button"
					className="rise-lp__team-more"
					aria-haspopup="dialog"
					onClick={ () => setOpen( true ) }
				>
					{ buttonLabel?.trim() || readMore }
				</button>
			) }
			{ open && (
				<Modal
					title={ __( 'Biography', 'rise-landing-pages' ) }
					onRequestClose={ () => setOpen( false ) }
					size="medium"
				>
					<RichText
						tagName="div"
						className="rise-lp-editor__biography-field"
						value={ item.biography || '' }
						placeholder={ __(
							'Write the full biography…',
							'rise-landing-pages'
						) }
						aria-label={ __(
							'Full biography',
							'rise-landing-pages'
						) }
						allowedFormats={ BODY_FORMATS }
						onChange={ ( biography ) => onChange( { biography } ) }
					/>
					<Button
						variant="primary"
						onClick={ () => setOpen( false ) }
					>
						{ __( 'Done', 'rise-landing-pages' ) }
					</Button>
					{ ! filled && hasText( item.description ) && (
						<Button
							variant="tertiary"
							onClick={ () =>
								onChange( { biography: item.description } )
							}
						>
							{ __(
								'Copy from short description',
								'rise-landing-pages'
							) }
						</Button>
					) }
				</Modal>
			) }
		</>
	);
}

const canCrop = ( attributes ) =>
	attributes.teamImageRatio !== 'original' &&
	attributes.teamImageFit !== 'contain';

const photoFields = ( media ) => ( {
	mediaType: 'image',
	imageId: media?.id || 0,
	imageUrl: media?.url || '',
	imageAlt: media?.alt || '',
	focalX: 50,
	focalY: 35,
} );

function PhotoButton( { item, onChange } ) {
	const photo = item.mediaType !== 'video' && item.imageUrl;
	return (
		<MediaUploadCheck>
			<MediaUpload
				allowedTypes={ [ 'image' ] }
				value={ item.imageId }
				onSelect={ ( media ) => onChange( photoFields( media ) ) }
				render={ ( { open } ) => (
					<Button
						variant="secondary"
						icon="format-image"
						onClick={ open }
					>
						{ photo
							? __( 'Replace photo', 'rise-landing-pages' )
							: __( 'Choose photo', 'rise-landing-pages' ) }
					</Button>
				) }
			/>
		</MediaUploadCheck>
	);
}

export function TeamMemberControls( { attributes, item, onChange } ) {
	const photo = item.mediaType !== 'video' && item.imageUrl;
	return (
		<>
			<div className="rise-lp-editor__media-control">
				<p className="rise-lp-editor__control-label">
					{ __( 'Profile photo', 'rise-landing-pages' ) }
				</p>
				{ photo &&
					( canCrop( attributes ) ? (
						<FocalPointPicker
							url={ photo }
							value={ {
								x: ( item.focalX ?? 50 ) / 100,
								y: ( item.focalY ?? 35 ) / 100,
							} }
							onChange={ ( { x, y } ) =>
								onChange( {
									focalX: Math.round( x * 100 ),
									focalY: Math.round( y * 100 ),
								} )
							}
						/>
					) : (
						<img
							className="rise-lp-editor__media-preview"
							src={ photo }
							alt=""
						/>
					) ) }
				<PhotoButton item={ item } onChange={ onChange } />
				{ photo && (
					<>
						<Button
							variant="tertiary"
							isDestructive
							onClick={ () => onChange( photoFields( null ) ) }
						>
							{ __( 'Remove photo', 'rise-landing-pages' ) }
						</Button>
						<TextControl
							label={ __(
								'Alternative text',
								'rise-landing-pages'
							) }
							value={ item.imageAlt || '' }
							onChange={ ( imageAlt ) =>
								onChange( { imageAlt } )
							}
						/>
					</>
				) }
			</div>
			<BiographyButton sidebar item={ item } onChange={ onChange } />
		</>
	);
}

export function TeamCard( { attributes, item, index, onChange } ) {
	const ratio = attributes.teamImageRatio || '4:5';
	const position = canCrop( attributes )
		? `${ item.focalX ?? 50 }% ${ item.focalY ?? 35 }%`
		: '50% 50%';
	return (
		<>
			{ item.imageUrl && item.mediaType !== 'video' ? (
				<div
					className="rise-lp__service-media"
					style={ {
						'--rise-team-ratio':
							ratio === 'original'
								? 'auto'
								: ratio.replace( ':', ' / ' ),
						'--rise-team-fit': attributes.teamImageFit || 'cover',
						'--rise-team-position': position,
					} }
				>
					<img
						className="rise-lp__service-image"
						src={ item.imageUrl }
						alt={ item.imageAlt || '' }
					/>
				</div>
			) : (
				<PhotoButton item={ item } onChange={ onChange } />
			) }
			<div className="rise-lp__service-content">
				<RichText
					tagName="h3"
					className="rise-lp__card-title"
					value={ item.title || '' }
					placeholder={ __( 'Name', 'rise-landing-pages' ) }
					aria-label={ sprintf(
						/* translators: %d: team member position. */
						__( 'Team member %d name', 'rise-landing-pages' ),
						index + 1
					) }
					allowedFormats={ HEADING_FORMATS }
					onChange={ ( title ) => onChange( { title } ) }
				/>
				<RichText
					tagName="p"
					className="rise-lp__team-role"
					value={ item.role || '' }
					placeholder={ __( 'Role', 'rise-landing-pages' ) }
					aria-label={ sprintf(
						/* translators: %d: team member position. */
						__( 'Team member %d role', 'rise-landing-pages' ),
						index + 1
					) }
					allowedFormats={ [] }
					onChange={ ( role ) => onChange( { role } ) }
				/>
				<RichText
					tagName="p"
					className="rise-lp__card-copy"
					value={ item.description || '' }
					placeholder={ __(
						'Short description',
						'rise-landing-pages'
					) }
					aria-label={ sprintf(
						/* translators: %d: team member position. */
						__(
							'Team member %d short description',
							'rise-landing-pages'
						),
						index + 1
					) }
					allowedFormats={ BODY_FORMATS }
					onChange={ ( description ) => onChange( { description } ) }
				/>
				<BiographyButton
					item={ item }
					onChange={ onChange }
					buttonLabel={ attributes.biographyLabel }
				/>
			</div>
		</>
	);
}
