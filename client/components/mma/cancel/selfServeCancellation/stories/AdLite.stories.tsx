import type { Meta, StoryObj } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { SelfServeCancellationAdLite } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationAdLite';
import { guardianAdLite } from '@/client/fixtures/productBuilder/testProducts';
import { useAccountStore } from '@/client/stores/AccountStore';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import {
	cancellationPreviewHandler,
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

const adLiteProduct = {
	productType: PRODUCT_TYPES.guardianadlite,
	productDetail: withReader(guardianAdLite(), 'United Kingdom'),
};

const seedReader = () => {
	useAccountStore.getState().setMdapiResponse({
		user: {
			firstName: 'test',
			lastName: 'name',
			email: 'test@test.com',
		},
		products: [adLiteProduct.productDetail],
	});
};

const adLiteStory = (
	name: string,
	initialPhase: 'confirm' | 'confirmed' = 'confirm',
): StoryObj<typeof CancellationContainer> => ({
	name,
	render: () => {
		seedReader();
		return <SelfServeCancellationAdLite initialPhase={initialPhase} />;
	},
	parameters: {
		reactRouter: {
			state: { productDetail: adLiteProduct.productDetail },
			container: (
				<CancellationContainer
					productType={adLiteProduct.productType}
				/>
			),
		},
	},
});

export default {
	title: 'Pages/Cancellation/Ad-Lite',
	component: CancellationContainer,
	decorators: [ReactRouterDecorator],
	parameters: {
		layout: 'fullscreen',
	},
} as Meta<typeof CancellationContainer>;

export const Confirm = withCancellationPreview(
	adLiteStory('Confirm'),
	'hard',
	true,
);
export const ConfirmedSoft = withCancellationPreview(
	adLiteStory('Confirmed, soft', 'confirmed'),
	'soft',
);
export const ConfirmedHard = withCancellationPreview(
	adLiteStory('Confirmed, hard', 'confirmed'),
	'hard',
	true,
);
export const ConfirmedHardWithoutRefund = withCancellationPreview(
	adLiteStory('Confirmed, hard without refund', 'confirmed'),
	'hard',
);
