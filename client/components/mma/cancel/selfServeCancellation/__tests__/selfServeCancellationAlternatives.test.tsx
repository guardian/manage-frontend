import { matchers } from '@emotion/jest';
import '@testing-library/jest-dom';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
	nationalDelivery,
	newspaperDigitalVoucherObserver,
	observerDelivery,
	observerVoucherPaidByCard,
} from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { ProductDetail } from '@/shared/productResponse';
import type { ProductTypeWithCancellationFlowMandatoryReasons } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import { SelfServeCancellationAlternatives } from '../selfServeCancellationAlternatives';

expect.extend(matchers);

const renderPause = (
	productDetail: ProductDetail,
	productType: ProductTypeWithCancellationFlowMandatoryReasons,
) => {
	useSelfServeCancellationStore.getState().clearAll();
	useSelfServeCancellationStore.getState().setProductDetail(productDetail);

	return render(
		<MemoryRouter>
			<SelfServeCancellationAlternatives
				productType={productType}
				isTestUser={false}
			/>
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
