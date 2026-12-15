import { css } from '@emotion/react';
import {
	from,
	headlineBold24,
	headlineBold28,
	neutral,
	space,
	textEgyptian17,
	textSans17,
	textSansBold20,
} from '@guardian/source/foundations';
import {
	Button,
	Stack,
	SvgTickRound,
	themeButtonReaderRevenueBrand,
} from '@guardian/source/react-components';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { getMaxNonDiscountedPrice } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import { formatAmount } from '@/client/utilities/utils';
import type { MonthsOrYears } from '@/shared/dates';
import { appendCorrectPluralisation } from '@/shared/generalTypes';
import {
	getBillingPeriodForDiscount,
	getMainPlan,
	isPaidSubscriptionPlan,
	MDA_TEST_USER_HEADER,
} from '@/shared/productResponse';
import { Spinner } from '../../../shared/Spinner';
import { benefitsCss } from '../../shared/benefits/BenefitsStyles';
import { ProgressStepper } from '../../shared/ProgressStepper';
import { useCancellationContext } from '../CancellationContainer';
import { getProgressCopy } from './selfServeCancellationCopy';

type OfferStatus = 'loading' | 'ready';

const digitalPlusOfferBenefits = [
	'Continue to share your extra accounts and keep giving access to your friends and family',
	'Keep all your supporter extras, including unlimited and uninterrupted ad-free reading on our website and in our apps',
];

const stepperCss = css`
	margin: ${space[5]}px 0 ${space[8]}px;

	${from.tablet} {
		margin: ${space[8]}px 0 ${space[9]}px;
	}
`;

const titleCss = css`
	${headlineBold24};
	margin: 0 0 ${space[2]}px;

	${from.tablet} {
		${headlineBold28};
	}
`;

const standfirstCss = css`
	${textEgyptian17};
	color: ${neutral[7]};
	margin: 0 0 ${space[5]}px;
`;

const offerBoxCss = css`
	background-color: #f3f7fe;
	border-radius: 4px;
	padding: ${space[4]}px;
	margin-bottom: ${space[6]}px;
`;

const offerHeadingCss = css`
	${textSansBold20};
	margin: 0 0 ${space[3]}px;
`;

const benefitCopyCss = css`
	padding-top: ${space[1]}px;
`;

const offerButtonCss = css`
	justify-content: center;
	margin-top: ${space[5]}px;

	${from.desktop} {
		align-self: flex-start;
		width: fit-content;
	}
`;

const cancelPromptCss = css`
	${textSansBold20};
	margin: 0 0 ${space[4]}px;
`;

const sanitizeOfferData = (
	offerData: DiscountPreviewResponse,
): DiscountPreviewResponse => {
	if (!offerData.upToPeriodsType) {
		return offerData;
	}
	return {
		...offerData,
		upToPeriodsType: appendCorrectPluralisation(
			offerData.upToPeriodsType,
			offerData.upToPeriods,
		) as MonthsOrYears,
	};
};

const offerDuration = (preview: DiscountPreviewResponse) =>
	`${preview.upToPeriods} ${preview.upToPeriodsType}`;

const priceLine = (
	preview: DiscountPreviewResponse,
	currency: string,
	billingPeriod: string,
) => {
	const discountedPrice = formatAmount(preview.discountedPrice);
	const regularPrice = getMaxNonDiscountedPrice(
		preview.nonDiscountedPayments,
		true,
	);
	const duration = offerDuration(preview);
	if (billingPeriod === 'year') {
		return `Pay ${currency}${discountedPrice} for the next ${duration}, then ${currency}${regularPrice}/year`;
	}
	const periodSuffix = billingPeriod ? `/${billingPeriod}` : '';
	return `Pay ${currency}${discountedPrice}${periodSuffix} for the next ${duration}, then ${currency}${regularPrice}${periodSuffix}`;
};

