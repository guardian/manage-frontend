import type { Meta } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { supporterPlus } from '@/client/fixtures/productBuilder/testProducts';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import {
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

export const Reasons = reasonsStory(product);
export const TwoMonthsFree = discountOfferStory(product, freeOffer);
export const OfferReview = offerReviewStory(
	product,
	freeOffer,
	'Offer review, two months free',
);
export const OfferReviewPercentage = offerReviewStory(
	product,
	percentageOffer,
	'Offer review, percentage',
);
export const OfferConfirmed = offerConfirmedStory(product, freeOffer);
export const OfferConfirmedPercentage = offerConfirmedStory(
	product,
	percentageOffer,
	'Offer confirmed, percentage',
);
export const PercentageOff = discountOfferStory(
	product,
	percentageOffer,
	'Discount offer, percentage',
);
export const ConfirmSoft = reviewStory(product, 'soft');
export const ConfirmHard = reviewStory(product, 'hard');
export const ConfirmedSoft = confirmedStory(product, 'soft');
export const ConfirmedHard = confirmedStory(product, 'hard');
