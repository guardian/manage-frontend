import type { Meta } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { ProductBuilder } from '@/client/fixtures/productBuilder/productBuilder';
import { digitalPackPaidByDirectDebit } from '@/client/fixtures/productBuilder/testProducts';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import {
	cancellationPreviewHandler,
	confirmedStory,
	discountOfferStory,
	offerConfirmedStory,
	offerReviewStory,
	reasonsStory,
	reviewStory,
	withReader,
} from './selfServeCancellationStory';

const withCancellationPreview = <T extends { parameters?: { msw?: unknown } }>(
	story: T,
	variant: 'soft' | 'hard',
	willRefund = false,
) => ({
	...story,
	parameters: {
		...story.parameters,
		msw: [
			cancellationPreviewHandler(variant, willRefund),
			...(Array.isArray(story.parameters?.msw)
				? story.parameters.msw
				: []),
		],
	},
});

const monthlyProduct = {
	productType: PRODUCT_TYPES.digipack,
	productDetail: withReader(
		new ProductBuilder(digitalPackPaidByDirectDebit())
			.withBillingPeriod('month')
			.getProductDetailObject(),
		'United Kingdom',
	),
};

const yearlyProduct = {
	productType: PRODUCT_TYPES.digipack,
	productDetail: withReader(digitalPackPaidByDirectDebit(), 'United Kingdom'),
};

const monthlyOffer: DiscountPreviewResponse = {
	discountedPrice: 9,
	discountPercentage: 25,
	upToPeriods: 3,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2026-12-01',
	nextNonDiscountedPaymentDate: '2027-03-01',
	nonDiscountedPayments: [{ date: '2027-03-01', amount: 12 }],
};

const yearlyOffer: DiscountPreviewResponse = {
	discountedPrice: 111.75,
	discountPercentage: 25,
	upToPeriods: 12,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2026-12-01',
	nextNonDiscountedPaymentDate: '2027-12-01',
	nonDiscountedPayments: [{ date: '2027-12-01', amount: 149 }],
};

export default {
	title: 'Pages/Cancellation/Digital plus',
	component: CancellationContainer,
	decorators: [ReactRouterDecorator],
	parameters: {
		layout: 'fullscreen',
	},
} as Meta<typeof CancellationContainer>;

export const Reasons = withCancellationPreview(
	reasonsStory(monthlyProduct),
	'hard',
);
export const MonthlyOffer = withCancellationPreview(
	discountOfferStory(monthlyProduct, monthlyOffer, 'Offer, monthly'),
	'hard',
);
export const YearlyOffer = withCancellationPreview(
	discountOfferStory(yearlyProduct, yearlyOffer, 'Offer, yearly'),
	'hard',
);
export const OfferReviewMonthly = withCancellationPreview(
	offerReviewStory(monthlyProduct, monthlyOffer, 'Offer review, monthly'),
	'hard',
);
export const OfferReviewYearly = withCancellationPreview(
	offerReviewStory(yearlyProduct, yearlyOffer, 'Offer review, yearly'),
	'hard',
);
export const OfferConfirmedMonthly = withCancellationPreview(
	offerConfirmedStory(
		monthlyProduct,
		monthlyOffer,
		'Offer confirmed, monthly',
	),
	'hard',
);
export const OfferConfirmedYearly = withCancellationPreview(
	offerConfirmedStory(yearlyProduct, yearlyOffer, 'Offer confirmed, yearly'),
	'hard',
);
export const ConfirmSoft = withCancellationPreview(
	reviewStory(monthlyProduct, 'soft'),
	'soft',
);
export const ConfirmHard = withCancellationPreview(
	reviewStory(monthlyProduct, 'hard', true),
	'hard',
	true,
);
export const ConfirmedSoft = withCancellationPreview(
	confirmedStory(monthlyProduct, 'soft'),
	'soft',
);
export const ConfirmedHard = withCancellationPreview(
	confirmedStory(monthlyProduct, 'hard', true),
	'hard',
	true,
);
