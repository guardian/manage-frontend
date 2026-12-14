import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { guardianAdLite } from '@/client/fixtures/productBuilder/testProducts';
import { useAccountStore } from '@/client/stores/AccountStore';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import { featureSwitches } from '@/shared/featureSwitches';
import { MDA_TEST_USER_HEADER } from '@/shared/productResponse';
import type { ProductTypeWithCancellationFlow } from '@/shared/productTypes';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import {
	CancellationContext,
	CancellationPageTitleContext,
} from '../../CancellationContainer';
import { CancellationReasonContext } from '../../cancellationContexts';
import { CancellationJourneyFunnel } from '../../CancellationJourneyFunnel';
import { ConfirmCancellation } from '../../stages/ConfirmCancellation';
import { ExecuteCancellation } from '../../stages/ExecuteCancellation';
import { SelfServeCancellationAdLite } from '../selfServeCancellationAdLite';

jest.mock('@/client/utilities/fetch', () => ({
	fetchWithDefaultParameters: jest.fn(),
}));

const fetchMock = fetchWithDefaultParameters as jest.Mock;

const subscriptionId = guardianAdLite().subscription.subscriptionId;

const jsonResponse = (ok = true, status = 200) =>
	({
		ok,
		status,
		json: async () => ({}),
	} as Response);

const renderAdLite = (initialPhase: 'confirm' | 'confirmed' = 'confirm') => {
	const productDetail = guardianAdLite();
	return render(
		<MemoryRouter initialEntries={['/cancel/guardianadlite']}>
			<CancellationContext.Provider
				value={{
					productDetail,
					productType:
						PRODUCT_TYPES.guardianadlite as ProductTypeWithCancellationFlow,
				}}
			>
				<Routes>
					<Route
						path="/cancel/guardianadlite"
						element={
							<SelfServeCancellationAdLite
								initialPhase={initialPhase}
							/>
						}
					/>
					<Route path="/" element={<div>Account overview</div>} />
				</Routes>
			</CancellationContext.Provider>
		</MemoryRouter>,
	);
};

const renderJourneyRoute = (
	path: 'confirm' | 'confirmed' | '',
	state?: { selectedReasonId?: string },
) => {
	const productDetail = guardianAdLite();
	return render(
		<MemoryRouter
			initialEntries={[
				{
					pathname: path
						? `/cancel/guardianadlite/${path}`
						: '/cancel/guardianadlite',
					state,
				},
			]}
		>
			<CancellationPageTitleContext.Provider
				value={{ setPageTitle: jest.fn() }}
			>
				<CancellationContext.Provider
					value={{
						productDetail,
						productType:
							PRODUCT_TYPES.guardianadlite as ProductTypeWithCancellationFlow,
					}}
				>
					<CancellationReasonContext.Provider value={undefined}>
						<Routes>
							<Route
								path="/cancel/guardianadlite"
								element={
									<>
										<div>Ad-Lite index</div>
										<Outlet />
									</>
								}
							>
								<Route
									index
									element={<CancellationJourneyFunnel />}
								/>
								<Route
									path="confirm"
									element={<ConfirmCancellation />}
								/>
								<Route
									path="confirmed"
									element={<ExecuteCancellation />}
								/>
							</Route>
						</Routes>
					</CancellationReasonContext.Provider>
				</CancellationContext.Provider>
			</CancellationPageTitleContext.Provider>
		</MemoryRouter>,
	);
};

