import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CancellationContext } from '@/client/components/mma/cancel/CancellationContainer';
import type { OptionalCancellationReasonId } from '@/client/components/mma/cancel/cancellationReason';
import { SelfServeCancellationContributionSave } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationContributionSave';
import {
	annualContributionPaidByCardWithCurrency,
	monthlyContributionPaidByCard,
} from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import { contribToSupporterPlusFetch } from '@/client/utilities/productUtils';
import { featureSwitches } from '@/shared/featureSwitches';
import type { ProductDetail } from '@/shared/productResponse';
import type { ProductTypeWithCancellationFlow } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';

jest.mock('@/client/utilities/fetch', () => ({
	fetchWithDefaultParameters: jest.fn(),
}));

jest.mock('@/client/utilities/productUtils', () => ({
	...jest.requireActual('@/client/utilities/productUtils'),
	contribToSupporterPlusFetch: jest.fn(),
}));

const fetchMock = fetchWithDefaultParameters as jest.Mock;
const switchMock = contribToSupporterPlusFetch as jest.Mock;

const pausePreview: DiscountPreviewResponse = {
	discountedPrice: 0,
	discountPercentage: 100,
	upToPeriods: 2,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2024-05-30',
	nextNonDiscountedPaymentDate: '2024-07-30',
	nonDiscountedPayments: [{ date: '2024-07-30', amount: 7 }],
};

const switchPreview = {
	amountPayableToday: 0,
	supporterPlusPurchaseAmount: 120,
	contributionRefundAmount: 0,
	nextPaymentDate: '2027-02-10',
};

const jsonResponse = (body: unknown, ok = true) =>
	({
		ok,
		json: async () => body,
	} as Response);

const Destination = ({ label }: { label: string }) => {
	const location = useLocation();
	const state = location.state as {
		caseId?: string;
		cancellationPolicy?: string;
	} | null;
	return (
		<div>
			{label} {state?.caseId} {state?.cancellationPolicy}
		</div>
	);
};

const renderSave = (
	productDetail: ProductDetail,
	reasonId: OptionalCancellationReasonId = 'mma_editorial',
) => {
	useSelfServeCancellationStore.getState().clearAll();
	useSelfServeCancellationStore.setState({
		selectedReasonId: reasonId,
		caseId: 'case-123',
	});

	return render(
		<MemoryRouter initialEntries={['/cancel/contributions/review']}>
			<CancellationContext.Provider
				value={{
					productDetail,
					productType:
						PRODUCT_TYPES.contributions as ProductTypeWithCancellationFlow,
				}}
			>
				<Routes>
					<Route path="/cancel/contributions">
						<Route
							path="review"
							element={<SelfServeCancellationContributionSave />}
						/>
						<Route
							path="confirm"
							element={<Destination label="Confirm step" />}
						/>
						<Route
							path="offer-review"
							element={<Destination label="Offer review" />}
						/>
						<Route
							path="switch"
							element={<Destination label="Switch step" />}
						/>
						<Route
							path="contact-us"
							element={<Destination label="Contact step" />}
						/>
					</Route>
				</Routes>
			</CancellationContext.Provider>
		</MemoryRouter>,
	);
};

describe('SelfServeCancellationContributionSave', () => {
	const originalPauseFlag = featureSwitches.contributionCancellationPause;

	beforeEach(() => {
		fetchMock.mockReset();
		switchMock.mockReset();
		featureSwitches.contributionCancellationPause = true;
	});

	afterEach(() => {
		featureSwitches.contributionCancellationPause = originalPauseFlag;
	});

	it('shows the self-serve pause offer and continues to offer review', async () => {
		fetchMock.mockResolvedValue(jsonResponse(pausePreview));
		renderSave(monthlyContributionPaidByCard());

		expect(
			await screen.findByText(
				'Instead of cancelling, you can pause your recurring payment for two months.',
			),
		).toBeInTheDocument();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/discounts/preview-discount',
			expect.objectContaining({ method: 'POST' }),
		);
		expect(switchMock).not.toHaveBeenCalled();

		fireEvent.click(
			screen.getByRole('button', { name: 'Yes, pause my support' }),
		);

		expect(
			await screen.findByText('Offer review case-123'),
		).toBeInTheDocument();
	});

	it('continues to confirm from the pause offer', async () => {
		fetchMock.mockResolvedValue(jsonResponse(pausePreview));
		renderSave(monthlyContributionPaidByCard());

		fireEvent.click(
			await screen.findByRole('button', {
				name: 'No thanks, continue to cancel',
			}),
		);

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
	});

	it('continues to confirm when the pause preview is not eligible', async () => {
		fetchMock.mockResolvedValue(jsonResponse({ message: 'no' }, false));
		renderSave(monthlyContributionPaidByCard());

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
	});

	it('skips the save for a shared subscription without calling the preview', async () => {
		renderSave(
			monthlyContributionPaidByCard(),
			'mma_shared_subscription_recipient',
		);

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
		expect(switchMock).not.toHaveBeenCalled();
	});

	it('continues to confirm when the pause feature is off', async () => {
		featureSwitches.contributionCancellationPause = false;
		renderSave(monthlyContributionPaidByCard());

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
		await waitFor(() => {
			expect(fetchMock).not.toHaveBeenCalled();
		});
	});

	it('sends an eligible annual contribution to the existing switch screen', async () => {
		switchMock.mockResolvedValue(jsonResponse(switchPreview));
		renderSave(
			annualContributionPaidByCardWithCurrency(
				'GBP',
				'United Kingdom',
				10000,
			),
			'mma_financial_circumstances',
		);

		expect(
			await screen.findByText('Switch step case-123 Today'),
		).toBeInTheDocument();
		expect(switchMock).toHaveBeenCalledWith(
			expect.any(String),
			true,
			expect.any(Boolean),
			true,
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('sends a low-priced UK contribution to contact us when the switch preview fails', async () => {
		switchMock.mockResolvedValue(jsonResponse({ message: 'no' }, false));
		renderSave(
			annualContributionPaidByCardWithCurrency(
				'GBP',
				'United Kingdom',
				1,
			),
			'mma_financial_circumstances',
		);

		expect(
			await screen.findByText('Contact step case-123 Today'),
		).toBeInTheDocument();
	});

	it('continues to confirm when an expensive switch preview fails', async () => {
		switchMock.mockResolvedValue(jsonResponse({ message: 'no' }, false));
		renderSave(
			annualContributionPaidByCardWithCurrency(
				'GBP',
				'United Kingdom',
				99999900,
			),
			'mma_financial_circumstances',
		);

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
	});

	it('does not offer a switch for a reason that is not eligible', async () => {
		renderSave(
			annualContributionPaidByCardWithCurrency(
				'GBP',
				'United Kingdom',
				10000,
			),
			'mma_editorial',
		);

		expect(await screen.findByText('Confirm step')).toBeInTheDocument();
		expect(switchMock).not.toHaveBeenCalled();
	});
});
