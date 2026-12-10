import type { Meta } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { ProductBuilder } from '@/client/fixtures/productBuilder/productBuilder';
import { digitalPackPaidByDirectDebit } from '@/client/fixtures/productBuilder/testProducts';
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

export const Reasons = reasonsStory(monthlyProduct);
export const MonthlyOffer = discountOfferStory(
	monthlyProduct,
	monthlyOffer,
	'Offer, monthly',
);
export const YearlyOffer = discountOfferStory(
	yearlyProduct,
	yearlyOffer,
	'Offer, yearly',
);
export const OfferReviewMonthly = offerReviewStory(
	monthlyProduct,
	monthlyOffer,
	'Offer review, monthly',
);
export const OfferReviewYearly = offerReviewStory(
	yearlyProduct,
	yearlyOffer,
	'Offer review, yearly',
);
export const OfferConfirmedMonthly = offerConfirmedStory(
	monthlyProduct,
	monthlyOffer,
	'Offer confirmed, monthly',
);
export const OfferConfirmedYearly = offerConfirmedStory(
	yearlyProduct,
	yearlyOffer,
	'Offer confirmed, yearly',
);
export const ConfirmSoft = reviewStory(monthlyProduct, 'soft');
export const ConfirmHard = reviewStory(monthlyProduct, 'hard');
export const ConfirmedSoft = confirmedStory(monthlyProduct, 'soft');
export const ConfirmedHard = confirmedStory(monthlyProduct, 'hard');
