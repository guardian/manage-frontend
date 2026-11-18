import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CancellationContext } from '@/client/components/mma/cancel/CancellationContainer';
import type { OptionalCancellationReasonId } from '@/client/components/mma/cancel/cancellationReason';
import { SelfServeCancellationDiscountOffer } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationDiscountOffer';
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
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2027-02-10',
	nextNonDiscountedPaymentDate: '2027-02-10',
	nonDiscountedPayments: [{ date: '2027-02-10', amount: 10 }],
};

const percentageOffer: DiscountPreviewResponse = {
	...freeOffer,
	discountedPrice: 7.5,
	discountPercentage: 25,
	upToPeriods: 3,
};

const jsonResponse = (body: unknown, ok = true) =>
	({
		ok,
		json: async () => body,
	} as Response);

const renderOffer = (
	reasonId: OptionalCancellationReasonId = 'mma_editorial',
) => {
	useSelfServeCancellationStore.getState().clearAll();
	useSelfServeCancellationStore.setState({
		selectedReasonId: reasonId,
		caseId: 'case-123',
	});

	return render(
		<MemoryRouter initialEntries={['/cancel/support/review']}>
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
							path="review"
							element={<SelfServeCancellationDiscountOffer />}
						/>
						<Route
							path="confirm"
							element={<div>Confirm step</div>}
						/>
						<Route
							path="offer-confirmed"
							element={<div>Offer confirmed</div>}
						/>
					</Route>
					<Route path="/" element={<div>Account overview</div>} />
				</Routes>
			</CancellationContext.Provider>
		</MemoryRouter>,
	);
};

describe('SelfServeCancellationDiscountOffer', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('shows a free period from the discount preview', async () => {
		fetchMock.mockResolvedValue(jsonResponse(freeOffer));
		renderOffer();

		expect(
			await screen.findByRole('heading', {
				name: "This doesn't have to be goodbye",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: 'Two months free' }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'Instead of cancelling, enjoy two months with all your existing benefits — for free.',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText('Billing resumes on 10 February 2027'),
		).toBeInTheDocument();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/discounts/preview-discount',
			expect.objectContaining({ method: 'POST' }),
		);
	});

	it('shows a percentage discount from the preview', async () => {
		fetchMock.mockResolvedValue(jsonResponse(percentageOffer));
		renderOffer();

		expect(
			await screen.findByRole('heading', {
				name: '25% off for three months',
			}),
		).toBeInTheDocument();
		expect(document.body.textContent).toContain('£7.5/month');
	});

	it('continues to cancel when the preview is not eligible', async () => {
		fetchMock.mockResolvedValue(jsonResponse({}, false));
		renderOffer();

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: 'Redeem your offer' }),
		).not.toBeInTheDocument();
	});

	it('skips the offer for a reason that does not receive a save', async () => {
		renderOffer('mma_shared_subscription_recipient');

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('continues to cancel when the reader declines the offer', async () => {
		fetchMock.mockResolvedValue(jsonResponse(freeOffer));
		renderOffer();

		fireEvent.click(
			await screen.findByRole('button', {
				name: 'No thanks, continue to cancel',
			}),
		);

		expect(screen.getByText('Confirm step')).toBeInTheDocument();
	});

	it('returns to the account overview', async () => {
		fetchMock.mockResolvedValue(jsonResponse(freeOffer));
		renderOffer();

		fireEvent.click(
			await screen.findByRole('button', {
				name: 'Return to your account',
			}),
		);

		expect(screen.getByText('Account overview')).toBeInTheDocument();
	});

	it('applies the discount and shows the existing confirmation', async () => {
		fetchMock
			.mockResolvedValueOnce(jsonResponse(freeOffer))
			.mockResolvedValueOnce(jsonResponse({}));
		renderOffer();

		fireEvent.click(
			await screen.findByRole('button', { name: 'Redeem your offer' }),
		);

		await waitFor(() => {
			expect(screen.getByText('Offer confirmed')).toBeInTheDocument();
		});
		expect(fetchMock).toHaveBeenLastCalledWith(
			'/api/discounts/apply-discount',
			expect.objectContaining({ method: 'POST' }),
		);
	});

	it('keeps the offer on screen when applying the discount fails', async () => {
		fetchMock
			.mockResolvedValueOnce(jsonResponse(freeOffer))
			.mockResolvedValueOnce(jsonResponse({}, false));
		renderOffer();

		fireEvent.click(
			await screen.findByRole('button', { name: 'Redeem your offer' }),
		);

		expect(await screen.findByRole('alert')).toHaveTextContent(
			'Something went wrong redeeming your offer. Please try again.',
		);
		expect(
			screen.getByRole('button', { name: 'Redeem your offer' }),
		).toBeInTheDocument();
	});
});
