import { css } from '@emotion/react';
import {
	between,
	from,
	palette,
	space,
	textEgyptian17,
	textEgyptianBold17,
	textSansBold17,
} from '@guardian/source/foundations';
import {
	Button,
	LinkButton,
	SvgInfoRound,
} from '@guardian/source/react-components';
import { useContext, useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { DATE_FNS_LONG_OUTPUT_FORMAT, parseDate } from '@/shared/dates';
import { BenefitsSection } from '../../shared/benefits/BenefitsSection';
import { DownloadAppCta } from '../../shared/DownloadAppCta';
import { DownloadFeastAppCtaWithIcon } from '../../shared/DownloadFeastAppCtaWithIcon';
import { Heading } from '../../shared/Heading';
import type { CancellationPageTitleInterface } from '../CancellationContainer';
import {
	CancellationPageTitleContext,
	useCancellationContext,
} from '../CancellationContainer';
import { getUpdateCasePromise } from '../caseUpdate';
import { SelfServeCancellationDigitalPlusOfferConfirmed } from './selfServeCancellationDigitalPlusOfferConfirmed';
import {
	isDigitalPlusProduct,
	isRecurringContributionProduct,
} from './selfServeCancellationFeature';

const standfirstCss = css`
	${textEgyptian17};
	color: ${palette.neutral[7]};
	margin-top: 0;
`;

const nextStepsCss = css`
	margin: ${space[4]}px 0 ${space[8]}px;
	h4 {
		${textEgyptianBold17};
		margin: 0;
	}
	ul {
		${textEgyptian17};
		padding: 0;
		padding-inline-start: 14px;
		margin: ${space[3]}px 0 0;
		line-height: 1.8rem;
	}
	${from.desktop} {
		margin: ${space[6]}px 0 ${space[8]}px;
	}
`;

const benefitsCss = css`
	display: flex;
	flex-direction: column;
	background-color: ${palette.culture[800]};
	padding: ${space[1]}px ${space[3]}px ${space[3]}px;
	h4 {
		${textSansBold17};
		margin: 0;
	}
	ul {
		margin-top: ${space[4]}px;
	}
	${from.desktop} {
		flex-direction: row;
		justify-content: space-between;
		padding: 0;
		picture {
			order: 2;
		}
	}
`;

const pictureAlignmentCss = css`
	display: flex;
	justify-content: center;
	align-items: flex-end;
	${between.desktop.and.leftCol} {
		align-items: center;
	}
	${from.leftCol} {
		max-width: 361px;
	}
`;

const benefitsLeftSideCss = css`
	margin-top: ${space[3]}px;
	${from.desktop} {
		margin-top: 0;
		padding: ${space[6]}px;
	}
`;

const appAdCss = css`
	margin-top: ${space[5]}px;
	${from.desktop} {
		margin-top: ${space[6]}px;
	}
`;

const dontForgetCss = css`
	display: flex;
	gap: ${space[2]}px;
	margin-top: ${space[6]}px;
	border: 1px solid ${palette.neutral[86]};
	padding: ${space[4]}px ${space[4]}px ${space[4]}px ${space[3]}px;
	svg {
		flex-shrink: 0;
	}
	p {
		margin: 0;
	}
	${from.desktop} {
		padding: ${space[4]}px ${space[4]}px ${space[4]}px ${space[5]}px;
	}
`;

const onwardJourneyBtnsContainerCss = css`
	display: flex;
	flex-direction: column;
	gap: ${space[5]}px;
	margin-top: ${space[12]}px;
	${from.phablet} {
		flex-direction: row;
		gap: ${space[4]}px;
	}
`;

const buttonCentredCss = css`
	width: 100%;
	justify-content: center;
	margin: 0;
	${from.desktop} {
		width: fit-content;
	}
`;

const hasOfferPreview = (state: unknown): state is DiscountPreviewResponse => {
	if (!state || typeof state !== 'object') {
		return false;
	}
	const preview = state as Partial<DiscountPreviewResponse>;
	return (
		typeof preview.upToPeriods === 'number' &&
		typeof preview.upToPeriodsType === 'string' &&
		typeof preview.discountPercentage === 'number' &&
		typeof preview.firstDiscountedPaymentDate === 'string'
	);
};

export const SelfServeCancellationOfferConfirmed = () => {
	const location = useLocation();
	const navigate = useNavigate();
	const routerState = hasOfferPreview(location.state) ? location.state : null;
	const { productDetail, productType } = useCancellationContext();
	const pageTitleContext = useContext(
		CancellationPageTitleContext,
	) as Partial<CancellationPageTitleInterface>;
	const hasSavedOffer = useRef(false);
	const productName = productType.productTitle();

	useEffect(() => {
		if (!routerState) {
			return;
		}
		pageTitleContext.setPageTitle?.(
			isDigitalPlusProduct(productType)
				? 'Your subscription'
				: 'Confirmation',
		);
		if (hasSavedOffer.current) {
			return;
		}
		hasSavedOffer.current = true;
		const caseId = useSelfServeCancellationStore.getState().caseId;
		const pauseInstead = isRecurringContributionProduct(productType);
		void getUpdateCasePromise(
			productDetail.isTestUser,
			pauseInstead ? '_PAUSE' : '_OFFER',
			caseId,
			pauseInstead
				? {
						Description: 'User paused instead of cancelling',
						Subject: `Online Cancellation Save Discount - Pause for ${routerState.upToPeriods} ${routerState.upToPeriodsType}`,
				  }
				: {
						Description: 'User took offer instead of cancelling',
						Subject: `Online Cancellation Save Discount - ${
							routerState.discountPercentage < 100
								? `${routerState.discountPercentage}% off`
								: 'Free'
						} for ${routerState.upToPeriods} ${
							routerState.upToPeriodsType
						}`,
				  },
		);
	}, [pageTitleContext, productDetail.isTestUser, productType, routerState]);

	if (!routerState) {
		return <Navigate to="../review" replace />;
	}

	if (isDigitalPlusProduct(productType)) {
		return (
			<SelfServeCancellationDigitalPlusOfferConfirmed
				preview={routerState}
				productDetail={productDetail}
			/>
		);
	}

	const offerIsPercentage = routerState.discountPercentage < 100;
	const isContribution = isRecurringContributionProduct(productType);
	const firstDiscountedPaymentDate = parseDate(
		routerState.firstDiscountedPaymentDate,
		'yyyy-MM-dd',
	).dateStr(DATE_FNS_LONG_OUTPUT_FORMAT);

	return (
		<>
			<Heading
				borderless
				cssOverrides={css`
					margin: ${space[8]}px 0 ${space[2]}px;
				`}
			>
				Thank you for choosing to stay with us
			</Heading>
			<h3 css={standfirstCss}>
				{offerIsPercentage
					? 'Your valued support powers independent journalism.'
					: 'Your support will continue to power our independent journalism.'}
			</h3>
			<div css={nextStepsCss}>
				<h4>What happens next?</h4>
				<ul>
					<li>
						You will receive an email confirming the details of your
						offer
					</li>
					<li>
						{offerIsPercentage
							? `You will continue enjoying all the benefits of your ${productName} subscription.`
							: `You can continue enjoying all the benefits of your ${productName} subscription`}
					</li>
					{offerIsPercentage && (
						<li>
							You will be billed at a discounted rate on{' '}
							{firstDiscountedPaymentDate}
						</li>
					)}
				</ul>
			</div>
			{!isContribution && (
				<div css={benefitsCss}>
					<picture css={pictureAlignmentCss}>
						<source
							srcSet="https://media.guim.co.uk/4642d75e4282cf62980b6aa60eb5f710a6795e82/0_0_1444_872/1000.png"
							media="(min-width: 1140px)"
						/>
						<source
							srcSet="https://media.guim.co.uk/7a20e5ce7fd500ec7bac3ec372d7d1e041f5bfe5/0_0_1252_1100/500.png"
							media="(min-width: 980px) and (max-width: 1139px)"
						/>
						<img
							src="https://media.guim.co.uk/63d17ee19313703129fbbeacceaafcd6d1cc1014/0_0_1404_716/500.png"
							alt=""
						/>
					</picture>
					<div css={benefitsLeftSideCss}>
						<h4>
							{offerIsPercentage
								? 'With your offer, you will continue to enjoy:'
								: 'With your offer, you can continue to enjoy:'}
						</h4>
						<BenefitsSection
							small
							benefits={[
								{
									description:
										'Unlimited access to the Guardian app',
								},
								{
									description:
										'Ad-free reading across all your devices',
								},
								{
									description:
										'Exclusive supporter newsletter',
								},
								{
									description:
										"Far fewer asks for support when you're signed in",
								},
							]}
						/>
					</div>
				</div>
			)}
			{!isContribution && <DownloadAppCta additionalCss={appAdCss} />}
			{!isContribution && (
				<DownloadFeastAppCtaWithIcon additionalCss={appAdCss} />
			)}
			<div css={dontForgetCss}>
				<SvgInfoRound
					size="small"
					theme={{ fill: palette.brand[400] }}
				/>
				<p>
					Don't forget to sign in on all your devices to enjoy your
					benefits.
				</p>
			</div>
			<div css={onwardJourneyBtnsContainerCss}>
				<LinkButton
					href="https://theguardian.com"
					priority="primary"
					cssOverrides={buttonCentredCss}
				>
					Continue reading the Guardian
				</LinkButton>
				<Button
					cssOverrides={buttonCentredCss}
					priority="tertiary"
					onClick={() => navigate('/')}
				>
					Return to your account
				</Button>
			</div>
		</>
	);
};
