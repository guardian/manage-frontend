import { css } from '@emotion/react';
import {
	from,
	headlineBold24,
	headlineBold28,
	neutral,
	palette,
	space,
	textEgyptian17,
	textSans12,
	textSans17,
	textSansBold15,
	textSansBold20,
	textSansBold24,
	textSansBold28,
} from '@guardian/source/foundations';
import {
	Button,
	Spinner as ButtonSpinner,
} from '@guardian/source/react-components';
import { capitalize } from 'lodash';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pill } from '@/client/components/shared/Pill';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { getMaxNonDiscountedPrice } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import type { MonthsOrYears } from '@/shared/dates';
import {
	DATE_FNS_LONG_OUTPUT_FORMAT,
	getAppropriateReadableTimePeriod,
	parseDate,
} from '@/shared/dates';
import { appendCorrectPluralisation } from '@/shared/generalTypes';
import { number2words } from '@/shared/numberUtils';
import {
	getBillingPeriodForDiscount,
	getMainPlan,
	isPaidSubscriptionPlan,
	MDA_TEST_USER_HEADER,
} from '@/shared/productResponse';
import { Spinner } from '../../../shared/Spinner';
import { BenefitsSection } from '../../shared/benefits/BenefitsSection';
import { ProgressStepper } from '../../shared/ProgressStepper';
import { useCancellationContext } from '../CancellationContainer';
import { getProgressCopy } from './selfServeCancellationCopy';

type OfferStatus = 'loading' | 'ready' | 'applying';

const stepperCss = css`
	margin: ${space[5]}px 0 ${space[8]}px;

	${from.tablet} {
		margin: ${space[8]}px 0 ${space[9]}px;
	}
`;

const standfirstCss = css`
	${textEgyptian17};
	color: ${neutral[7]};
	margin: 0 0 ${space[8]}px;
`;

const titleCss = css`
	${headlineBold24};
	margin: 0 0 ${space[2]}px;

	${from.tablet} {
		${headlineBold28};
	}
`;

const availableOfferBoxCss = css`
	${textSans17};
	border: 1px solid ${palette.neutral[86]};
	display: flex;
	flex-wrap: wrap;
	margin: ${space[5]}px 0 ${space[8]}px;
	width: 100%;
	position: relative;
	${from.tablet} {
		border: none;
	}
`;

const availableOfferBoxInnerCss = css`
	padding: 0 ${space[4]}px ${space[5]}px;
	width: 100%;
	${from.tablet} {
		background-color: ${palette.neutral[100]};
		width: 363px;
		padding: ${space[8]}px ${space[6]}px ${space[5]}px;
		margin: ${space[6]}px;
	}
`;

const headerImageCss = css`
	display: flex;
	justify-content: center;
	width: 100%;
	height: auto;
	background-color: ${palette.culture[800]};
	${from.tablet} {
		position: absolute;
		z-index: -1;
		height: 100%;
		overflow: hidden;
		justify-content: flex-start;
		img {
			height: 100%;
			margin-left: 389px;
		}
	}
`;

const pillCss = css`
	transform: translateY(-50%);
	margin-left: ${space[4]}px;

	${from.tablet} {
		margin-left: 0;
		position: absolute;
		top: ${space[6]}px;
		left: 0px;
		border-radius: 0px ${space[1]}px ${space[1]}px 0;
	}
`;

const strikethroughPriceCss = css`
	${textSans17};
	color: ${neutral[46]};
	margin: 0;
`;

const discountedPriceSpan = css`
	${textSansBold20};
	color: ${neutral[0]};
`;

const offerBoxTitleCss = css`
	color: ${neutral[7]};
	margin: 0;
`;

const billingResumptionDateCss = css`
	${textSans12};
	color: ${neutral[38]};
	margin: 0;
`;

const offerButtonCss = css`
	margin: ${space[5]}px 0 ${space[6]}px;
	width: 100%;
	justify-content: center;
`;

const benefitsSubTitleCss = css`
	margin: 0 0 ${space[3]}px;
	${textSansBold15};
	${from.tablet} {
		border-top: 1px solid ${palette.neutral[86]};
		padding-top: ${space[3]}px;
		margin-bottom: ${space[4]}px;
	}
`;

const cancelBtnHolderCss = css`
	${from.phablet} {
		display: flex;
		justify-content: space-between;
	}
`;

const cancelButtonCss = css`
	margin: 0 0 ${space[3]}px;
	width: 100%;
	justify-content: center;
	${from.tablet} {
		width: fit-content;
	}
`;

const termsCss = css`
	${textSans12};
	color: ${palette.neutral[46]};
	margin-top: ${space[3]}px;
`;

const applyErrorCss = css`
	${textSans17};
	color: ${palette.news[400]};
	margin: 0 0 ${space[4]}px;
`;

const heroImageSrc = {
	mobile: 'https://media.guim.co.uk/63d17ee19313703129fbbeacceaafcd6d1cc1014/0_0_1404_716/500.png',
	desktop:
		'https://i.guim.co.uk/img/media/02c17de8ea17126fbd87f6567ce5cd80f128546d/0_0_2212_1869/2000.png?width=1000&quality=75&s=492edad637979aa4e57e957cb12cd4f1',
};

const allAccessBenefits = [
	{ description: 'Unlimited access to the Guardian app' },
	{ description: 'Unlimited access to the Guardian Feast app' },
	{ description: 'Ad-free reading across all your devices' },
	{ description: 'Exclusive supporter newsletter' },
	{
		description: "Far fewer asks for support when you're signed in",
	},
];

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

