import type { Meta, StoryObj } from '@storybook/react';
import { ReactRouterDecorator } from '@/.storybook/ReactRouterDecorator';
import { guardianWeeklyPaidByCard } from '@/client/fixtures/productBuilder/testProducts';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import { CancellationContainer } from './CancellationContainer';
import { CancellationJourneyFunnel } from './CancellationJourneyFunnel';

export default {
	title: 'Pages/Cancellation',
	component: CancellationContainer,
	decorators: [ReactRouterDecorator],
	parameters: {
		layout: 'fullscreen',
	},
} as Meta<typeof CancellationContainer>;

// Guardian Weekly now has its own cancellation journey. Patron has no
// self-serve flow, so this story stays on the contact page. The contact
// details match the previous Guardian Weekly snapshot.
const contactCustomerServiceProduct = {
	...guardianWeeklyPaidByCard(),
	mmaProductKey: 'guardianpatron' as const,
};

export const ContactCustomerService: StoryObj<typeof CancellationContainer> = {
	render: () => <CancellationJourneyFunnel />,

	parameters: {
		reactRouter: {
			state: { productDetail: contactCustomerServiceProduct },
			container: (
				<CancellationContainer
					productType={PRODUCT_TYPES.guardianpatron}
				/>
			),
		},
	},
};