describe('SelfServeCancellationAdLite', () => {
	const originalFlag = featureSwitches.selfServeCancellation;

	beforeEach(() => {
		fetchMock.mockReset();
		useSelfServeCancellationStore.getState().clearAll();
		useAccountStore.getState().setMdapiResponse({ products: [] });
		featureSwitches.selfServeCancellation = originalFlag;
	});

	afterEach(() => {
		featureSwitches.selfServeCancellation = originalFlag;
	});

	it('shows the confirm screen and returns home when the subscription is kept', () => {
		renderAdLite();

		expect(
			screen.getByRole('heading', {
				name: 'Cancel your Guardian Ad-Lite subscription',
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'If you confirm your cancellation, you will start to see personalised advertising on the Guardian from now on.',
			),
		).toBeInTheDocument();

		fireEvent.click(
			screen.getByRole('button', { name: 'Keep my subscription' }),
		);

		expect(screen.getByText('Account overview')).toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('cancels through the subscription API and shows the soft confirmation', async () => {
		useAccountStore.getState().setMdapiResponse({
			user: {
				firstName: 'test',
				lastName: 'name',
				email: 'reader@example.com',
			},
			products: [guardianAdLite()],
		});
		useSelfServeCancellationStore.getState().setCancellationTiming({
			cancellationMode: 'soft',
			cancellationEffectiveDate: '2026-06-01',
			willRefund: false,
		});
		fetchMock.mockResolvedValue(jsonResponse());
		renderAdLite();

		fireEvent.click(
			screen.getByRole('button', { name: 'Confirm cancellation' }),
		);

		expect(
			await screen.findByRole('heading', {
				name: 'Your subscription has been cancelled',
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'This cancellation will take effect at the end of your current billing period, on 1 June 2026. Until then, you will retain your current subscription benefits.',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You will receive a confirmation email to reader@example.com in the next 24 hours.',
			),
		).toBeInTheDocument();
		expect(fetchMock).toHaveBeenNthCalledWith(
			1,
			`/api/subscriptions/${subscriptionId}/cancel`,
			expect.objectContaining({
				method: 'POST',
				body: JSON.stringify({}),
				headers: expect.objectContaining({
					'Content-Type': 'application/json',
					[MDA_TEST_USER_HEADER]: 'false',
				}),
			}),
		);
		expect(fetchMock).toHaveBeenNthCalledWith(
			2,
			`/api/me/mma/${subscriptionId}`,
			expect.any(Object),
		);

		fireEvent.click(
			screen.getByRole('button', { name: 'Return to your account' }),
		);
		expect(screen.getByText('Account overview')).toBeInTheDocument();
	});

	it('shows the hard confirmation with a refund', async () => {
		useSelfServeCancellationStore.getState().setCancellationTiming({
			cancellationMode: 'hard',
			cancellationEffectiveDate: 'now',
			willRefund: true,
		});
		fetchMock.mockResolvedValue(jsonResponse());
		renderAdLite();

		fireEvent.click(
			screen.getByRole('button', { name: 'Confirm cancellation' }),
		);

		expect(
			await screen.findByText(
				'This cancellation will take effect immediately. Your last payment will be fully refunded. Please allow up to five working days for it to reach you.',
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'You will receive a confirmation email to your registered email address in the next 24 hours.',
			),
		).toBeInTheDocument();
	});

	it('shows the hard confirmation without a refund', async () => {
		useSelfServeCancellationStore.getState().setCancellationTiming({
			cancellationMode: 'hard',
			cancellationEffectiveDate: 'now',
			willRefund: false,
		});
		fetchMock.mockResolvedValue(jsonResponse());
		renderAdLite();

		fireEvent.click(
			screen.getByRole('button', { name: 'Confirm cancellation' }),
		);

		expect(
			await screen.findByText(
				'This cancellation will take effect immediately.',
			),
		).toBeInTheDocument();
		expect(screen.queryByText(/fully refunded/)).not.toBeInTheDocument();
	});

	it('shows the error screen when cancellation fails', async () => {
		fetchMock.mockResolvedValue(jsonResponse(false, 500));
		renderAdLite();

		fireEvent.click(
			screen.getByRole('button', { name: 'Confirm cancellation' }),
		);

		expect(
			await screen.findByRole('heading', { name: 'Oops!' }),
		).toBeInTheDocument();
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('shows the error screen when the subscription refresh fails', async () => {
		fetchMock
			.mockResolvedValueOnce(jsonResponse())
			.mockResolvedValueOnce(jsonResponse(false, 500));
		renderAdLite();

		fireEvent.click(
			screen.getByRole('button', { name: 'Confirm cancellation' }),
		);

		expect(
			await screen.findByRole('heading', { name: 'Oops!' }),
		).toBeInTheDocument();
	});

	it('renders the Ad-Lite journey from the cancel index while the flag is on', () => {
		featureSwitches.selfServeCancellation = true;
		renderJourneyRoute('');

		expect(
			screen.getByRole('heading', {
				name: 'Cancel your Guardian Ad-Lite subscription',
			}),
		).toBeInTheDocument();
	});

	it('keeps the existing confirm screen while the flag is off', () => {
		featureSwitches.selfServeCancellation = false;
		renderJourneyRoute('', { selectedReasonId: 'mma_other' });

		expect(
			screen.getByText(/Guardian website across your devices/),
		).toBeInTheDocument();
		expect(
			screen.queryByText(
				'If you confirm your cancellation, you will start to see personalised advertising on the Guardian from now on.',
			),
		).not.toBeInTheDocument();
	});

	it('sends confirm and confirmed back to the Ad-Lite journey while the flag is on', () => {
		featureSwitches.selfServeCancellation = true;

		const { unmount } = renderJourneyRoute('confirm');
		expect(
			screen.getByRole('heading', {
				name: 'Cancel your Guardian Ad-Lite subscription',
			}),
		).toBeInTheDocument();
		expect(
			screen.queryByText('Is this really goodbye?'),
		).not.toBeInTheDocument();
		unmount();

		renderJourneyRoute('confirmed');
		expect(
			screen.getByRole('heading', {
				name: 'Cancel your Guardian Ad-Lite subscription',
			}),
		).toBeInTheDocument();
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
