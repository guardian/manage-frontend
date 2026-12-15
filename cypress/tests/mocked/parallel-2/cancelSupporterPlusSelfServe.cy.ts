import { toMembersDataApiResponse } from '../../../../client/fixtures/mdapiResponse';
import {
	supporterPlus,
	supporterPlusCancelled,
} from '../../../../client/fixtures/productBuilder/testProducts';
import type { DiscountPreviewResponse } from '../../../../client/utilities/discountPreview';
import { signInAndAcceptCookies } from '../../../lib/signInAndAcceptCookies';

describe('Cancel all-access digital self-serve', () => {
	const discountPreview: DiscountPreviewResponse = {
		discountedPrice: 0,
		discountPercentage: 100,
		upToPeriods: 2,
		upToPeriodsType: 'month',
		firstDiscountedPaymentDate: '2027-02-10',
		nextNonDiscountedPaymentDate: '2027-02-10',
		nonDiscountedPayments: [{ date: '2027-02-10', amount: 10 }],
	};

	const startCancellation = () => {
		cy.visit('/?withFeature=selfServeCancellation');

		cy.wait('@mma');
		cy.wait('@cancelled');
		cy.wait('@mobile_subscriptions');
		cy.wait('@single_contributions');

		cy.findByText('Manage subscription').click();
		cy.findByRole('link', { name: 'Cancel subscription' }).click();
		cy.wait('@preview_cancellation');
		cy.findByRole('radio', {
			name: 'I am unhappy with some editorial decisions',
		}).click();
		cy.findByRole('button', { name: 'Continue to cancel' }).click();
		cy.wait('@get_case');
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

		cy.intercept('GET', '/api/me/mma?productType=SupporterPlus', {
			statusCode: 200,
			body: toMembersDataApiResponse(supporterPlus()),
		});

		cy.intercept('GET', '/api/me/mma', {
			statusCode: 200,
			body: toMembersDataApiResponse(supporterPlus()),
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
			body: toMembersDataApiResponse(supporterPlus()),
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
		}).as('cancel_supporter_plus');

		cy.intercept('POST', '/api/supporter-plus-cancel/**', {
			statusCode: 200,
		}).as('cancel_supporter_plus_legacy');

		cy.intercept('POST', 'api/discounts/preview-discount', {
			statusCode: 200,
			body: discountPreview,
		}).as('preview_discount');

		cy.intercept('POST', 'api/discounts/apply-discount', {
			statusCode: 200,
		}).as('apply_discount');
	});

	it('shows the discount offer and continues to cancel', () => {
		cy.intercept('GET', '/api/me/mma/**', {
			statusCode: 200,
			body: toMembersDataApiResponse(supporterPlusCancelled()),
		}).as('get_cancelled_product');

		startCancellation();
		cy.wait('@preview_discount');

		cy.findByRole('heading', {
			name: "This doesn't have to be goodbye",
		}).should('exist');
		cy.findByRole('heading', { name: 'Two months free' }).should('exist');
		cy.findByRole('button', {
			name: 'No thanks, continue to cancel',
		}).click();

		cy.findByText('Your subscription will end immediately.').should(
			'exist',
		);
		cy.findByRole('button', { name: 'Confirm cancellation' }).click();

		cy.wait('@cancel_supporter_plus')
			.its('request.body')
			.should('deep.equal', { reason: 'mma_editorial' });
		cy.wait('@create_case_in_salesforce');
		cy.wait('@get_cancelled_product');

		cy.findByText(
			'Your subscription to all-access digital has been cancelled.',
		).should('exist');
		cy.get('@get_cancellation_date.all').should('have.length', 0);
		cy.get('@cancel_supporter_plus_legacy.all').should('have.length', 0);
	});

	it('redeems the discount instead of cancelling', () => {
		startCancellation();
		cy.wait('@preview_discount');

		cy.findByRole('button', { name: 'Redeem your offer' }).click();
		cy.get('@apply_discount.all').should('have.length', 0);

		cy.findByRole('heading', { name: 'Your offer' }).should('exist');
		cy.findByText('Two months of All-access digital for free').should(
			'exist',
		);
		cy.findByRole('button', { name: 'Confirm your offer' }).click();

		cy.wait('@apply_discount');
		cy.wait('@create_case_in_salesforce');
		cy.findByRole('heading', {
			name: 'Thank you for choosing to stay with us',
		}).should('exist');
		cy.get('@cancel_supporter_plus.all').should('have.length', 0);
		cy.get('@cancel_supporter_plus_legacy.all').should('have.length', 0);
	});

	it('uses the soft confirm copy when the preview schedules the cancellation', () => {
		cy.intercept('POST', '/api/subscriptions/*/preview-cancellation', {
			statusCode: 200,
			body: { type: 'scheduled', accessEndDate: '2026-06-01' },
		}).as('preview_cancellation');

		startCancellation();
		cy.wait('@preview_discount');

		cy.findByRole('button', {
			name: 'No thanks, continue to cancel',
		}).click();

		cy.findByText('Your subscription will end on 1 June 2026.').should(
			'exist',
		);
		cy.get('@get_cancellation_date.all').should('have.length', 0);
		cy.get('@cancel_supporter_plus_legacy.all').should('have.length', 0);
	});
});