export const SelfServeCancellationDiscountOffer = () => {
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
	const [applyError, setApplyError] = useState(false);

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

	const redeemOffer = async () => {
		if (!preview || status === 'applying') {
			return;
		}
		setApplyError(false);
		setStatus('applying');
		try {
			const response = await fetchWithDefaultParameters(
				'/api/discounts/apply-discount',
				{
					method: 'POST',
					body: JSON.stringify({
						subscriptionNumber: subscriptionId,
					}),
					headers: {
						'Content-Type': 'application/json',
					},
				},
			);
			if (!response.ok) {
				setStatus('ready');
				setApplyError(true);
				return;
			}
			navigate('../offer-confirmed', {
				state: {
					...preview,
					caseId,
				},
			});
		} catch {
			setStatus('ready');
			setApplyError(true);
		}
	};

	if (status === 'loading' || !preview) {
		return (
			<Spinner
				loadingMessage={getProgressCopy(productDetail).checkingDetails}
			/>
		);
	}

	const mainPlan = getMainPlan(productDetail.subscription);
	const billingPeriodForDiscount = getBillingPeriodForDiscount(
		productDetail.subscription,
	);
	const offerPeriodWord = number2words(preview.upToPeriods);
	const offerPeriodType = preview.upToPeriodsType;
	const nextNonDiscountedPaymentDate = parseDate(
		preview.nextNonDiscountedPaymentDate,
		'yyyy-MM-dd',
	).dateStr(DATE_FNS_LONG_OUTPUT_FORMAT);
	const humanReadableStrikethroughPrice = getMaxNonDiscountedPrice(
		preview.nonDiscountedPayments,
		true,
	);
	const offerIsPercentage = preview.discountPercentage < 100;
	const billingPeriod =
		billingPeriodForDiscount ||
		(isPaidSubscriptionPlan(mainPlan) ? mainPlan.billingPeriod : '');
	const standfirst = offerIsPercentage
		? `Instead of cancelling, take ${preview.discountPercentage}% off and keep enjoying all your existing benefits.`
		: `Instead of cancelling, enjoy ${offerPeriodWord} ${offerPeriodType} with all your existing benefits — for free.`;

	return (
		<>
			<ProgressStepper
				steps={[{}, { isCurrentStep: true }, {}]}
				additionalCSS={stepperCss}
			/>
			<h2 css={titleCss}>This doesn't have to be goodbye</h2>
			<h3 css={standfirstCss}>{standfirst}</h3>
			<div css={availableOfferBoxCss}>
				<picture css={headerImageCss}>
					<source
						srcSet={heroImageSrc.desktop}
						media="(min-width: 740px)"
					/>
					<img src={heroImageSrc.mobile} alt="" />
				</picture>
				<Pill
					copy="Your one-time offer"
					colour={
						offerIsPercentage
							? palette.news[400]
							: palette.brand[500]
					}
					additionalCss={pillCss}
				/>
				<div css={availableOfferBoxInnerCss}>
					{offerIsPercentage ? (
						<h4
							css={[
								offerBoxTitleCss,
								css`
									${textSansBold24}
								`,
							]}
						>
							{preview.discountPercentage}% off for{' '}
							{getAppropriateReadableTimePeriod(
								preview.upToPeriods,
								offerPeriodType,
							)}
						</h4>
					) : (
						<h4
							css={[
								offerBoxTitleCss,
								css`
									${textSansBold28}
								`,
							]}
						>
							{capitalize(offerPeriodWord)} {offerPeriodType} free
						</h4>
					)}
					{isPaidSubscriptionPlan(mainPlan) && (
						<p css={strikethroughPriceCss}>
							<s>
								{mainPlan.currency}
								{humanReadableStrikethroughPrice}/
								{billingPeriod}
							</s>
							{offerIsPercentage && (
								<span css={discountedPriceSpan}>
									{' '}
									{mainPlan.currency}
									{preview.discountedPrice}/{billingPeriod}
								</span>
							)}
						</p>
					)}
					{!offerIsPercentage && (
						<p css={billingResumptionDateCss}>
							Billing resumes on {nextNonDiscountedPaymentDate}
						</p>
					)}
					<Button
						cssOverrides={offerButtonCss}
						icon={
							status === 'applying' ? (
								<ButtonSpinner size="xsmall" />
							) : undefined
						}
						iconSide="right"
						disabled={status === 'applying'}
						aria-disabled={status === 'applying' ? true : undefined}
						onClick={() => {
							void redeemOffer();
						}}
					>
						Redeem your offer
					</Button>
					<p css={benefitsSubTitleCss}>
						Keep your existing benefits:
					</p>
					<div
						css={css`
							max-width: 290px;
						`}
					>
						<BenefitsSection small benefits={allAccessBenefits} />
					</div>
				</div>
			</div>
			{applyError && (
				<p role="alert" css={applyErrorCss}>
					Something went wrong redeeming your offer. Please try again.
				</p>
			)}
			<div css={cancelBtnHolderCss}>
				<Button
					cssOverrides={cancelButtonCss}
					onClick={() => {
						navigate('../confirm');
					}}
				>
					No thanks, continue to cancel
				</Button>
				<Button
					priority="subdued"
					cssOverrides={cancelButtonCss}
					onClick={() => {
						navigate('/');
					}}
				>
					Return to your account
				</Button>
			</div>
			{isPaidSubscriptionPlan(mainPlan) && (
				<p css={termsCss}>
					Your {billingPeriod}ly payments of {mainPlan.currency}
					{humanReadableStrikethroughPrice} will automatically resume
					on {nextNonDiscountedPaymentDate} unless you cancel. Cannot
					be used together with any other subscription offer you may
					currently have.
				</p>
			)}
		</>
	);
};
