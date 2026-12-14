import { css } from '@emotion/react';
import {
	from,
	neutral,
	palette,
	space,
	textEgyptian17,
	textEgyptianBold17,
	textSans12,
	textSans17,
	textSansBold17,
} from '@guardian/source/foundations';
import { Button, Spinner } from '@guardian/source/react-components';
import { ErrorSummary } from '@guardian/source-development-kitchen/react-components';
import { capitalize } from 'lodash';
import type { ReactElement } from 'react';
import { useContext, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Ribbon } from '@/client/components/shared/Ribbon';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { getMaxNonDiscountedPrice } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import { DATE_FNS_LONG_OUTPUT_FORMAT, parseDate } from '@/shared/dates';
import { appendCorrectPluralisation } from '@/shared/generalTypes';
import { number2words } from '@/shared/numberUtils';
import {
	getBillingPeriodForDiscount,
	getMainPlan,
	isPaidSubscriptionPlan,
	MDA_TEST_USER_HEADER,
} from '@/shared/productResponse';
import { Heading } from '../../shared/Heading';
import { ProgressStepper } from '../../shared/ProgressStepper';
import type { CancellationPageTitleInterface } from '../CancellationContainer';
import {
	CancellationPageTitleContext,
	useCancellationContext,
} from '../CancellationContainer';

type OfferApiCallStatus = 'NOT_READY' | 'PENDING' | 'FAILED';

const stepperCss = css`
	margin: ${space[5]}px 0 ${space[8]}px;

	${from.tablet} {
		margin: ${space[8]}px 0 ${space[9]}px;
	}
`;

const yourOfferBoxCss = css`
	background-color: #fbf6ef;
	padding: ${space[4]}px ${space[6]}px;
	position: relative;
	h4 {
		${textSansBold17};
		margin: 0;
	}
	p {
		margin: 0;
	}
`;

const ribbonCss = css`
	position: absolute;
	top: 0;
	left: ${space[3]}px;
	transform: translateY(-50%);
	padding: 0 ${space[2]}px;
`;

const yourOfferBoxFlexCss = css`
	display: flex;
	flex-direction: column;
	${from.desktop} {
		flex-direction: row;
		gap: 1ch;
	}
`;

const percentageOfferRowCss = css`
	flex-direction: row;
	gap: 1ch;
`;

const percentageOfferSubText = css`
	${textSans12};
	color: ${neutral[38]};
	margin-top: ${space[2]}px;
`;

const strikethroughPriceCss = css`
	${textSans17};
	color: ${neutral[46]};
	margin: 0;
`;

const whatsNextTitleCss = css`
	${textEgyptianBold17};
	margin-top: ${space[6]}px;
	${from.desktop} {
		margin-top: ${space[8]}px;
	}
`;

const whatsNextListCss = css`
	${textEgyptian17};
	padding: 0;
	padding-inline-start: 14px;
	li + li {
		margin-top: ${space[3]}px;
	}
`;

const buttonsCtaHolder = css`
	margin: ${space[9]}px 0 ${space[6]}px;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: ${space[4]}px;

	${from.desktop} {
		flex-direction: row;
		align-items: center;
		gap: ${space[6]}px;
	}
`;

const ctaBtnCss = css`
	width: 100%;
	justify-content: center;
	${from.desktop} {
		width: fit-content;
	}
`;

const goBackCss = css`
	${textSans17};
	color: ${palette.brand[400]};
	text-decoration: underline;
	text-underline-offset: 4px;
	text-decoration-thickness: 1px;
`;

const termsCss = css`
	${textSans12};
	color: ${palette.neutral[46]};
	margin-top: ${space[3]}px;
`;

type OfferJourneyState = DiscountPreviewResponse & { caseId: string };

const hasOfferPreview = (state: unknown): state is OfferJourneyState => {
	if (!state || typeof state !== 'object') {
		return false;
	}
	const preview = state as Partial<OfferJourneyState>;
	return (
		typeof preview.caseId === 'string' &&
		preview.caseId.trim().length > 0 &&
		typeof preview.firstDiscountedPaymentDate === 'string' &&
		typeof preview.nextNonDiscountedPaymentDate === 'string' &&
		typeof preview.upToPeriods === 'number' &&
		typeof preview.discountPercentage === 'number' &&
		Array.isArray(preview.nonDiscountedPayments)
	);
};

