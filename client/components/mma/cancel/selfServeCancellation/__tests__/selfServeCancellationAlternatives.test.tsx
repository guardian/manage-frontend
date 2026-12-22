import '@testing-library/jest-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import {
	guardianWeeklyPaidByCard,
	homeDelivery,
	nationalDelivery,
	newspaperdigitalVoucherPlusPaidByCard,
	observerDelivery,
	voucherPaidByCard,
} from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { ProductDetail } from '@/shared/productResponse';
import type { ProductTypeWithCancellationFlowMandatoryReasons } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import { SelfServeCancellationAlternatives } from '../selfServeCancellationAlternatives';

const PauseDestination = () => {
	const location = useLocation();
	const state = location.state as { productDetail?: ProductDetail } | null;
	return (
		<>
			<div data-testid="pause-path">{location.pathname}</div>
			<div data-testid="pause-subscription">
				{state?.productDetail?.subscription.subscriptionId}
			</div>
		</>
	);
};

describe('self-serve cancellation pause', () => {
	afterEach(() => {
		cleanup();
		useSelfServeCancellationStore.getState().clearAll();
	});

	it.each([
		[
			'Guardian Weekly',
			guardianWeeklyPaidByCard(),
			PRODUCT_TYPES.guardianweekly,
			'guardianweekly',
		],
		[
			'subscription card plus',
			newspaperdigitalVoucherPlusPaidByCard(),
			PRODUCT_TYPES.digitalvoucherplusdigital,
			'subscriptioncard',
		],
		[
			'home delivery',
			homeDelivery(),
			PRODUCT_TYPES.homedelivery,
			'homedelivery',
		],
		['voucher', voucherPaidByCard(), PRODUCT_TYPES.voucher, 'voucher'],
		[
			'national delivery',
			nationalDelivery(),
			PRODUCT_TYPES.nationaldelivery,
			'nationaldelivery',
		],
		[
			'Observer delivery',
			observerDelivery(),
			PRODUCT_TYPES.observer,
			'homedelivery',
		],
	] as const)(
		'opens holiday stops for %s',
		(_label, productDetail, productType, urlPart) => {
			useSelfServeCancellationStore.getState().clearAll();
			useSelfServeCancellationStore
				.getState()
				.setProductDetail(productDetail);

			render(
				<MemoryRouter initialEntries={[`/cancel/${urlPart}/review`]}>
					<Routes>
						<Route
							path={`/cancel/${urlPart}/review`}
							element={
								<SelfServeCancellationAlternatives
									productType={
										productType as ProductTypeWithCancellationFlowMandatoryReasons
									}
								/>
							}
						/>
						<Route path="*" element={<PauseDestination />} />
					</Routes>
				</MemoryRouter>,
			);

			fireEvent.click(
				screen.getByRole('button', { name: 'Pause subscription' }),
			);

			expect(screen.getByTestId('pause-path')).toHaveTextContent(
				`/suspend/${urlPart}`,
			);
			expect(screen.getByTestId('pause-subscription')).toHaveTextContent(
				productDetail.subscription.subscriptionId,
			);
		},
	);
});
