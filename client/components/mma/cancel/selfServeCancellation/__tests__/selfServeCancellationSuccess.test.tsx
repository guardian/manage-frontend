import { matchers } from '@emotion/jest';
import '@testing-library/jest-dom';
import { cleanup, render, screen } from '@testing-library/react';
import {
	nationalDelivery,
	newspaperDigitalVoucherObserver,
	observerDelivery,
	observerVoucherPaidByCard,
} from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { ProductDetail } from '@/shared/productResponse';
import type { ProductType } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import { SelfServeCancellationSuccess } from '../selfServeCancellationSuccess';

expect.extend(matchers);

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

describe('self-serve cancellation confirmed banner', () => {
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
		'hides the banner image and uses text sans 17 for Observer %s',
		(_label, productDetail, productType) => {
			const { container } = renderConfirmed(productDetail, productType);

			expect(container.querySelector('img')).toBeNull();
			const resubscribeLink = screen.getByRole('link', {
				name: 'observer.co.uk/subscribe',
			});
			expect(resubscribeLink).toHaveAttribute(
				'href',
				'https://observer.co.uk/subscribe',
			);
			expect(resubscribeLink.closest('p')).toHaveStyleRule(
				'font-size',
				'1.0625rem',
			);
		},
	);

	it('keeps the banner image and text sans 15 for other products', () => {
		const { container } = renderConfirmed(
			nationalDelivery(),
			PRODUCT_TYPES.nationaldelivery,
		);

		expect(container.querySelector('img')).not.toBeNull();
		expect(screen.getByText(/vital role/)).toHaveStyleRule(
			'font-size',
			'0.9375rem',
		);
		expect(screen.getByText(/vital role/)).not.toHaveStyleRule(
			'font-size',
			'1.0625rem',
		);
	});
});