export const SelfServeCancellationOfferReview = () => {
	const location = useLocation();
	const navigate = useNavigate();
	const routerState = hasOfferPreview(location.state) ? location.state : null;
	const { productDetail, productType } = useCancellationContext();
	const pageTitleContext = useContext(
		CancellationPageTitleContext,
	) as Partial<CancellationPageTitleInterface>;
	const [performingDiscountStatus, setPerformingDiscountStatus] =
		useState<OfferApiCallStatus>('NOT_READY');

	useEffect(() => {
		pageTitleContext.setPageTitle?.('Manage subscription');
	}, [pageTitleContext]);

	const confirmBtnIconProps: {
		icon?: ReactElement;
		iconSide?: 'right';
		disabled?: true;
		['aria-disabled']?: true;
	} = {};
	if (performingDiscountStatus === 'PENDING') {
		confirmBtnIconProps.icon = <Spinner size="xsmall" />;
		confirmBtnIconProps.iconSide = 'right';
		confirmBtnIconProps.disabled = true;
		confirmBtnIconProps['aria-disabled'] = true;
	}

	if (!routerState) {
		return <Navigate to="../review" replace />;
	}

	const mainPlan = getMainPlan(productDetail.subscription);
	const billingPeriodForDiscount = getBillingPeriodForDiscount(
		productDetail.subscription,
	);
	const billingPeriod =
		billingPeriodForDiscount ||
		(isPaidSubscriptionPlan(mainPlan) ? mainPlan.billingPeriod : '');
	const offerPeriodWord = number2words(routerState.upToPeriods);
	const offerPeriodType = appendCorrectPluralisation(
		routerState.upToPeriodsType,
		routerState.upToPeriods,
	);
	const productName = productType.productTitle(
		isPaidSubscriptionPlan(mainPlan) ? mainPlan : undefined,
	);
	const offerProductName =
		productType.productType === 'supporterplus' ||
		productType.productType === 'digipack'
			? `${productType.productTitle()} subscription`
			: capitalize(productType.friendlyName);
	const offerIsPercentage = routerState.discountPercentage < 100;
	const firstDiscountedPaymentDate = parseDate(
		routerState.firstDiscountedPaymentDate,
		'yyyy-MM-dd',
	).dateStr(DATE_FNS_LONG_OUTPUT_FORMAT);
	const nextNonDiscountedPaymentDate = parseDate(
		routerState.nextNonDiscountedPaymentDate,
		'yyyy-MM-dd',
	).dateStr(DATE_FNS_LONG_OUTPUT_FORMAT);
	const humanReadablePrice = getMaxNonDiscountedPrice(
		routerState.nonDiscountedPayments,
		true,
	);
	const resumedPrice = isPaidSubscriptionPlan(mainPlan)
		? `${mainPlan.currency}${humanReadablePrice}/${billingPeriod}`
		: '';
	const percentageOfferPayment = isPaidSubscriptionPlan(mainPlan)
		? billingPeriod === 'year'
			? `You will pay ${mainPlan.currency}${routerState.discountedPrice} for the next ${routerState.upToPeriods} ${offerPeriodType}, then ${mainPlan.currency}${humanReadablePrice} per year`
			: `You will pay ${mainPlan.currency}${routerState.discountedPrice} per ${billingPeriod} for ${routerState.upToPeriods} ${offerPeriodType}, then ${mainPlan.currency}${humanReadablePrice} per ${billingPeriod}`
		: '';

	const handleConfirmClick = async () => {
		if (performingDiscountStatus === 'PENDING') {
			return;
		}
		setPerformingDiscountStatus('PENDING');

		try {
			const response = await fetchWithDefaultParameters(
				'/api/discounts/apply-discount',
				{
					method: 'POST',
					body: JSON.stringify({
						subscriptionNumber:
							productDetail.subscription.subscriptionId,
					}),
					headers: {
						'Content-Type': 'application/json',
						[MDA_TEST_USER_HEADER]: `${productDetail.isTestUser}`,
					},
				},
			);

			if (response.ok) {
				navigate('../offer-confirmed', {
					state: routerState,
				});
			} else {
				setPerformingDiscountStatus('FAILED');
			}
		} catch {
			setPerformingDiscountStatus('FAILED');
		}
	};

	return (
		<>
			<ProgressStepper
				steps={[{}, {}, { isCurrentStep: true }]}
				additionalCSS={stepperCss}
			/>
			<Heading
				borderless
				cssOverrides={css`
					margin-bottom: ${space[6]}px;
				`}
			>
				Your offer
			</Heading>
			<div
				css={[
					yourOfferBoxCss,
					offerIsPercentage &&
						css`
							padding-top: ${space[6]}px;
						`,
				]}
			>
				{offerIsPercentage && (
					<Ribbon
						copy={`${routerState.discountPercentage}% off`}
						ribbonColour={palette.news[400]}
						copyColour={palette.neutral[100]}
						roundedCornersLeft
						roundedCornersRight
						withoutTail
						small
						additionalCss={ribbonCss}
					/>
				)}
				<div
					css={[
						yourOfferBoxFlexCss,
						offerIsPercentage && percentageOfferRowCss,
					]}
				>
					{isPaidSubscriptionPlan(mainPlan) && (
						<p css={strikethroughPriceCss}>
							<s>
								{mainPlan.currency}
								{humanReadablePrice}/{billingPeriod}
							</s>
						</p>
					)}
					<h4>
						{offerIsPercentage && isPaidSubscriptionPlan(mainPlan)
							? `${mainPlan.currency}${routerState.discountedPrice}/${billingPeriod}`
							: `${capitalize(
									offerPeriodWord,
							  )} ${offerPeriodType} of ${productName} for free`}
					</h4>
				</div>
				{offerIsPercentage && <p>For your {offerProductName}</p>}
			</div>
			{offerIsPercentage && isPaidSubscriptionPlan(mainPlan) && (
				<p css={percentageOfferSubText}>{percentageOfferPayment}</p>
			)}
			<h3 css={whatsNextTitleCss}>
				If you choose to keep supporting us:
			</h3>
			<ul css={whatsNextListCss}>
				<li>
					Your offer will begin on your next renewal date:{' '}
					{firstDiscountedPaymentDate}
				</li>
				<li>
					After your offer period ends, from{' '}
					{nextNonDiscountedPaymentDate}, you will be charged{' '}
					{resumedPrice}, unless you cancel
				</li>
				<li>You can cancel your auto-renewal at any time</li>
			</ul>
			{performingDiscountStatus === 'FAILED' && (
				<ErrorSummary
					cssOverrides={css`
						margin-top: ${space[9]}px;
					`}
					message="Unable to complete request"
					context={
						<>
							We're sorry, but we couldn't complete your request
							at this time.
							<br />
							Please try again later. If the problem persists,
							contact our support team for assistance.
							<br />
							<Link to="/">Return to your account</Link>
						</>
					}
				/>
			)}
			<div css={buttonsCtaHolder}>
				<Button
					cssOverrides={ctaBtnCss}
					{...confirmBtnIconProps}
					onClick={() => {
						void handleConfirmClick();
					}}
				>
					Confirm your offer
				</Button>
				<Link to="../review" css={goBackCss}>
					Go back
				</Link>
			</div>
			{isPaidSubscriptionPlan(mainPlan) && !offerIsPercentage && (
				<p css={termsCss}>
					If you cancel during the free period, you will lose access
					to your benefits on the day you usually take payment. If you
					cancel after the free period, your subscription will end at
					the end of your current {billingPeriod}ly payment period.
				</p>
			)}
			{isPaidSubscriptionPlan(mainPlan) && offerIsPercentage && (
				<p css={termsCss}>
					If you take up the {routerState.discountPercentage}% off
					offer and cancel during that {billingPeriod}, you will lose
					access to your benefits at the end of the {billingPeriod}.
					If you cancel after the offer, when your {resumedPrice}{' '}
					payment automatically resumes, your subscription will end at
					the end of your current {billingPeriod}ly payment period
				</p>
			)}
		</>
	);
};
