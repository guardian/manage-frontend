import { toMembersDataApiResponse } from '../../../../client/fixtures/mdapiResponse';
import {
	contributionCancelled,
	monthlyContributionPaidByCard,
} from '../../../../client/fixtures/productBuilder/testProducts';
import type { DiscountPreviewResponse } from '../../../../client/utilities/discountPreview';
import { signInAndAcceptCookies } from '../../../lib/signInAndAcceptCookies';

describe('Cancel recurring contribution self-serve', () => {
	const discountPreview: DiscountPreviewResponse = {
		discountedPrice: 0,
		discountPercentage: 100,
		upToPeriods: 2,
		upToPeriodsType: 'month',
		firstDiscountedPaymentDate: '2024-05-30',
		nextNonDiscountedPaymentDate: '2024-07-30',
		nonDiscountedPayments: [{ date: '2024-07-30', amount: 7 }],
	};

	const startCancellation = () => {
		cy.visit('/?withFeature=selfServeCancellation');

		cy.wait('@mma');
		cy.wait('@cancelled');
		cy.wait('@mobile_subscriptions');
		cy.wait('@single_contributions');

		cy.findByText('Manage support').click();
		cy.findByRole('link', { name: 'Cancel support' }).click();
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

		cy.intercept('GET', '/api/me/mma?productType=Contribution', {
			statusCode: 200,
			body: toMembersDataApiResponse(monthlyContributionPaidByCard()),
		});

		cy.intercept('GET', '/api/me/mma', {
			statusCode: 200,
			body: toMembersDataApiResponse(monthlyContributionPaidByCard()),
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
			body: toMembersDataApiResponse(monthlyContributionPaidByCard()),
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
			body: { type: 'immediate', willRefund: false },
		}).as('preview_cancellation');

		cy.intercept('POST', '/api/subscriptions/*/cancel', {
			statusCode: 200,
			body: { type: 'immediate', willRefund: false },
		}).as('cancel_contribution');
	});

	it('skips the pause when the preview says the contribution is not eligible', () => {
		cy.intercept('GET', '/api/me/mma/**', {
			statusCode: 200,
			body: toMembersDataApiResponse(contributionCancelled()),
		}).as('get_cancelled_product');

		cy.intercept('POST', 'api/discounts/preview-discount', {
			statusCode: 400,
			body: { message: 'not eligible' },
		}).as('preview_discount');

		startCancellation();
		cy.wait('@preview_discount');

		cy.findByText(
			'This is immediate and you will not be charged again.',
		).should('exist');
		cy.findByRole('button', { name: 'Confirm cancellation' }).click();

		cy.wait('@cancel_contribution')
			.its('request.body')
			.should('deep.equal', { reason: 'mma_editorial' });
		cy.wait('@create_case_in_salesforce');
		cy.wait('@get_cancelled_product');

		cy.findByText('Your monthly support has been cancelled.').should(
			'exist',
		);
		cy.get('@get_cancellation_date.all').should('have.length', 0);
	});

	it('offers the existing pause and still allows the reader to continue', () => {
		cy.intercept('POST', 'api/discounts/preview-discount', {
			statusCode: 200,
			body: discountPreview,
		}).as('preview_discount');

		startCancellation();
		cy.wait('@preview_discount');

		cy.findByRole('button', { name: 'Yes, pause my support' }).should(
			'exist',
		);
		cy.findByRole('button', {
			name: 'No thanks, continue to cancel',
		}).click();

		cy.findByText(
			'This is immediate and you will not be charged again.',
		).should('exist');
		cy.get('@cancel_contribution.all').should('have.length', 0);
		cy.get('@get_cancellation_date.all').should('have.length', 0);
	});

	it('uses the soft confirm copy when the preview schedules the cancellation', () => {
		cy.intercept('GET', '/api/me/mma/**', {
			statusCode: 200,
			body: toMembersDataApiResponse(contributionCancelled()),
		}).as('get_cancelled_product');

		cy.intercept('POST', '/api/subscriptions/*/preview-cancellation', {
			statusCode: 200,
			body: { type: 'scheduled', accessEndDate: '2026-06-01' },
		}).as('preview_cancellation');

		cy.intercept('POST', 'api/discounts/preview-discount', {
			statusCode: 400,
			body: { message: 'not eligible' },
		}).as('preview_discount');

		startCancellation();
		cy.wait('@preview_discount');

		cy.findByText('Your support will end on 1 June 2026.').should('exist');
		cy.get('@get_cancellation_date.all').should('have.length', 0);
	});
});
