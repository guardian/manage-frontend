import '@testing-library/jest-dom';
import { cleanup, render, screen } from '@testing-library/react';
import {
	newspaperDigitalVoucherObserver,
	observerDelivery,
	observerVoucherPaidByCard,
} from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { ProductDetail } from '@/shared/productResponse';
import type { ProductType } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import { SelfServeCancellationSuccess } from '../selfServeCancellationSuccess';

const renderConfirmed = (
	productDetail: ProductDetail,
	productType: ProductType,
) => {
	useSelfServeCancellationStore.getState().clearAll();

	return render(
		<SelfServeCancellationSuccess
			productType={productType}
			productDetail={productDetail}
		/>,
	);
};

describe('self-serve cancellation confirmed page', () => {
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
		'links Observer %s readers to observer.co.uk/subscribe',
		(_label, productDetail, productType) => {
			renderConfirmed(productDetail, productType);

			expect(
				screen.getByRole('link', {
					name: 'observer.co.uk/subscribe',
				}),
			).toHaveAttribute('href', 'https://observer.co.uk/subscribe');
		},
	);
});
