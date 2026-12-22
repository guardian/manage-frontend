import type { Meta } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { newspaperDigitalVoucherObserver } from '@/client/fixtures/productBuilder/testProducts';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import {
	confirmedStory,
	pauseStory,
	reasonsStory,
	reviewStory,
	withReader,
} from './selfServeCancellationStory';

const product = {
	productType: PRODUCT_TYPES.digitalvoucherobserver,
	productDetail: withReader(
		newspaperDigitalVoucherObserver(),
		'United Kingdom',
	),
};

export default {
	title: 'Pages/Cancellation/Observer subscription card',
	component: CancellationContainer,
	decorators: [ReactRouterDecorator],
	parameters: {
		layout: 'fullscreen',
	},
} as Meta<typeof CancellationContainer>;

export const Reasons = reasonsStory(product);
export const Pause = pauseStory(product);
export const ReviewSoft = reviewStory(product, 'soft');
export const ReviewHard = reviewStory(product, 'hard');
export const ReviewHardWithCredit = reviewStory(
	product,
	'hardWithCredit',
	true,
);
export const ConfirmedSoft = confirmedStory(product, 'soft');
export const ConfirmedHard = confirmedStory(product, 'hard');
