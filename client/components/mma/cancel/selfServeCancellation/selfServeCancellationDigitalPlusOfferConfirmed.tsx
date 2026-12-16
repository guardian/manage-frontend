import { css } from '@emotion/react';
import { palette, space, textSans17 } from '@guardian/source/foundations';
import {
	LinkButton,
	Stack,
	SvgCalendar,
	SvgEnvelope,
	SvgGift,
} from '@guardian/source/react-components';
import { Link } from 'react-router-dom';
import { linkCss } from '@/client/components/mma/upgrade/UpgradeSupportStyles';
import { useAccountStore } from '@/client/stores/AccountStore';
import {
	buttonCentredCss,
	stackedButtonLayoutCss,
} from '@/client/styles/ButtonStyles';
import {
	headingCss,
	iconListCss,
	listWithDividersCss,
	whatHappensNextIconCss,
} from '@/client/styles/GenericStyles';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { getMaxNonDiscountedPrice } from '@/client/utilities/discountPreview';
import { formatAmount } from '@/client/utilities/utils';
import { DATE_FNS_LONG_OUTPUT_FORMAT, parseDate } from '@/shared/dates';
import { appendCorrectPluralisation } from '@/shared/generalTypes';
import type { ProductDetail } from '@/shared/productResponse';
import {
	getBillingPeriodForDiscount,
	getMainPlan,
	isPaidSubscriptionPlan,
} from '@/shared/productResponse';

const labelCss = css`
	padding-bottom: ${space[1]}px;
`;

const offerDuration = (preview: DiscountPreviewResponse) =>
	`${preview.upToPeriods} ${appendCorrectPluralisation(
		preview.upToPeriodsType,
		preview.upToPeriods,
	)}`;

const paymentLine = (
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
		return `You will pay ${currency}${discountedPrice} for the next ${duration}, then ${currency}${regularPrice} per year`;
	}
	return `You will pay ${currency}${discountedPrice} per ${billingPeriod} for ${duration}, then ${currency}${regularPrice} per ${billingPeriod}`;
};

interface SelfServeCancellationDigitalPlusOfferConfirmedProps {
	preview: DiscountPreviewResponse;
	productDetail: ProductDetail;
}

export const SelfServeCancellationDigitalPlusOfferConfirmed = ({
	preview,
	productDetail,
}: SelfServeCancellationDigitalPlusOfferConfirmedProps) => {
	const email =
		useAccountStore.getState().getUser()?.email ||
		'your registered email address';
	const mainPlan = getMainPlan(productDetail.subscription);
	const billingPeriod =
		getBillingPeriodForDiscount(productDetail.subscription) ||
		(isPaidSubscriptionPlan(mainPlan) ? mainPlan.billingPeriod : '');
	const currency = isPaidSubscriptionPlan(mainPlan) ? mainPlan.currency : '';
	const duration = offerDuration(preview);
	const billingDate = parseDate(
		productDetail.subscription.nextPaymentDate ?? undefined,
	).dateStr(DATE_FNS_LONG_OUTPUT_FORMAT);

	return (
		<>
			<section
				css={css`
					padding-top: ${space[8]}px;
					margin-bottom: 32px;
					${textSans17};
				`}
			>
				<h2 css={headingCss}>Thank you for choosing to stay with us</h2>
				Your support will continue to power our independent journalism.
			</section>
			<section
				css={css`
					margin-top: 20px;
					border-bottom: 1px solid ${palette.neutral[86]};
					border-top: 1px solid ${palette.neutral[86]};
					padding-bottom: ${space[5]}px;
				`}
			>
				<Stack space={5}>
					<ul
						css={[
							iconListCss,
							listWithDividersCss,
							whatHappensNextIconCss,
						]}
					>
						<li>
							<SvgEnvelope size="medium" />
							<span>
								<strong css={labelCss}>Check your email</strong>
								<br />
								We have sent you a discount confirmation to{' '}
								{email}
							</span>
						</li>
						<li>
							<SvgGift size="medium" />
							<span>
								<strong css={labelCss}>
									{preview.discountPercentage}% discount for{' '}
									{duration}
								</strong>
								<br />
								{paymentLine(preview, currency, billingPeriod)}
							</span>
						</li>
						<li>
							<SvgCalendar size="medium" />
							<span data-qm-masking="blocklist">
								<strong css={labelCss}>
									Your billing date
								</strong>
								<br />
								{billingDate}
							</span>
						</li>
					</ul>
				</Stack>
			</section>
			<section
				css={css`
					margin-top: 32px;
				`}
			>
				<div css={stackedButtonLayoutCss}>
					<LinkButton
						href="https://theguardian.com"
						cssOverrides={buttonCentredCss}
					>
						Go to Guardian homepage
					</LinkButton>
					<div css={linkCss}>
						<Link to="/">Back to Account overview</Link>
					</div>
				</div>
			</section>
		</>
	);
};
