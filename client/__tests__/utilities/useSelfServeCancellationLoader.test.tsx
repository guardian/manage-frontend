import '@testing-library/jest-dom';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ProductDetail } from '@/shared/productResponse';
import type { ProductType } from '@/shared/productTypes';
import { cancellationDateFetcher } from '../../components/mma/cancel/cancellationDateResponse';
import { useAccountStore } from '../../stores/AccountStore';
import { useSelfServeCancellationStore } from '../../stores/SelfServeCancellationStore';
import { fetchWithDefaultParameters } from '../../utilities/fetch';
import { useSelfServeCancellationLoader } from '../../utilities/hooks/useSelfServeCancellationLoader';

jest.mock('@sentry/browser', () => ({
	captureException: jest.fn(),
	captureMessage: jest.fn(),
}));

jest.mock('../../components/mma/cancel/cancellationDateResponse', () => ({
	cancellationDateFetcher: jest.fn(),
}));

jest.mock('../../utilities/fetch', () => ({
	fetchWithDefaultParameters: jest.fn(),
}));

const fetchMock = fetchWithDefaultParameters as jest.Mock;

const previewResponse = (body: unknown, ok = true, status = ok ? 200 : 400) =>
	({
		ok,
		status,
		json: async () => body,
	} as unknown as Response);

const mockCancellationDate = (cancellationEffectiveDate: string | null) => {
	(cancellationDateFetcher as jest.Mock).mockImplementation(
		() => async () =>
			({
				ok: true,
				headers: { get: () => null },
				json: async () => ({ cancellationEffectiveDate }),
			} as unknown as Response),
	);
};

const productType = {
	productType: 'guardianweekly',
	allProductsProductTypeFilterString: 'GuardianWeekly',
} as unknown as ProductType;

const productDetail = (subscriptionId: string) =>
	({
		isTestUser: false,
		subscription: { subscriptionId },
	} as unknown as ProductDetail);

const contribution = {
	productType: 'contributions',
	allProductsProductTypeFilterString: 'Contribution',
} as unknown as ProductType;

beforeEach(() => {
	useSelfServeCancellationStore.getState().clearAll();
	useAccountStore.getState().clearAccount();
	mockCancellationDate('2026-06-01');
	fetchMock.mockReset();
	fetchMock.mockRejectedValue(new Error('unexpected preview'));
});

const waitForTiming = async () => {
	await waitFor(() => {
		expect(
			useSelfServeCancellationStore.getState().cancellationMode,
		).not.toBe(null);
	});
};

