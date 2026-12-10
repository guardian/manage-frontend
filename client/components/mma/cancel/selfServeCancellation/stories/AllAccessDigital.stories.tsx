import type { Meta } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { supporterPlus } from '@/client/fixtures/productBuilder/testProducts';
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

const product = {
	productType: PRODUCT_TYPES.supporterplus,
	productDetail: withReader(supporterPlus(), 'United Kingdom'),
};

const freeOffer: DiscountPreviewResponse = {
	discountedPrice: 0,
	discountPercentage: 100,
	upToPeriods: 2,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2027-02-10',
	nextNonDiscountedPaymentDate: '2027-02-10',
	nonDiscountedPayments: [{ date: '2027-02-10', amount: 10 }],
};

const withCancellationPreview = <T extends { parameters?: { msw?: unknown } }>(
	story: T,
	variant: 'soft' | 'hard',
	willRefund = false,
) => ({
	...story,
	parameters: {
		...story.parameters,
		msw: [
			...(Array.isArray(story.parameters?.msw)
				? story.parameters.msw
				: []),
			cancellationPreviewHandler(variant, willRefund),
		],
	},
});

const percentageOffer: DiscountPreviewResponse = {
	discountedPrice: 7.5,
	discountPercentage: 25,
	upToPeriods: 3,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2026-12-01',
	nextNonDiscountedPaymentDate: '2027-03-01',
	nonDiscountedPayments: [{ date: '2027-03-01', amount: 10 }],
};

export default {
	title: 'Pages/Cancellation/All-access digital',
	component: CancellationContainer,
	decorators: [ReactRouterDecorator],
	parameters: {
		layout: 'fullscreen',
	},
} as Meta<typeof CancellationContainer>;

export const Reasons = withCancellationPreview(reasonsStory(product), 'hard');
export const TwoMonthsFree = withCancellationPreview(
	discountOfferStory(product, freeOffer),
	'hard',
);
export const OfferReview = withCancellationPreview(
	offerReviewStory(product, freeOffer, 'Offer review, two months free'),
	'hard',
);
export const OfferReviewPercentage = withCancellationPreview(
	offerReviewStory(product, percentageOffer, 'Offer review, percentage'),
	'hard',
);
export const OfferConfirmed = withCancellationPreview(
	offerConfirmedStory(product, freeOffer),
	'hard',
);
export const OfferConfirmedPercentage = withCancellationPreview(
	offerConfirmedStory(
		product,
		percentageOffer,
		'Offer confirmed, percentage',
	),
	'hard',
);
export const PercentageOff = withCancellationPreview(
	discountOfferStory(product, percentageOffer, 'Discount offer, percentage'),
	'hard',
);
export const ConfirmSoft = withCancellationPreview(
	reviewStory(product, 'soft'),
	'soft',
);
export const ConfirmHard = withCancellationPreview(
	reviewStory(product, 'hard', true),
	'hard',
	true,
);
export const ConfirmedSoft = withCancellationPreview(
	confirmedStory(product, 'soft'),
	'soft',
);
export const ConfirmedHard = withCancellationPreview(
	confirmedStory(product, 'hard', true),
	'hard',
	true,
);
