import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CancellationContext } from '@/client/components/mma/cancel/CancellationContainer';
import { SelfServeCancellationOfferConfirmed } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationOfferConfirmed';
import { toMembersDataApiResponse } from '@/client/fixtures/mdapiResponse';
import { ProductBuilder } from '@/client/fixtures/productBuilder/productBuilder';
import {
	digitalPackPaidByDirectDebit,
	monthlyContributionPaidByCard,
	supporterPlus,
} from '@/client/fixtures/productBuilder/testProducts';
import { useAccountStore } from '@/client/stores/AccountStore';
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

const renderConfirmed = (
	preview: DiscountPreviewResponse | null,
	productType: ProductTypeWithCancellationFlow = PRODUCT_TYPES.supporterplus as ProductTypeWithCancellationFlow,
	productDetail = supporterPlus(),
) => {
	useSelfServeCancellationStore.getState().clearAll();
	useSelfServeCancellationStore.setState({ caseId: 'case-123' });

	return render(
		<MemoryRouter
			initialEntries={[
				{
					pathname: '/cancel/support/offer-confirmed',
					state: preview
						? { ...preview, caseId: 'case-123' }
						: preview,
				},
			]}
		>
			<CancellationContext.Provider
				value={{
					productDetail,
					productType,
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

	it('records an accepted contribution pause as a pause save', async () => {
		renderConfirmed(
			freeOffer,
			PRODUCT_TYPES.contributions as ProductTypeWithCancellationFlow,
			monthlyContributionPaidByCard(),
		);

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
		expect(screen.getByText('What happens next?')).toBeInTheDocument();
		expect(
			screen.getByText(
				"Don't forget to sign in on all your devices to enjoy your benefits.",
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole('link', { name: 'Continue reading the Guardian' }),
		).toBeInTheDocument();
		expect(
			screen.queryByText('With your offer, you can continue to enjoy:'),
		).not.toBeInTheDocument();
		expect(
			screen.queryByText(
				"If you haven't already, download the Guardian App",
			),
		).not.toBeInTheDocument();
		expect(
			screen.queryByText(
				"If you haven't already, download the Feast App",
			),
		).not.toBeInTheDocument();

		await waitFor(() => {
			expect(fetchMock).toHaveBeenCalledWith(
				'/api/case/case-123',
				expect.objectContaining({
					method: 'PATCH',
					body: JSON.stringify({
						Description: 'User paused instead of cancelling',
						Subject:
							'Online Cancellation Save Discount - Pause for 2 months',
					}),
					headers: expect.objectContaining({
						'x-logging-code-suffix': '_PAUSE',
					}),
				}),
			);
		});
	});

	it('shows when a percentage offer is billed', async () => {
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

		await waitFor(() => {
			expect(fetchMock).toHaveBeenCalledWith(
				'/api/case/case-123',
				expect.objectContaining({
					body: JSON.stringify({
						Description: 'User took offer instead of cancelling',
						Subject:
							'Online Cancellation Save Discount - 25% off for 3 months',
					}),
				}),
			);
		});
	});

	it('returns to the account overview', () => {
		renderConfirmed(freeOffer);

		fireEvent.click(
			screen.getByRole('button', { name: 'Return to your account' }),
		);

		expect(screen.getByText('Account overview')).toBeInTheDocument();
	});

	it('shows the Digital Plus thank you for a monthly offer', async () => {
		const productDetail = new ProductBuilder(digitalPackPaidByDirectDebit())
			.withBillingPeriod('month')
			.getProductDetailObject();
		useAccountStore
			.getState()
			.setMdapiResponse(toMembersDataApiResponse(productDetail));

		render(
			<MemoryRouter
				initialEntries={[
					{
						pathname: '/cancel/digital/offer-confirmed',
						state: {
							...percentageOffer,
							upToPeriodsType: 'month',
							caseId: 'case-123',
							nonDiscountedPayments: [
								{ date: '2027-03-01', amount: 12 },
							],
						},
					},
				]}
			>
				<CancellationContext.Provider
					value={{
						productDetail,
						productType:
							PRODUCT_TYPES.digipack as ProductTypeWithCancellationFlow,
					}}
				>
					<Routes>
						<Route path="/cancel/digital">
							<Route
								path="offer-confirmed"
								element={
									<SelfServeCancellationOfferConfirmed />
								}
							/>
						</Route>
						<Route path="/" element={<div>Account overview</div>} />
					</Routes>
				</CancellationContext.Provider>
			</MemoryRouter>,
		);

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
				'We have sent you a discount confirmation to test@test.com',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText('25% discount for 3 months'),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You will pay £7.50 per month for 3 months, then £12 per month',
			),
		).toBeInTheDocument();
		expect(screen.getByText('Your billing date')).toBeInTheDocument();
		expect(screen.getByText('27 November 2021')).toBeInTheDocument();
		expect(
			screen.queryByText('What happens next?'),
		).not.toBeInTheDocument();

		fireEvent.click(
			screen.getByRole('link', { name: 'Back to Account overview' }),
		);
		expect(screen.getByText('Account overview')).toBeInTheDocument();

		await waitFor(() => {
			expect(fetchMock).toHaveBeenCalled();
		});
	});

	it('shows the yearly Digital Plus price without a period on the discounted amount', () => {
		const productDetail = digitalPackPaidByDirectDebit();
		useAccountStore
			.getState()
			.setMdapiResponse(toMembersDataApiResponse(productDetail));

		render(
			<MemoryRouter
				initialEntries={[
					{
						pathname: '/cancel/digital/offer-confirmed',
						state: {
							discountedPrice: 111.75,
							discountPercentage: 25,
							upToPeriods: 12,
							upToPeriodsType: 'month',
							caseId: 'case-123',
							firstDiscountedPaymentDate: '2026-12-01',
							nextNonDiscountedPaymentDate: '2027-12-01',
							nonDiscountedPayments: [
								{ date: '2027-12-01', amount: 149 },
							],
						},
					},
				]}
			>
				<CancellationContext.Provider
					value={{
						productDetail,
						productType:
							PRODUCT_TYPES.digipack as ProductTypeWithCancellationFlow,
					}}
				>
					<Routes>
						<Route
							path="/cancel/digital/offer-confirmed"
							element={<SelfServeCancellationOfferConfirmed />}
						/>
					</Routes>
				</CancellationContext.Provider>
			</MemoryRouter>,
		);

		expect(
			screen.getByText('25% discount for 12 months'),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You will pay £111.75 for the next 12 months, then £149 per year',
			),
		).toBeInTheDocument();
	});

	it('returns to the discount offer when the preview is missing', () => {
		renderConfirmed(null);

		expect(screen.getByText('Discount offer')).toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
