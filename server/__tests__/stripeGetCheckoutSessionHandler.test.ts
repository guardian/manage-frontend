/**
 * @jest-environment node
 */

import type { Request, Response } from 'express';
import fetch from 'node-fetch';
import { STRIPE_PUBLIC_KEY_HEADER } from '@/shared/stripeSetupIntent';
import { stripeGetCheckoutSessionHandler } from '../stripeGetCheckoutSessionHandler';

jest.mock('node-fetch', () => jest.fn());
jest.mock('@sentry/node', () => ({
	captureException: jest.fn(),
}));
jest.mock('../log', () => ({
	log: {
		info: jest.fn(),
		warning: jest.fn(),
		error: jest.fn(),
	},
	putMetric: jest.fn(),
}));
jest.mock('../stripeSetupIntentConfig', () => ({
	stripeSetupIntentConfigPromise: Promise.resolve({
		pk_test_public: 'sk_test_secret',
	}),
}));

const mockedFetch = fetch as unknown as jest.Mock;

const VALID_SESSION_ID = 'cs_test_a1B2c3D4e5F6g7H8';
const SIGNED_IN_USER_ID = 'user-123';
const SIGNED_IN_EMAIL = 'owner@example.com';

const ownCheckoutSession = {
	id: VALID_SESSION_ID,
	object: 'checkout.session',
	customer_email: SIGNED_IN_EMAIL,
	customer_details: {
		email: SIGNED_IN_EMAIL,
		name: 'Owner',
	},
	client_reference_id: SIGNED_IN_USER_ID,
	metadata: {
		identityId: SIGNED_IN_USER_ID,
		subscriptionId: 'SUB123',
	},
	setup_intent: {
		id: 'seti_123',
		client_secret: 'seti_123_secret_should_not_leak',
		payment_method: {
			id: 'pm_123',
			object: 'payment_method',
			type: 'card',
			billing_details: {
				email: SIGNED_IN_EMAIL,
				name: 'Owner',
			},
			card: {
				brand: 'visa',
				last4: '4242',
				fingerprint: 'should-not-leak',
				exp_month: 12,
				exp_year: 2030,
			},
		},
	},
};

const foreignCheckoutSession = {
	...ownCheckoutSession,
	customer_email: 'other@example.com',
	customer_details: {
		email: 'other@example.com',
		name: 'Other',
	},
	client_reference_id: 'user-999',
	metadata: {
		identityId: 'user-999',
		subscriptionId: 'SUB999',
	},
};

type MockResponse = Response & {
	status: jest.Mock;
	send: jest.Mock;
	json: jest.Mock;
};

const createRequest = (id: string): Request =>
	({
		params: { id },
		header: (name: string) =>
			name === STRIPE_PUBLIC_KEY_HEADER ? 'pk_test_public' : undefined,
		originalUrl: `/api/payment/checkout-session/${id}`,
	} as unknown as Request);

const createResponse = (): MockResponse => {
	const response = {
		locals: {
			identity: {
				userId: SIGNED_IN_USER_ID,
				email: SIGNED_IN_EMAIL,
			},
		},
		status: jest.fn(),
		send: jest.fn(),
		json: jest.fn(),
	} as unknown as MockResponse;

	response.status.mockReturnValue(response);
	response.send.mockReturnValue(response);
	response.json.mockReturnValue(response);

	return response;
};

const waitForHandler = async (response: MockResponse) => {
	for (let attempt = 0; attempt < 30; attempt += 1) {
		if (
			response.json.mock.calls.length > 0 ||
			response.send.mock.calls.length > 0
		) {
			return;
		}
		await new Promise((resolve) => setImmediate(resolve));
	}
	throw new Error('handler did not send a response');
};

const mockStripeSuccess = (session: unknown) => {
	mockedFetch.mockResolvedValue({
		ok: true,
		status: 200,
		statusText: 'OK',
		json: async () => session,
		text: async () => JSON.stringify(session),
	});
};

