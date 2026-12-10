import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CancellationContext } from '@/client/components/mma/cancel/CancellationContainer';
import type { OptionalCancellationReasonId } from '@/client/components/mma/cancel/cancellationReason';
import { SelfServeCancellationDigitalPlusOffer } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationDigitalPlusOffer';
import { ProductBuilder } from '@/client/fixtures/productBuilder/productBuilder';
import { digitalPackPaidByDirectDebit } from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import type { BillingPeriod } from '@/shared/productResponse';
import type { ProductTypeWithCancellationFlow } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';

jest.mock('@/client/utilities/fetch', () => ({
	fetchWithDefaultParameters: jest.fn(),
}));

const fetchMock = fetchWithDefaultParameters as jest.Mock;

const monthlyOffer: DiscountPreviewResponse = {
	discountedPrice: 9,
	discountPercentage: 25,
	upToPeriods: 3,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2026-12-01',
	nextNonDiscountedPaymentDate: '2027-03-01',
	nonDiscountedPayments: [{ date: '2027-03-01', amount: 12 }],
};

const yearlyOffer: DiscountPreviewResponse = {
	discountedPrice: 111.75,
	discountPercentage: 25,
	upToPeriods: 12,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2026-12-01',
	nextNonDiscountedPaymentDate: '2027-12-01',
	nonDiscountedPayments: [{ date: '2027-12-01', amount: 149 }],
};

const jsonResponse = (body: unknown, ok = true) =>
	({
		ok,
		json: async () => body,
	} as Response);

const digitalPlus = (billingPeriod: BillingPeriod) =>
	new ProductBuilder(digitalPackPaidByDirectDebit())
		.withBillingPeriod(billingPeriod)
		.getProductDetailObject();

const renderOffer = (
	billingPeriod: BillingPeriod,
	reasonId: OptionalCancellationReasonId = 'mma_editorial',
) => {
	useSelfServeCancellationStore.getState().clearAll();
	useSelfServeCancellationStore.setState({
		selectedReasonId: reasonId,
		caseId: 'case-123',
	});

	return render(
		<MemoryRouter initialEntries={['/cancel/digital/review']}>
			<CancellationContext.Provider
				value={{
					productDetail: digitalPlus(billingPeriod),
					productType:
						PRODUCT_TYPES.digipack as ProductTypeWithCancellationFlow,
				}}
			>
				<Routes>
					<Route path="/cancel/digital">
						<Route
							path="review"
							element={<SelfServeCancellationDigitalPlusOffer />}
						/>
						<Route
							path="confirm"
							element={<div>Confirm step</div>}
						/>
						<Route
							path="offer-review"
							element={<div>Offer review</div>}
						/>
					</Route>
				</Routes>
			</CancellationContext.Provider>
		</MemoryRouter>,
	);
};

describe('SelfServeCancellationDigitalPlusOffer', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('shows the monthly price line from the discount preview', async () => {
		fetchMock.mockResolvedValue(jsonResponse(monthlyOffer));
		renderOffer('month');

		expect(
			await screen.findByRole('heading', {
				name: "This doesn't have to be goodbye",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: '25% off for 3 months' }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'Pay £9/month for the next 3 months, then £12/month',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'Continue to share your extra accounts and keep giving access to your friends and family',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'Keep all your supporter extras, including unlimited and uninterrupted ad-free reading on our website and in our apps',
			),
		).toBeInTheDocument();
	});

	it('shows the yearly price line without a period on the discounted amount', async () => {
		fetchMock.mockResolvedValue(jsonResponse(yearlyOffer));
		renderOffer('year');

		expect(
			await screen.findByRole('heading', {
				name: '25% off for 12 months',
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'Pay £111.75 for the next 12 months, then £149/year',
			),
		).toBeInTheDocument();
	});

	it('continues to cancel when the preview is not eligible', async () => {
		fetchMock.mockResolvedValue(jsonResponse({}, false));
		renderOffer('month');

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: 'Claim your offer' }),
		).not.toBeInTheDocument();
	});

	it('skips the offer for a reason that does not receive a save', async () => {
		renderOffer('month', 'mma_shared_subscription_recipient');

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('continues to cancel when the reader declines the offer', async () => {
		fetchMock.mockResolvedValue(jsonResponse(monthlyOffer));
		renderOffer('month');

		fireEvent.click(
			await screen.findByRole('button', { name: 'Continue to cancel' }),
		);

		expect(screen.getByText('Confirm step')).toBeInTheDocument();
	});

	it('opens the offer review without applying the discount', async () => {
		fetchMock.mockResolvedValue(jsonResponse(monthlyOffer));
		renderOffer('month');

		fireEvent.click(
			await screen.findByRole('button', { name: 'Claim your offer' }),
		);

		expect(await screen.findByText('Offer review')).toBeInTheDocument();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/discounts/preview-discount',
			expect.objectContaining({ method: 'POST' }),
		);
	});
});
