import { matchers } from '@emotion/jest';
import '@testing-library/jest-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import {
	guardianWeeklyPaidByCard,
	homeDelivery,
	nationalDelivery,
	newspaperDigitalVoucherObserver,
	newspaperdigitalVoucherPlusPaidByCard,
	observerDelivery,
	observerVoucherPaidByCard,
	voucherPaidByCard,
} from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { ProductDetail } from '@/shared/productResponse';
import type { ProductTypeWithCancellationFlowMandatoryReasons } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import { SelfServeCancellationAlternatives } from '../selfServeCancellationAlternatives';

expect.extend(matchers);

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

const renderPause = (
	productDetail: ProductDetail,
	productType: ProductTypeWithCancellationFlowMandatoryReasons,
) => {
	useSelfServeCancellationStore.getState().clearAll();
	useSelfServeCancellationStore.getState().setProductDetail(productDetail);

	return render(
		<MemoryRouter>
			<SelfServeCancellationAlternatives productType={productType} />
		</MemoryRouter>,
	);
};

describe('self-serve cancellation pause banner', () => {
	afterEach(() => {
		cleanup();
		useSelfServeCancellationStore.getState().clearAll();
	});

	it.each([
		['home delivery', observerDelivery(), PRODUCT_TYPES.observer],
		['voucher', observerVoucherPaidByCard(), PRODUCT_TYPES.voucherobserver],
		[
			'subscription card',
			newspaperDigitalVoucherObserver(),
			PRODUCT_TYPES.digitalvoucherobserver,
		],
	] as const)(
		'uses text sans 17 under the pause heading for Observer %s',
		(_label, productDetail, productType) => {
			renderPause(
				productDetail,
				productType as ProductTypeWithCancellationFlowMandatoryReasons,
			);

			expect(screen.getByText(/five Sundays/)).toHaveStyleRule(
				'font-size',
				'1.0625rem',
			);
		},
	);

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

	it('keeps text sans 15 under the pause heading for other products', () => {
		renderPause(
			nationalDelivery(),
			PRODUCT_TYPES.nationaldelivery as ProductTypeWithCancellationFlowMandatoryReasons,
		);

		expect(screen.getByText(/print deliveries on hold/)).toHaveStyleRule(
			'font-size',
			'0.9375rem',
		);
		expect(
			screen.getByText(/print deliveries on hold/),
		).not.toHaveStyleRule('font-size', '1.0625rem');
	});
});
