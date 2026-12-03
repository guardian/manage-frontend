import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CancellationContext } from '@/client/components/mma/cancel/CancellationContainer';
import { SelfServeCancellationOfferConfirmed } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationOfferConfirmed';
import { supporterPlus } from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import type { ProductTypeWithCancellationFlow } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';

jest.mock('@/client/utilities/fetch', () => ({
	fetchWithDefaultParameters: jest.fn(),
}));

const fetchMock = fetchWithDefaultParameters as jest.Mock;

const freeOffer: DiscountPreviewResponse = {
	discountedPrice: 0,
	discountPercentage: 100,
	upToPeriods: 2,
	upToPeriodsType: 'months',
	firstDiscountedPaymentDate: '2027-02-10',
	nextNonDiscountedPaymentDate: '2027-04-10',
	nonDiscountedPayments: [{ date: '2027-04-10', amount: 10 }],
};

const renderConfirmed = (preview: DiscountPreviewResponse | null) => {
	useSelfServeCancellationStore.getState().clearAll();
	useSelfServeCancellationStore.setState({ caseId: 'case-123' });

	return render(
		<MemoryRouter
			initialEntries={[
				{
					pathname: '/cancel/support/offer-confirmed',
					state: preview,
				},
			]}
		>
			<CancellationContext.Provider
				value={{
					productDetail: supporterPlus(),
					productType:
						PRODUCT_TYPES.supporterplus as ProductTypeWithCancellationFlow,
				}}
			>
				<Routes>
					<Route path="/cancel/support">
						<Route
							path="offer-confirmed"
							element={<SelfServeCancellationOfferConfirmed />}
						/>
						<Route
							path="review"
							element={<div>Discount offer</div>}
						/>
					</Route>
					<Route path="/" element={<div>Account overview</div>} />
				</Routes>
			</CancellationContext.Provider>
		</MemoryRouter>,
	);
};

const percentageOffer: DiscountPreviewResponse = {
	...freeOffer,
	discountedPrice: 7.5,
	discountPercentage: 25,
	upToPeriods: 3,
	firstDiscountedPaymentDate: '2026-12-01',
};

describe('SelfServeCancellationOfferConfirmed', () => {
	beforeEach(() => {
		fetchMock.mockReset();
		fetchMock.mockResolvedValue({ ok: true });
	});

	it('thanks the reader and records the save on the case', async () => {
		renderConfirmed(freeOffer);

		expect(
			screen.getByRole('heading', {
				name: 'Thank you for choosing to stay with us',
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'Your support will continue to power our independent journalism.',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You will receive an email confirming the details of your offer',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You can continue enjoying all the benefits of your All-access digital subscription',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText('With your offer, you can continue to enjoy:'),
		).toBeInTheDocument();
		expect(
			screen.queryByText(/billed at a discounted rate/),
		).not.toBeInTheDocument();

		await waitFor(() => {
			expect(fetchMock).toHaveBeenCalledWith(
				'/api/case/case-123',
				expect.objectContaining({
					method: 'PATCH',
					body: JSON.stringify({
						Description: 'User took offer instead of cancelling',
						Subject:
							'Online Cancellation Save Discount - Free for 2 months',
					}),
					headers: expect.objectContaining({
						'x-logging-code-suffix': '_OFFER',
						'X-Gu-Membership-Test-User': 'false',
					}),
				}),
			);
		});
	});

	it('shows when a percentage offer is billed', () => {
		renderConfirmed(percentageOffer);

		expect(
			screen.getByText(
				'Your valued support powers independent journalism.',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You will continue enjoying all the benefits of your All-access digital subscription.',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You will be billed at a discounted rate on 1 December 2026',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText('With your offer, you will continue to enjoy:'),
		).toBeInTheDocument();
	});

	it('returns to the account overview', () => {
		renderConfirmed(freeOffer);

		fireEvent.click(
			screen.getByRole('button', { name: 'Return to your account' }),
		);

		expect(screen.getByText('Account overview')).toBeInTheDocument();
	});

	it('returns to the discount offer when the preview is missing', () => {
		renderConfirmed(null);

		expect(screen.getByText('Discount offer')).toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