export const SelfServeCancellationDigitalPlusOffer = () => {
	const navigate = useNavigate();
	const { productDetail, productType } = useCancellationContext();
	const selectedReasonId = useSelfServeCancellationStore(
		(state) => state.selectedReasonId,
	);
	const caseId = useSelfServeCancellationStore((state) => state.caseId);
	const [preview, setPreview] = useState<DiscountPreviewResponse | null>(
		null,
	);
	const [status, setStatus] = useState<OfferStatus>('loading');

	const subscriptionId = productDetail.subscription.subscriptionId;

	useEffect(() => {
		const skipSaveOffer = !!productType.cancellation.reasons?.find(
			(reason) => reason.reasonId === selectedReasonId,
		)?.skipSaveOffer;

		if (skipSaveOffer) {
			navigate('../confirm', { replace: true });
			return;
		}

		let ignore = false;

		const loadOffer = async () => {
			try {
				const response = await fetchWithDefaultParameters(
					'/api/discounts/preview-discount',
					{
						method: 'POST',
						body: JSON.stringify({
							subscriptionNumber: subscriptionId,
						}),
						headers: {
							'Content-Type': 'application/json',
							[MDA_TEST_USER_HEADER]: `${productDetail.isTestUser}`,
						},
					},
				);

				if (ignore) {
					return;
				}

				if (!response.ok) {
					navigate('../confirm', { replace: true });
					return;
				}

				const offerData =
					(await response.json()) as DiscountPreviewResponse;
				if (ignore) {
					return;
				}
				setPreview(sanitizeOfferData(offerData));
				setStatus('ready');
			} catch {
				if (!ignore) {
					navigate('../confirm', { replace: true });
				}
			}
		};

		void loadOffer();

		return () => {
			ignore = true;
		};
	}, [
		navigate,
		productDetail.isTestUser,
		productType.cancellation.reasons,
		selectedReasonId,
		subscriptionId,
	]);

	if (status === 'loading' || !preview) {
		return (
			<Spinner
				loadingMessage={getProgressCopy(productDetail).checkingDetails}
			/>
		);
	}

	const mainPlan = getMainPlan(productDetail.subscription);
	const billingPeriod =
		getBillingPeriodForDiscount(productDetail.subscription) ||
		(isPaidSubscriptionPlan(mainPlan) ? mainPlan.billingPeriod : '');
	const currency = isPaidSubscriptionPlan(mainPlan) ? mainPlan.currency : '';
	const ticks = [
		priceLine(preview, currency, billingPeriod),
		...digitalPlusOfferBenefits,
	];

	return (
		<>
			<ProgressStepper
				steps={[{}, { isCurrentStep: true }, {}]}
				additionalCSS={stepperCss}
			/>
			<h2 css={titleCss}>This doesn't have to be goodbye</h2>
			<p css={standfirstCss}>
				Claim a special offer when you choose to keep supporting
				independent journalism.
			</p>
			<Stack space={4} cssOverrides={offerBoxCss}>
				<h3 css={offerHeadingCss}>
					{preview.discountPercentage}% off for{' '}
					{offerDuration(preview)}
				</h3>
				<ul css={benefitsCss}>
					{ticks.map((benefit) => (
						<li key={benefit}>
							<SvgTickRound
								isAnnouncedByScreenReader
								size="medium"
							/>
							<span css={benefitCopyCss}>{benefit}</span>
						</li>
					))}
				</ul>
				<Button
					theme={themeButtonReaderRevenueBrand}
					cssOverrides={offerButtonCss}
					onClick={() => {
						navigate('../offer-review', {
							state: { ...preview, caseId },
						});
					}}
				>
					Claim your offer
				</Button>
			</Stack>
			<h3 css={cancelPromptCss}>Still want to cancel?</h3>
			<Button
				cssOverrides={css`
					${textSans17};
				`}
				onClick={() => {
					navigate('../confirm');
				}}
			>
				Continue to cancel
			</Button>
		</>
	);
};
