import { css } from '@emotion/react';
import {
	from,
	palette,
	space,
	textEgyptian17,
} from '@guardian/source/foundations';
import { Button } from '@guardian/source/react-components';
import { useContext, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { measure } from '@/client/styles/typography';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { DATE_FNS_LONG_OUTPUT_FORMAT, parseDate } from '@/shared/dates';
import { GROUPED_PRODUCT_TYPES } from '@/shared/productTypes';
import type { DeliveryRecordDetail } from '../../delivery/records/deliveryRecordsApi';
import type { OutstandingHolidayStop } from '../../holiday/HolidayStopApi';
import { Heading } from '../../shared/Heading';
import { ProgressStepper } from '../../shared/ProgressStepper';
import type { CancellationPageTitleInterface } from '../CancellationContainer';
import {
	CancellationPageTitleContext,
	useCancellationContext,
} from '../CancellationContainer';
import type { OptionalCancellationReasonId } from '../cancellationReason';
import { SelfServeCancellationConfirm } from '../selfServeCancellation/selfServeCancellationConfirm';
import {
	isGuardianAdLiteProduct,
	isSelfServeCancellationJourneyEnabled,
} from '../selfServeCancellation/selfServeCancellationFeature';

interface RouterSate extends DiscountPreviewResponse {
	selectedReasonId: OptionalCancellationReasonId;
	cancellationPolicy: string;
	caseId: string;
	holidayStops?: OutstandingHolidayStop[];
	deliveryCredits?: DeliveryRecordDetail[];
	eligibleForFreePeriodOffer: boolean;
}

const headingWithContentAbove = css`
	margin-bottom: ${space[6]}px;
`;
const headingWithoutContentAbove = css`
	margin: ${space[9]}px 0 ${space[6]}px;
`;

const copyCss = css`
	${textEgyptian17};
`;

const youllLoseList = css`
	padding: 0;
	padding-inline-start: 14px;
	li + li {
		margin-top: ${space[3]}px;
	}
`;

const loseDateCss = css`
	:before {
		content: '';
		display: block;
		width: 100%;
		max-width: 580px;
		height: 1px;
		background-color: ${palette.neutral[86]};
		margin: ${space[6]}px 0;
	}
	margin: 0;
`;

const buttonsCtaHolder = css`
	margin-top: ${space[8]}px;
	display: flex;
	flex-direction: column;
	gap: ${space[2]}px;

	${from.phablet} {
		flex-direction: row;
		gap: ${space[6]}px;
		margin-top: ${space[9]}px;
	}
`;

const ctaBtnCss = css`
	width: 100%;
	justify-content: center;
	${from.phablet} {
		width: fit-content;
	}
`;

export const ConfirmCancellation = () => {
	const location = useLocation();
	const routerState = location.state as RouterSate | null;
	const navigate = useNavigate();

	const cancellationContext = useCancellationContext();

	const productDetail = cancellationContext.productDetail;
	const productType = cancellationContext.productType;

	const pageTitleContext = useContext(
		CancellationPageTitleContext,
	) as CancellationPageTitleInterface;

	const subscription = productDetail.subscription;
	const isSelfServeCancellation = isSelfServeCancellationJourneyEnabled(
		productType,
		productDetail,
	);
	const isAdLiteSelfServe =
		isGuardianAdLiteProduct(productType) && isSelfServeCancellation;
	const groupedFriendlyName = isSelfServeCancellation
		? null
		: GROUPED_PRODUCT_TYPES[productType.groupedProductType].friendlyName;

	const productIsSubscription = productType.productType === 'supporterplus'; // will we migrate other product like Guardian weekly over to this cancellation flow at some point?
	const productIsContribution = productType.productType === 'contributions';
	const productIsGuardianAdLite =
		productType.productType === 'guardianadlite';

	const isInTrialPeriod = subscription.trialLength > 0;

	useEffect(() => {
		if (isAdLiteSelfServe) {
			return;
		}
		pageTitleContext.setPageTitle(
			isSelfServeCancellation
				? 'Manage subscription'
				: `Cancel ${groupedFriendlyName}`,
		);
	}, [
		groupedFriendlyName,
		isAdLiteSelfServe,
		isSelfServeCancellation,
		pageTitleContext,
	]);

	if (isAdLiteSelfServe) {
		return <Navigate to=".." />;
	}

	if (isSelfServeCancellation) {
		return (
			<SelfServeCancellationConfirm
				productDetail={productDetail}
				productType={productType}
			/>
		);
	}

	if (!routerState) {
		return <Navigate to="../" />;
	}

	const progressStepperArray = [
		{},
		{},
		{ isCurrentStep: !routerState.eligibleForFreePeriodOffer },
		{ isCurrentStep: !!routerState.eligibleForFreePeriodOffer },
	];

	return (
		<>
			{productType.cancellation?.reasons && (
				<ProgressStepper
					steps={progressStepperArray}
					additionalCSS={css`
						margin: ${space[8]}px 0 ${space[9]}px;
					`}
				/>
			)}
			<Heading
				borderless
				cssOverrides={[
					measure.heading,
					productType.cancellation?.reasons
						? headingWithContentAbove
						: headingWithoutContentAbove,
				]}
			>
				{productIsGuardianAdLite
					? `Cancel your ${productType.productTitle()} subscription`
					: 'Is this really goodbye?'}
			</Heading>
			<div css={copyCss}>
				{(productIsSubscription && (
					<>
						<p>
							If you confirm your cancellation, you will lose the
							following benefits:
						</p>
						<ul css={youllLoseList}>
							<li>Unlimited access to the Guardian app</li>
							<li>Ad-free reading across all your devices</li>
							<li>Exclusive supporter newsletter</li>
							<li>
								Far fewer asks for support when you're signed in
							</li>
						</ul>
						{subscription.potentialCancellationDate && (
							<p css={loseDateCss}>
								You will no longer have access to these benefits
								from{' '}
								{parseDate(
									subscription.potentialCancellationDate,
									'yyyy-MM-dd',
								).dateStr(DATE_FNS_LONG_OUTPUT_FORMAT)}
								.
							</p>
						)}
					</>
				)) ||
					(productIsContribution && (
						<p>
							If you confirm your cancellation, you will no longer
							be supporting the Guardian's reader-funded
							journalism.
						</p>
					)) ||
					(productIsGuardianAdLite && (
						<>
							<p>
								If you confirm your cancellation you will start
								to see personalised advertising on the Guardian
								website across your devices from{' '}
								{!isInTrialPeriod &&
								subscription.potentialCancellationDate
									? parseDate(
											subscription.potentialCancellationDate,
											'yyyy-MM-dd',
									  ).dateStr(DATE_FNS_LONG_OUTPUT_FORMAT)
									: 'now on'}
								.
							</p>
						</>
					))}
				<div css={buttonsCtaHolder}>
					<Button
						cssOverrides={ctaBtnCss}
						onClick={() => {
							navigate('../confirmed', {
								state: routerState,
							});
						}}
					>
						Confirm cancellation
					</Button>
					<Button
						cssOverrides={ctaBtnCss}
						priority="tertiary"
						onClick={() => {
							navigate('/');
						}}
					>
						{productIsSubscription || productIsGuardianAdLite
							? 'Keep my subscription'
							: 'Keep supporting'}
					</Button>
				</div>
			</div>
		</>
	);
};
