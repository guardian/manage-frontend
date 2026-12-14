import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CancellationContext } from '@/client/components/mma/cancel/CancellationContainer';
import { CancelAlternativeReview } from '@/client/components/mma/cancel/cancellationSaves/CancelAlternativeReview';
import { SelfServeCancellationOfferReview } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationOfferReview';
import {
	digitalPackPaidByDirectDebit,
	supporterPlus,
} from '@/client/fixtures/productBuilder/testProducts';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import { featureSwitches } from '@/shared/featureSwitches';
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

const percentageOffer: DiscountPreviewResponse = {
	...freeOffer,
	discountedPrice: 7.5,
	discountPercentage: 25,
	upToPeriods: 3,
	upToPeriodsType: 'months',
	nextNonDiscountedPaymentDate: '2027-05-10',
};

const jsonResponse = (body: unknown, ok = true) =>
	({
		ok,
		json: async () => body,
	} as Response);

const renderReview = (
	preview: DiscountPreviewResponse | null,
	product: 'supporterplus' | 'digipack' = 'supporterplus',
) => {
	const productDetail =
		product === 'digipack'
			? digitalPackPaidByDirectDebit()
			: supporterPlus();
	const urlPart = PRODUCT_TYPES[product].urlPart;
	return render(
		<MemoryRouter
			initialEntries={[
				{
					pathname: `/cancel/${urlPart}/offer-review`,
					state: preview
						? { ...preview, caseId: 'case-123' }
						: preview,
				},
			]}
		>
			<CancellationContext.Provider
				value={{
					productDetail,
					productType: PRODUCT_TYPES[
						product
					] as ProductTypeWithCancellationFlow,
				}}
			>
				<Routes>
					<Route path={`/cancel/${urlPart}`}>
						<Route
							path="offer-review"
							element={<SelfServeCancellationOfferReview />}
						/>
						<Route
							path="review"
							element={<div>Discount offer</div>}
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

describe('SelfServeCancellationOfferReview', () => {
	const originalFlag = featureSwitches.selfServeCancellation;

	beforeEach(() => {
		fetchMock.mockReset();
		featureSwitches.selfServeCancellation = originalFlag;
	});

	afterAll(() => {
		featureSwitches.selfServeCancellation = originalFlag;
	});

	it('shows the free offer details from the preview', () => {
		renderReview(freeOffer);

		expect(
			screen.getByRole('heading', { name: 'Your offer' }),
		).toBeInTheDocument();
		expect(
			screen.getByRole('heading', {
				name: 'Two months of All-access digital for free',
				level: 4,
			}),
		).toBeInTheDocument();
		expect(screen.getByText('£10/month')).toBeInTheDocument();
		expect(
			screen.getByText(
				'Your offer will begin on your next renewal date: 10 February 2027',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'After your offer period ends, from 10 April 2027, you will be charged £10/month, unless you cancel',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText('You can cancel your auto-renewal at any time'),
		).toBeInTheDocument();
		expect(document.body.textContent).toContain(
			'end of your current monthly payment period',
		);
	});

	it('shows a percentage offer without describing it as free', () => {
		renderReview(percentageOffer);

		expect(screen.getByText('25% off')).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: '£7.5/month', level: 4 }),
		).toBeInTheDocument();
		expect(
			screen.getByText('For your All-access digital subscription'),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You will pay £7.5 per month for 3 months, then £10 per month',
			),
		).toBeInTheDocument();
		expect(document.body.textContent).toContain(
			'If you take up the 25% off offer',
		);
		expect(document.body.textContent).not.toContain('free period');
	});

	it('names the Digital Plus subscription on the offer', () => {
		renderReview(percentageOffer, 'digipack');

		expect(
			screen.getByText('For your Digital plus subscription'),
		).toBeInTheDocument();
	});

	it('returns to the discount offer', () => {
		renderReview(freeOffer);

		fireEvent.click(screen.getByRole('link', { name: 'Go back' }));

		expect(screen.getByText('Discount offer')).toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('returns to the discount offer when the preview is missing', () => {
		renderReview(null);

		expect(screen.getByText('Discount offer')).toBeInTheDocument();
	});

	it('applies the discount and opens the confirmation', async () => {
		fetchMock.mockResolvedValue(jsonResponse({}));
		renderReview(freeOffer);

		fireEvent.click(
			screen.getByRole('button', { name: 'Confirm your offer' }),
		);

		expect(await screen.findByText('Offer confirmed')).toBeInTheDocument();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/discounts/apply-discount',
			expect.objectContaining({
				method: 'POST',
				body: JSON.stringify({
					subscriptionNumber:
						supporterPlus().subscription.subscriptionId,
				}),
				headers: expect.objectContaining({
					'Content-Type': 'application/json',
					'X-Gu-Membership-Test-User': `${
						supporterPlus().isTestUser
					}`,
				}),
			}),
		);
	});

	it('stays on the review when applying the discount fails', async () => {
		fetchMock.mockResolvedValue(jsonResponse({}, false));
		renderReview(freeOffer);

		fireEvent.click(
			screen.getByRole('button', { name: 'Confirm your offer' }),
		);

		expect(
			await screen.findByText('Unable to complete request'),
		).toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: 'Confirm your offer' }),
		).toBeInTheDocument();
	});

	it('uses the self-serve review only while the journey is enabled', async () => {
		featureSwitches.selfServeCancellation = true;
		render(
			<MemoryRouter
				initialEntries={[
					{
						pathname: '/cancel/support/offer-review',
						state: { ...freeOffer, caseId: 'case-123' },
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
						<Route
							path="/cancel/support/offer-review"
							element={<CancelAlternativeReview />}
						/>
					</Routes>
				</CancellationContext.Provider>
			</MemoryRouter>,
		);

		expect(
			await screen.findByRole('heading', { name: 'Your offer' }),
		).toBeInTheDocument();
		expect(
			screen.getByText('If you choose to keep supporting us:'),
		).toBeInTheDocument();
	});
});
