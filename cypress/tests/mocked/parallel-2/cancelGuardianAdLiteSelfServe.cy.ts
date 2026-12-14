import { toMembersDataApiResponse } from '../../../../client/fixtures/mdapiResponse';
import {
	guardianAdLite,
	guardianAdLiteCancelled,
} from '../../../../client/fixtures/productBuilder/testProducts';
import { signInAndAcceptCookies } from '../../../lib/signInAndAcceptCookies';

describe('Cancel Guardian Ad-Lite self-serve', () => {
	const startCancellation = () => {
		cy.visit('/?withFeature=selfServeCancellation');

		cy.wait('@mma');
		cy.wait('@cancelled');
		cy.wait('@mobile_subscriptions');
		cy.wait('@single_contributions');

		cy.findByText('Manage subscription').click();
		cy.findByRole('link', { name: 'Cancel subscription' }).click();
		cy.wait('@preview_cancellation');
	};

	beforeEach(() => {
		cy.setCookie('GU_mvt_id', '0');
		signInAndAcceptCookies();

		cy.intercept('POST', '/api/case', {
			statusCode: 200,
			body: { id: 'caseId' },
		}).as('get_case');

		cy.intercept('PATCH', '/api/case/**', {
			statusCode: 200,
			body: { message: 'success' },
		}).as('create_case_in_salesforce');

		cy.intercept('GET', '/api/me/mma?productType=GuardianAdLite', {
			statusCode: 200,
			body: toMembersDataApiResponse(guardianAdLite()),
		});

		cy.intercept('GET', '/api/me/mma', {
			statusCode: 200,
			body: toMembersDataApiResponse(guardianAdLite()),
		}).as('mma');

		cy.intercept('GET', '/mpapi/user/mobile-subscriptions', {
			statusCode: 200,
			body: { subscriptions: [] },
		}).as('mobile_subscriptions');

		cy.intercept('GET', '/api/me/one-off-contributions', {
			statusCode: 200,
			body: [],
		}).as('single_contributions');

		cy.intercept('GET', '/api/me/mma/**', {
			statusCode: 200,
			body: toMembersDataApiResponse(guardianAdLiteCancelled()),
		}).as('new_product_detail');

		cy.intercept('GET', '/api/cancelled/', {
			statusCode: 200,
			body: [],
		}).as('cancelled');

		cy.intercept('GET', 'api/cancellation-date/**', {
			statusCode: 200,
			body: { cancellationEffectiveDate: '2022-02-05' },
		}).as('get_cancellation_date');

		cy.intercept('POST', '/api/subscriptions/*/preview-cancellation', {
			statusCode: 200,
			body: { type: 'immediate', willRefund: true },
		}).as('preview_cancellation');

		cy.intercept('POST', '/api/subscriptions/*/cancel', {
			statusCode: 200,
			body: { type: 'immediate', willRefund: true },
		}).as('cancel_guardian_ad_lite');

		cy.intercept('POST', '/api/cancel/**', {
			statusCode: 200,
		}).as('cancel_guardian_ad_lite_legacy');
	});

	const confirmCancellation = () => {
		cy.findByRole('heading', {
			name: 'Cancel your Guardian Ad-Lite subscription',
		}).should('exist');
		cy.findByText(
			'If you confirm your cancellation, you will start to see personalised advertising on the Guardian from now on.',
		).should('exist');
		cy.findByRole('button', { name: 'Confirm cancellation' }).click();
		cy.wait('@cancel_guardian_ad_lite')
			.its('request.body')
			.should('deep.equal', {});
		cy.wait('@new_product_detail');
		cy.get('@cancel_guardian_ad_lite_legacy.all').should('have.length', 0);
		cy.get('@get_cancellation_date.all').should('have.length', 0);
		cy.get('@get_case.all').should('have.length', 0);
	};

	it('shows the soft confirmation when the preview schedules the cancellation', () => {
		cy.intercept('POST', '/api/subscriptions/*/preview-cancellation', {
			statusCode: 200,
			body: { type: 'scheduled', accessEndDate: '2026-06-01' },
		}).as('preview_cancellation');

		startCancellation();
		confirmCancellation();

		cy.findByRole('heading', {
			name: 'Your subscription has been cancelled',
		}).should('exist');
		cy.findByText(
			'This cancellation will take effect at the end of your current billing period, on 1 June 2026. Until then, you will retain your current subscription benefits.',
		).should('exist');
		cy.findByText(
			'You will receive a confirmation email to test@test.com in the next 24 hours.',
		).should('exist');
		cy.findByRole('button', { name: 'Return to your account' }).should(
			'exist',
		);
	});

	it('shows the hard confirmation with a refund', () => {
		startCancellation();
		confirmCancellation();

		cy.findByText(
			'This cancellation will take effect immediately. Your last payment will be fully refunded. Please allow up to five working days for it to reach you.',
		).should('exist');
		cy.findByText(
			'You will receive a confirmation email to test@test.com in the next 24 hours.',
		).should('exist');
	});

	it('shows the hard confirmation without a refund', () => {
		cy.intercept('POST', '/api/subscriptions/*/preview-cancellation', {
			statusCode: 200,
			body: { type: 'immediate', willRefund: false },
		}).as('preview_cancellation');

		startCancellation();
		confirmCancellation();

		cy.findByText('This cancellation will take effect immediately.').should(
			'exist',
		);
		cy.findByText(/fully refunded/).should('not.exist');
	});
});