describe('stripeGetCheckoutSessionHandler', () => {
	beforeEach(() => {
		mockedFetch.mockReset();
	});

	test.each([
		[
			'encoded slash after decode',
			'cs_test_abc/../../v1/customers/cus_123',
		],
		['encoded slash still encoded', 'cs_test_abc%2F..%2Fcustomers'],
		['dot segment', 'cs_test_abc/../sessions'],
		['fragment marker', 'cs_test_abc#fragment'],
		['encoded fragment marker', 'cs_test_abc%23fragment'],
		['query delimiter', 'cs_test_abc?expand=customer'],
		['encoded query delimiter', 'cs_test_abc%3Fexpand=customer'],
		['missing cs_ grammar', 'not-a-checkout-session'],
		['setup intent id', 'seti_123'],
		['bare prefix', 'cs_test_'],
	])('rejects %s in :id and does not call Stripe', async (_label, id) => {
		const request = createRequest(id);
		const response = createResponse();

		await stripeGetCheckoutSessionHandler(request, response);
		await waitForHandler(response);

		expect(response.status).toHaveBeenCalledWith(400);
		expect(mockedFetch).not.toHaveBeenCalled();
	});

	test('requests only the encoded checkout session path for a valid id', async () => {
		mockStripeSuccess(ownCheckoutSession);
		const request = createRequest(VALID_SESSION_ID);
		const response = createResponse();

		await stripeGetCheckoutSessionHandler(request, response);
		await waitForHandler(response);

		expect(mockedFetch).toHaveBeenCalledTimes(1);
		const outgoingURL = new URL(mockedFetch.mock.calls[0][0] as string);
		expect(outgoingURL.hostname).toBe('api.stripe.com');
		expect(outgoingURL.pathname).toBe(
			`/v1/checkout/sessions/${VALID_SESSION_ID}`,
		);
		expect(outgoingURL.hash).toBe('');
	});

	test('does not return a checkout session that belongs to another user', async () => {
		mockStripeSuccess(foreignCheckoutSession);
		const request = createRequest(VALID_SESSION_ID);
		const response = createResponse();

		await stripeGetCheckoutSessionHandler(request, response);
		await waitForHandler(response);

		expect(response.status).toHaveBeenCalledWith(404);
		expect(response.json).not.toHaveBeenCalled();
		expect(JSON.stringify(response.send.mock.calls)).not.toContain(
			'seti_123_secret_should_not_leak',
		);
	});

	test('returns only the fields the client needs for the signed-in user session', async () => {
		mockStripeSuccess(ownCheckoutSession);
		const request = createRequest(VALID_SESSION_ID);
		const response = createResponse();

		await stripeGetCheckoutSessionHandler(request, response);
		await waitForHandler(response);

		expect(response.json).toHaveBeenCalledWith({
			setup_intent: {
				payment_method: {
					id: 'pm_123',
					type: 'card',
					card: {
						brand: 'visa',
						last4: '4242',
					},
				},
			},
		});
		const payload = JSON.stringify(response.json.mock.calls[0][0]);
		expect(payload).not.toContain('seti_123_secret_should_not_leak');
		expect(payload).not.toContain('should-not-leak');
		expect(payload).not.toContain(SIGNED_IN_EMAIL);
	});

	test('allows a legacy session with no identity metadata when the email matches', async () => {
		mockStripeSuccess({
			...ownCheckoutSession,
			client_reference_id: null,
			metadata: {},
		});
		const request = createRequest(VALID_SESSION_ID);
		const response = createResponse();

		await stripeGetCheckoutSessionHandler(request, response);
		await waitForHandler(response);

		expect(response.json).toHaveBeenCalledWith(
			expect.objectContaining({
				setup_intent: expect.objectContaining({
					payment_method: expect.objectContaining({
						id: 'pm_123',
					}),
				}),
			}),
		);
	});
});
