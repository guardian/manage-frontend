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
	textSansBold20,
} from '@guardian/source/foundations';
import { Button } from '@guardian/source/react-components';
import { useNavigate } from 'react-router-dom';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { getMaxNonDiscountedPrice } from '@/client/utilities/discountPreview';
import { DATE_FNS_LONG_OUTPUT_FORMAT, parseDate } from '@/shared/dates';
import { number2words } from '@/shared/numberUtils';
import {
	getBillingPeriodForDiscount,
	getMainPlan,
	isPaidSubscriptionPlan,
} from '@/shared/productResponse';
import { ProgressStepper } from '../../shared/ProgressStepper';
import { useCancellationContext } from '../CancellationContainer';

const stepperCss = css`
	margin: ${space[5]}px 0 ${space[8]}px;

	${from.tablet} {
		margin: ${space[8]}px 0 ${space[9]}px;
	}
`;

const titleCss = css`
	${headlineBold24}
	margin: 0 0 ${space[2]}px;

	${from.tablet} {
		${headlineBold28}
	}
`;

const standfirstCss = css`
	${textEgyptian17};
	color: ${neutral[7]};
	margin: 0 0 ${space[8]}px;
`;

const availableOfferBoxCss = css`
	${textSans17};
	border: 1px solid ${palette.neutral[86]};
	display: flex;
	flex-wrap: wrap;
	margin: ${space[5]}px 0 ${space[8]}px;
	width: 100%;
	${from.tablet} {
		border: 1px solid ${palette.neutral[93]};
	}
`;

const availableOfferBoxInnerCss = css`
	padding: ${space[4]}px;
	width: 100%;
	${from.tablet} {
		background-color: ${palette.neutral[100]};
		width: 410px;
		padding: ${space[6]}px;
		margin: 0;
	}
`;

const offerBoxTitleCss = css`
	${textSansBold20};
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
	${from.tablet} {
		margin-bottom: ${space[5]}px;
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

export const SelfServeCancellationContributionOffer = ({
	preview,
}: {
	preview: DiscountPreviewResponse;
}) => {
	const navigate = useNavigate();
	const { productDetail } = useCancellationContext();
	const caseId = useSelfServeCancellationStore((state) => state.caseId);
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
	const humanReadablePrice = getMaxNonDiscountedPrice(
		preview.nonDiscountedPayments,
		true,
	);
	const billingPeriod =
		billingPeriodForDiscount ||
		(isPaidSubscriptionPlan(mainPlan) ? mainPlan.billingPeriod : '');

	return (
		<>
			<ProgressStepper
				steps={[{}, { isCurrentStep: true }, {}]}
				additionalCSS={stepperCss}
			/>
			<h2 css={titleCss}>This doesn't have to be goodbye</h2>
			<h3 css={standfirstCss}>
				Instead of cancelling, you can pause your recurring payment for{' '}
				{offerPeriodWord} {offerPeriodType}.
			</h3>
			<div css={availableOfferBoxCss}>
				<div css={availableOfferBoxInnerCss}>
					<h4 css={offerBoxTitleCss}>
						Would you like to pause your support to the Guardian for{' '}
						{offerPeriodWord} {offerPeriodType}?
					</h4>
					<p css={billingResumptionDateCss}>
						Billing resumes on {nextNonDiscountedPaymentDate}
					</p>
					<Button
						cssOverrides={offerButtonCss}
						onClick={() => {
							navigate('../offer-review', {
								state: { ...preview, caseId },
							});
						}}
					>
						Yes, pause my support
					</Button>
				</div>
			</div>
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
					{humanReadablePrice} will automatically resume on{' '}
					{nextNonDiscountedPaymentDate} unless you cancel.
				</p>
			)}
		</>
	);
};
