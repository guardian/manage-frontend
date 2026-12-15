import '@testing-library/jest-dom';
import * as Sentry from '@sentry/browser';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
	CancellationContext,
	CancellationPageTitleContext,
} from '@/client/components/mma/cancel/CancellationContainer';
import { CancellationReasonReview } from '@/client/components/mma/cancel/CancellationReasonReview';
import { supporterPlus } from '@/client/fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import { featureSwitches } from '@/shared/featureSwitches';
import type { ProductTypeWithCancellationFlow } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';

jest.mock('@sentry/browser', () => ({
	captureException: jest.fn(),
	captureMessage: jest.fn(),
}));

jest.mock('@/client/utilities/fetch', () => ({
	fetchWithDefaultParameters: jest.fn(),
}));

const fetchWithDefaultParametersMock = fetchWithDefaultParameters as jest.Mock;

const freeOffer: DiscountPreviewResponse = {
	discountedPrice: 0,
	discountPercentage: 100,
	upToPeriods: 2,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2027-02-10',
	nextNonDiscountedPaymentDate: '2027-02-10',
	nonDiscountedPayments: [{ date: '2027-02-10', amount: 10 }],
};

const jsonResponse = (body: unknown, ok = true, status = ok ? 200 : 500) =>
	({
		ok,
		status,
		json: async () => body,
	} as Response);

const renderReview = (feedback: string) => {
	useSelfServeCancellationStore.getState().clearAll();
	useSelfServeCancellationStore.setState({
		selectedReasonId: 'mma_editorial',
		cancellationFeedback: feedback,
		cancellationMode: 'hard',
		cancellationEffectiveDate: 'now',
		willRefund: false,
	});

	return render(
		<MemoryRouter initialEntries={['/cancel/support/review']}>
			<CancellationPageTitleContext.Provider
				value={{ setPageTitle: jest.fn() }}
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
								path="review"
								element={<CancellationReasonReview />}
							/>
						</Route>
					</Routes>
				</CancellationContext.Provider>
			</CancellationPageTitleContext.Provider>
		</MemoryRouter>,
	);
};

describe('self-serve cancellation feedback', () => {
	const originalFlag = featureSwitches.selfServeCancellation;
	const originalFetch = global.fetch;

	beforeEach(() => {
		featureSwitches.selfServeCancellation = true;
		jest.mocked(Sentry.captureException).mockClear();
		jest.mocked(Sentry.captureMessage).mockClear();
		fetchWithDefaultParametersMock.mockReset();
		fetchWithDefaultParametersMock.mockResolvedValue(
			jsonResponse(freeOffer),
		);
		global.fetch = jest.fn(async (input: RequestInfo | URL) => {
			const url =
				typeof input === 'string'
					? input
					: input instanceof URL
					? input.toString()
					: input.url;
			if (url.endsWith('/api/case')) {
				return jsonResponse({ id: 'case-123' });
			}
			throw new Error(`Unexpected fetch ${url}`);
		}) as typeof fetch;
	});

	afterEach(() => {
		featureSwitches.selfServeCancellation = originalFlag;
		global.fetch = originalFetch;
	});

	it('stores reason feedback before showing the save step', async () => {
		let resolveFeedback: (response: Response) => void = () => undefined;
		const feedbackPromise = new Promise<Response>((resolve) => {
			resolveFeedback = resolve;
		});
		fetchWithDefaultParametersMock.mockImplementation((url: string) => {
			if (String(url).includes('/api/case/')) {
				return feedbackPromise;
			}
			return Promise.resolve(jsonResponse(freeOffer));
		});

		renderReview('Too expensive');

		await waitFor(() => {
			expect(fetchWithDefaultParametersMock).toHaveBeenCalledWith(
				'/api/case/case-123',
				expect.objectContaining({
					method: 'PATCH',
					body: JSON.stringify({
						Description: 'Too expensive',
						Subject: 'Online Cancellation Query',
					}),
					headers: expect.objectContaining({
						'x-logging-code-suffix': '_FEEDBACK',
					}),
				}),
			);
		});
		expect(fetchWithDefaultParametersMock).not.toHaveBeenCalledWith(
			'/api/discounts/preview-discount',
			expect.anything(),
		);
		expect(
			screen.queryByRole('heading', {
				name: "This doesn't have to be goodbye",
			}),
		).not.toBeInTheDocument();

		resolveFeedback(jsonResponse({ message: 'success' }));

		expect(
			await screen.findByRole('heading', {
				name: "This doesn't have to be goodbye",
			}),
		).toBeInTheDocument();
		expect(fetchWithDefaultParametersMock).toHaveBeenCalledWith(
			'/api/discounts/preview-discount',
			expect.objectContaining({ method: 'POST' }),
		);
	});

	it('skips the feedback update when the comment is blank', async () => {
		renderReview('   ');

		expect(
			await screen.findByRole('heading', {
				name: "This doesn't have to be goodbye",
			}),
		).toBeInTheDocument();
		expect(fetchWithDefaultParametersMock).not.toHaveBeenCalledWith(
			expect.stringContaining('/api/case/'),
			expect.anything(),
		);
	});

	it('shows the save step when storing feedback fails', async () => {
		fetchWithDefaultParametersMock.mockImplementation((url: string) => {
			if (String(url).includes('/api/case/')) {
				return Promise.reject(new Error('network'));
			}
			return Promise.resolve(jsonResponse(freeOffer));
		});

		renderReview('Too expensive');

		expect(
			await screen.findByRole('heading', {
				name: "This doesn't have to be goodbye",
			}),
		).toBeInTheDocument();
		expect(Sentry.captureException).toHaveBeenCalledWith(expect.any(Error));
	});

	it('reports a failed feedback response and still shows the save step', async () => {
		fetchWithDefaultParametersMock.mockImplementation((url: string) => {
			if (String(url).includes('/api/case/')) {
				return Promise.resolve(
					jsonResponse({ message: 'nope' }, false, 500),
				);
			}
			return Promise.resolve(jsonResponse(freeOffer));
		});

		renderReview('Too expensive');

		expect(
			await screen.findByRole('heading', {
				name: "This doesn't have to be goodbye",
			}),
		).toBeInTheDocument();
		expect(Sentry.captureMessage).toHaveBeenCalledWith(
			'Cancellation feedback update failed with status 500',
		);
		expect(Sentry.captureException).not.toHaveBeenCalled();
	});
});
