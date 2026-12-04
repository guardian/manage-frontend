import type { Meta } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { monthlyContributionPaidByCard } from '@/client/fixtures/productBuilder/testProducts';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import {
	reasonsStory,
	reviewStory,
	withReader,
} from './selfServeCancellationStory';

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

export const Reasons = reasonsStory(product);
export const ConfirmSoft = reviewStory(product, 'soft');
export const ConfirmHard = reviewStory(product, 'hard');
