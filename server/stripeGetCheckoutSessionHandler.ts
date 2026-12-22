import * as Sentry from '@sentry/node';
import type express from 'express';
import fetch from 'node-fetch';
import { STRIPE_PUBLIC_KEY_HEADER } from '../shared/stripeSetupIntent';
import { log, putMetric } from './log';
import { stripeSetupIntentConfigPromise } from './stripeSetupIntentConfig';

const CHECKOUT_SESSION_ID_PATTERN = /^cs_(?:test|live)_[A-Za-z0-9]+$/;
const STRIPE_API_HOST = 'api.stripe.com';
const STRIPE_CHECKOUT_SESSION_PATH_PREFIX = '/v1/checkout/sessions/';

interface StripeCheckoutSessionLookup {
	client_reference_id?: string | null;
	customer_email?: string | null;
	customer_details?: {
		email?: string | null;
	} | null;
	metadata?: {
		identityId?: string | null;
	} | null;
	setup_intent?:
		| string
		| {
				payment_method?:
					| string
					| {
							id?: string;
							type?: string;
							card?: {
								brand?: string;
								last4?: string;
							} | null;
					  }
					| null;
		  }
		| null;
}

const isWellFormedCheckoutSessionId = (checkoutSessionId: string): boolean =>
	CHECKOUT_SESSION_ID_PATTERN.test(checkoutSessionId);

const buildCheckoutSessionLookupURL = (
	checkoutSessionId: string,
): string | undefined => {
	const encodedCheckoutSessionId = encodeURIComponent(checkoutSessionId);
	const lookupURL = new URL(
		`https://${STRIPE_API_HOST}${STRIPE_CHECKOUT_SESSION_PATH_PREFIX}${encodedCheckoutSessionId}`,
	);

	if (
		lookupURL.protocol !== 'https:' ||
		lookupURL.hostname !== STRIPE_API_HOST ||
		lookupURL.pathname !==
			`${STRIPE_CHECKOUT_SESSION_PATH_PREFIX}${checkoutSessionId}`
	) {
		return undefined;
	}

	return `${lookupURL.origin}${lookupURL.pathname}?expand[]=setup_intent.payment_method`;
};

const sessionBelongsToSignedInUser = (
	checkoutSession: StripeCheckoutSessionLookup,
	identity: { userId?: string; email?: string },
): boolean => {
	if (!identity.userId) {
		return false;
	}

	const boundIdentityId =
		checkoutSession.metadata?.identityId ||
		checkoutSession.client_reference_id ||
		undefined;
	if (boundIdentityId) {
		return boundIdentityId === identity.userId;
	}

	const sessionEmail = (
		checkoutSession.customer_email ||
		checkoutSession.customer_details?.email ||
		''
	).toLowerCase();
	const identityEmail = (identity.email || '').toLowerCase();

	return Boolean(
		sessionEmail && identityEmail && sessionEmail === identityEmail,
	);
};

const toClientCheckoutSession = (
	checkoutSession: StripeCheckoutSessionLookup,
) => {
	const setupIntent = checkoutSession.setup_intent;
	const paymentMethod =
		setupIntent && typeof setupIntent !== 'string'
			? setupIntent.payment_method
			: undefined;
	const expandedPaymentMethod =
		paymentMethod && typeof paymentMethod !== 'string'
			? paymentMethod
			: undefined;

	return {
		setup_intent: {
			payment_method: expandedPaymentMethod
				? {
						id: expandedPaymentMethod.id,
						type: expandedPaymentMethod.type,
						card: expandedPaymentMethod.card
							? {
									brand: expandedPaymentMethod.card.brand,
									last4: expandedPaymentMethod.card.last4,
							  }
							: undefined,
				  }
				: undefined,
		},
	};
};

export const stripeGetCheckoutSessionHandler = async (
	request: express.Request,
	response: express.Response,
) => {
	// Read the 'id' path parameter
	const checkoutSessionId = request.params.id;
	if (!checkoutSessionId) {
		response.status(400).send('missing checkout session id');
		return;
	}
	if (!isWellFormedCheckoutSessionId(checkoutSessionId)) {
		response.status(400).send('invalid checkout session id');
		return;
	}

	const identity = response.locals.identity;
	if (!identity?.userId) {
		response.status(401).send();
		return;
	}

	const outgoingURL = buildCheckoutSessionLookupURL(checkoutSessionId);
	if (!outgoingURL) {
		response.status(400).send('invalid checkout session id');
		return;
	}

	try {
		// Get Stripe Secret Key
		const stripePublicToSecretKeyMapping =
			await stripeSetupIntentConfigPromise;
		if (!stripePublicToSecretKeyMapping) {
			throw new Error('missing Stripe SetupIntent config');
		}
		const stripePublicKey = request.header(STRIPE_PUBLIC_KEY_HEADER);
		if (!stripePublicKey) {
			response
				.status(400)
				.send(`missing header '${STRIPE_PUBLIC_KEY_HEADER}'`);
			return;
		}
		const stripeSecretKey = stripePublicToSecretKeyMapping[stripePublicKey];
		if (!stripeSecretKey) {
			throw new Error(
				`no secret key mapping for Stripe public key '${stripePublicKey}'`,
			);
		}
		const httpMethod = 'GET';

		// tslint:disable-next-line:no-object-mutation
		response.locals.loggingDetail = {
			loggingCode: 'STRIPE_CHECKOUT_SESSION',
			stripePublicKey, // this will indicate 'test mode' vs 'live'
			httpMethod,
			identityID: identity.userId,
			incomingURL: request.originalUrl,
			checkoutSessionId,
			outgoingURL,
		};

		const stripeResponse = await fetch(outgoingURL, {
			method: httpMethod,
			headers: {
				Authorization: `Bearer ${stripeSecretKey}`,
				'Content-Type': 'application/x-www-form-urlencoded',
			},
		});

		// tslint:disable-next-line:no-object-mutation
		response.locals.loggingDetail.status = stripeResponse.status;
		// tslint:disable-next-line:no-object-mutation
		response.locals.loggingDetail.isOK = stripeResponse.ok;

		if (!stripeResponse.ok) {
			throw new Error(
				`Failed to get CheckoutSession ${checkoutSessionId} : ${
					stripeResponse.status
				} ${
					stripeResponse.statusText
					// eslint-disable-next-line @typescript-eslint/no-base-to-string -- we believe this function will not evaluate to '[object Object'
				} : ${stripeResponse.text()}`,
			);
		}

		const checkoutSession =
			(await stripeResponse.json()) as StripeCheckoutSessionLookup;

		if (!sessionBelongsToSignedInUser(checkoutSession, identity)) {
			log.warning('fetching', response.locals.loggingDetail);
			putMetric(response.locals.loggingDetail);
			response.status(404).send();
			return;
		}

		const suitableLog = response.locals.loggingDetail.isOK
			? log.info
			: log.warning;
		suitableLog('fetching', response.locals.loggingDetail);
		putMetric(response.locals.loggingDetail);
		response.json(toClientCheckoutSession(checkoutSession));
	} catch (error) {
		handleTerminalError(response)(error as Error);
	}
};

const handleTerminalError = (response: express.Response) => (error: Error) => {
	Sentry.captureException(error);
	log.error('Failed to create CheckoutSession', {
		...response.locals.loggingDetail,
		exception: error || 'undefined',
	});
	putMetric(response.locals.loggingDetail);
	response.status(500).send();
};
