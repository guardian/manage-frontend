import { digitalPackPaidByDirectDebit } from '@/client/fixtures/productBuilder/testProducts';
import type { MembersDataApiResponse } from '@/shared/productResponse';
import { isCancelled } from '../../CancellationSummary';
import { cancellationOutcomeProduct } from '../selfServeCancellationExecute';

describe('cancellation outcome after a self-serve cancel', () => {
	const beforeCancelling = digitalPackPaidByDirectDebit();

	it('treats an empty product list as a successful cancellation', () => {
		const response: MembersDataApiResponse = {
			products: [],
		};

		const outcome = cancellationOutcomeProduct(response, beforeCancelling);

		expect(isCancelled(outcome.subscription)).toBe(true);
		expect(outcome.mmaProductKey).toBe(beforeCancelling.mmaProductKey);
		expect(outcome.isTestUser).toBe(beforeCancelling.isTestUser);
	});

	it('keeps a returned product that is still active', () => {
		const response: MembersDataApiResponse = {
			products: [beforeCancelling],
		};

		const outcome = cancellationOutcomeProduct(response, beforeCancelling);

		expect(outcome).toBe(beforeCancelling);
		expect(isCancelled(outcome.subscription)).toBe(false);
	});

	it('keeps a returned product that records cancelledAt', () => {
		const cancelled = {
			...beforeCancelling,
			subscription: {
				...beforeCancelling.subscription,
				cancelledAt: true,
			},
		};
		const response: MembersDataApiResponse = {
			products: [cancelled],
		};

		const outcome = cancellationOutcomeProduct(response, beforeCancelling);

		expect(outcome).toBe(cancelled);
		expect(isCancelled(outcome.subscription)).toBe(true);
	});
});