describe('useSelfServeCancellationLoader', () => {
	it('uses an immediate cancellation preview for all-access digital', async () => {
		(cancellationDateFetcher as jest.Mock).mockClear();
		fetchMock.mockResolvedValue(
			previewResponse({ type: 'immediate', willRefund: true }),
		);
		const allAccess = {
			productType: 'supporterplus',
			allProductsProductTypeFilterString: 'SupporterPlus',
		} as unknown as ProductType;

		renderHook(() =>
			useSelfServeCancellationLoader({
				productType: allAccess,
				routerProductDetail: productDetail('A-S0009'),
			}),
		);

		await waitFor(() => {
			expect(
				useSelfServeCancellationStore.getState().cancellationMode,
			).toBe('hard');
		});
		expect(
			useSelfServeCancellationStore.getState().cancellationEffectiveDate,
		).toBe('now');
		expect(useSelfServeCancellationStore.getState().willRefund).toBe(true);
		expect(cancellationDateFetcher).not.toHaveBeenCalled();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/subscriptions/A-S0009/preview-cancellation',
			expect.objectContaining({
				method: 'POST',
				body: JSON.stringify({}),
			}),
		);
	});

	it('keeps an unpaid all-access preview immediate without a refund', async () => {
		fetchMock.mockResolvedValue(
			previewResponse({ type: 'immediate', willRefund: false }),
		);
		const allAccess = {
			productType: 'supporterplus',
			allProductsProductTypeFilterString: 'SupporterPlus',
		} as unknown as ProductType;

		renderHook(() =>
			useSelfServeCancellationLoader({
				productType: allAccess,
				routerProductDetail: productDetail('A-S0009'),
			}),
		);

		await waitFor(() => {
			expect(
				useSelfServeCancellationStore.getState().cancellationMode,
			).toBe('hard');
		});
		expect(useSelfServeCancellationStore.getState().willRefund).toBe(false);
		expect(cancellationDateFetcher).not.toHaveBeenCalled();
	});

	it('uses an immediate cancellation preview for Digital Plus', async () => {
		(cancellationDateFetcher as jest.Mock).mockClear();
		fetchMock.mockResolvedValue(
			previewResponse({ type: 'immediate', willRefund: true }),
		);
		const digitalPlus = {
			productType: 'digipack',
			allProductsProductTypeFilterString: 'DigitalPack',
		} as unknown as ProductType;

		renderHook(() =>
			useSelfServeCancellationLoader({
				productType: digitalPlus,
				routerProductDetail: productDetail('A-S0010'),
			}),
		);

		await waitFor(() => {
			expect(
				useSelfServeCancellationStore.getState().cancellationMode,
			).toBe('hard');
		});
		expect(
			useSelfServeCancellationStore.getState().cancellationEffectiveDate,
		).toBe('now');
		expect(useSelfServeCancellationStore.getState().willRefund).toBe(true);
		expect(cancellationDateFetcher).not.toHaveBeenCalled();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/subscriptions/A-S0010/preview-cancellation',
			expect.objectContaining({
				method: 'POST',
				body: JSON.stringify({}),
			}),
		);
	});

	it('keeps an unpaid Digital Plus preview immediate without a refund', async () => {
		fetchMock.mockResolvedValue(
			previewResponse({ type: 'immediate', willRefund: false }),
		);
		const digitalPlus = {
			productType: 'digipack',
			allProductsProductTypeFilterString: 'DigitalPack',
		} as unknown as ProductType;

		renderHook(() =>
			useSelfServeCancellationLoader({
				productType: digitalPlus,
				routerProductDetail: productDetail('A-S0010'),
			}),
		);

		await waitFor(() => {
			expect(
				useSelfServeCancellationStore.getState().cancellationMode,
			).toBe('hard');
		});
		expect(useSelfServeCancellationStore.getState().willRefund).toBe(false);
		expect(cancellationDateFetcher).not.toHaveBeenCalled();
	});

	it('uses an immediate cancellation preview for a recurring contribution', async () => {
		(cancellationDateFetcher as jest.Mock).mockClear();
		fetchMock.mockResolvedValue(
			previewResponse({ type: 'immediate', willRefund: true }),
		);

		renderHook(() =>
			useSelfServeCancellationLoader({
				productType: contribution,
				routerProductDetail: productDetail('A-S00303370'),
			}),
		);

		await waitFor(() => {
			expect(
				useSelfServeCancellationStore.getState().cancellationMode,
			).toBe('hard');
		});
		expect(
			useSelfServeCancellationStore.getState().cancellationEffectiveDate,
		).toBe('now');
		expect(useSelfServeCancellationStore.getState().willRefund).toBe(true);
		expect(cancellationDateFetcher).not.toHaveBeenCalled();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/subscriptions/A-S00303370/preview-cancellation',
			expect.objectContaining({
				method: 'POST',
				body: JSON.stringify({}),
			}),
		);
	});

	it('uses a scheduled cancellation preview as a soft cancellation', async () => {
		fetchMock.mockResolvedValue(
			previewResponse({
				type: 'scheduled',
				accessEndDate: '2026-06-01',
			}),
		);

		renderHook(() =>
			useSelfServeCancellationLoader({
				productType: contribution,
				routerProductDetail: productDetail('A-S00303370'),
			}),
		);

		await waitFor(() => {
			expect(
				useSelfServeCancellationStore.getState().cancellationMode,
			).toBe('soft');
		});
		expect(
			useSelfServeCancellationStore.getState().cancellationEffectiveDate,
		).toBe('2026-06-01');
		expect(useSelfServeCancellationStore.getState().willRefund).toBe(false);
		expect(cancellationDateFetcher).not.toHaveBeenCalled();
	});

	it('does not treat a failed cancellation preview as an immediate cancellation', async () => {
		fetchMock.mockResolvedValue(
			previewResponse({ message: 'no' }, false, 400),
		);

		const { result } = renderHook(() =>
			useSelfServeCancellationLoader({
				productType: contribution,
				routerProductDetail: productDetail('A-S00303370'),
			}),
		);

		await waitFor(() => {
			expect(result.current.hasTimingError).toBe(true);
		});
		expect(
			useSelfServeCancellationStore.getState().cancellationMode,
		).toBeNull();
		expect(result.current.isLoading).toBe(false);
	});

	it('hydrates the store from routerProductDetail and resets the journey on first entry', async () => {
		const { setSelectedReasonId } =
			useSelfServeCancellationStore.getState();
		// Pretend a previous journey left state behind.
		setSelectedReasonId('mma_editorial');

		const route = productDetail('A-S0001');
		const { result } = renderHook(() =>
			useSelfServeCancellationLoader({
				productType,
				routerProductDetail: route,
			}),
		);

		await waitForTiming();

		expect(result.current).toEqual({
			isLoading: false,
			shouldRedirect: false,
			hasTimingError: false,
			retryTiming: expect.any(Function),
		});
		const state = useSelfServeCancellationStore.getState();
		expect(state.productDetail).toBe(route);
		// Stale journey data was cleared on entry.
		expect(state.selectedReasonId).toBeUndefined();
		expect(state.cancellationMode).toBe('soft');
		expect(state.cancellationEffectiveDate).toBe('2026-06-01');
	});

	it('treats an immediate cancellation date as a hard cancellation', async () => {
		mockCancellationDate('now');
		const route = productDetail('A-S0001');
		renderHook(() =>
			useSelfServeCancellationLoader({
				productType,
				routerProductDetail: route,
			}),
		);

		await waitForTiming();

		const state = useSelfServeCancellationStore.getState();
		expect(state.cancellationMode).toBe('hard');
		expect(state.cancellationEffectiveDate).toBe('now');
	});

	it('does not treat a failed cancellation date as a hard cancellation', async () => {
		(cancellationDateFetcher as jest.Mock).mockImplementation(
			() => async () => {
				throw new Error('cancellation date failed');
			},
		);
		const { result } = renderHook(() =>
			useSelfServeCancellationLoader({
				productType,
				routerProductDetail: productDetail('A-S0001'),
			}),
		);

		await waitFor(() => {
			expect(result.current.hasTimingError).toBe(true);
		});

		expect(
			useSelfServeCancellationStore.getState().cancellationMode,
		).toBeNull();
		expect(result.current.isLoading).toBe(false);

		mockCancellationDate('2026-06-01');
		act(() => {
			result.current.retryTiming();
		});

		await waitForTiming();
		expect(result.current.hasTimingError).toBe(false);
		expect(useSelfServeCancellationStore.getState().cancellationMode).toBe(
			'soft',
		);
	});

	it('does not re-reset journey state on re-render with the same subscription', async () => {
		const route = productDetail('A-S0001');
		const { rerender } = renderHook(
			(props: { routerProductDetail: ProductDetail }) =>
				useSelfServeCancellationLoader({
					productType,
					routerProductDetail: props.routerProductDetail,
				}),
			{
				initialProps: { routerProductDetail: route },
			},
		);

		await waitForTiming();

		// Simulate progress through the journey after initial hydration.
		act(() => {
			useSelfServeCancellationStore
				.getState()
				.setSelectedReasonId('mma_editorial');
		});

		rerender({ routerProductDetail: route });

		expect(useSelfServeCancellationStore.getState().selectedReasonId).toBe(
			'mma_editorial',
		);
	});

	it('resets the journey when the routerProductDetail subscription changes', async () => {
		const initial = productDetail('A-S0001');
		const next = productDetail('A-S0002');

		const { rerender } = renderHook(
			(props: { routerProductDetail: ProductDetail }) =>
				useSelfServeCancellationLoader({
					productType,
					routerProductDetail: props.routerProductDetail,
				}),
			{
				initialProps: { routerProductDetail: initial },
			},
		);

		await waitForTiming();

		act(() => {
			useSelfServeCancellationStore
				.getState()
				.setSelectedReasonId('mma_editorial');
		});

		mockCancellationDate('2026-07-01');
		rerender({ routerProductDetail: next });
		await waitFor(() => {
			expect(
				useSelfServeCancellationStore.getState()
					.cancellationEffectiveDate,
			).toBe('2026-07-01');
		});

		const state = useSelfServeCancellationStore.getState();
		expect(state.productDetail).toBe(next);
		expect(state.selectedReasonId).toBeUndefined();
	});
});
