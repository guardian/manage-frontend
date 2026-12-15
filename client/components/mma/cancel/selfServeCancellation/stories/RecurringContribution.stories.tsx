import type { Meta } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { monthlyContributionPaidByCard } from '@/client/fixtures/productBuilder/testProducts';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import {
	cancellationPreviewHandler,
	discountOfferStory,
	reasonsStory,
	reviewStory,
	withReader,
} from './selfServeCancellationStory';

const withCancellationPreview = <T extends { parameters?: { msw?: unknown } }>(
	story: T,
	variant: 'soft' | 'hard',
) => ({
	...story,
	parameters: {
		...story.parameters,
		msw: [
			...(Array.isArray(story.parameters?.msw)
				? story.parameters.msw
				: []),
			cancellationPreviewHandler(variant),
		],
	},
});

const pausePreview: DiscountPreviewResponse = {
	discountedPrice: 0,
	discountPercentage: 100,
	upToPeriods: 2,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2024-05-30',
	nextNonDiscountedPaymentDate: '2024-07-30',
	nonDiscountedPayments: [{ date: '2024-07-30', amount: 7 }],
};

const product = {
	productType: PRODUCT_TYPES.contributions,
	productDetail: withReader(
		monthlyContributionPaidByCard(),
		'United Kingdom',
	),
};

export default {
	title: 'Pages/Cancellation/Recurring contribution',
	component: CancellationContainer,
	decorators: [ReactRouterDecorator],
	parameters: {
		layout: 'fullscreen',
	},
} as Meta<typeof CancellationContainer>;

export const Reasons = withCancellationPreview(reasonsStory(product), 'hard');
export const Pause = withCancellationPreview(
	discountOfferStory(product, pausePreview, 'Pause'),
	'hard',
);
export const ConfirmSoft = withCancellationPreview(
	reviewStory(product, 'soft'),
	'soft',
);
export const ConfirmHard = withCancellationPreview(
	reviewStory(product, 'hard'),
	'hard',
);
