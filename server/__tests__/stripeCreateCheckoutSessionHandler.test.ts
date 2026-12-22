/**
 * @jest-environment node
 */

import type { Request, Response } from 'express';
import fetch from 'node-fetch';
import { STRIPE_PUBLIC_KEY_HEADER } from '@/shared/stripeSetupIntent';
import { stripeCreateCheckoutSessionHandler } from '../stripeCreateCheckoutSessionHandler';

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

type MockResponse = Response & {
	status: jest.Mock;
	send: jest.Mock;
	json: jest.Mock;
};

const createResponse = (): MockResponse => {
	const response = {
		locals: {
			identity: {
				userId: 'user-123',
				email: 'owner@example.com',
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

describe('stripeCreateCheckoutSessionHandler', () => {
	beforeEach(() => {
		mockedFetch.mockReset();
		mockedFetch.mockResolvedValue({
			ok: true,
			status: 200,
			statusText: 'OK',
			json: async () => ({
				id: 'cs_test_a1B2c3D4e5F6g7H8',
				url: 'https://checkout.stripe.com/c/pay/cs_test_a1B2c3D4e5F6g7H8',
				customer_email: 'owner@example.com',
			}),
			text: async () => '',
		});
	});

	test('stamps the signed-in identity and subscription onto the Checkout Session', async () => {
		const request = {
			body: Buffer.from(
				JSON.stringify({
					paymentMethodType: 'card',
					productTypeUrlPart: 'digital',
					subscriptionId: 'SUB123',
				}),
			),
			header: (name: string) =>
				name === STRIPE_PUBLIC_KEY_HEADER
					? 'pk_test_public'
					: undefined,
			originalUrl: '/api/payment/checkout-session',
		} as unknown as Request;
		const response = createResponse();

		await stripeCreateCheckoutSessionHandler(request, response);
		await waitForHandler(response);

		expect(mockedFetch).toHaveBeenCalledTimes(1);
		const requestBody = mockedFetch.mock.calls[0][1].body as string;
		const params = new URLSearchParams(requestBody);
		expect(params.get('client_reference_id')).toBe('user-123');
		expect(params.get('metadata[identityId]')).toBe('user-123');
		expect(params.get('metadata[subscriptionId]')).toBe('SUB123');
		expect(params.get('customer_email')).toBe('owner@example.com');
	});

	test('returns only the checkout session id and url', async () => {
		const request = {
			body: Buffer.from(
				JSON.stringify({
					paymentMethodType: 'card',
					productTypeUrlPart: 'digital',
					subscriptionId: 'SUB123',
				}),
			),
			header: (name: string) =>
				name === STRIPE_PUBLIC_KEY_HEADER
					? 'pk_test_public'
					: undefined,
			originalUrl: '/api/payment/checkout-session',
		} as unknown as Request;
		const response = createResponse();

		await stripeCreateCheckoutSessionHandler(request, response);
		await waitForHandler(response);

		expect(response.json).toHaveBeenCalledWith({
			id: 'cs_test_a1B2c3D4e5F6g7H8',
			url: 'https://checkout.stripe.com/c/pay/cs_test_a1B2c3D4e5F6g7H8',
		});
	});
});
