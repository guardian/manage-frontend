import { toMembersDataApiResponse } from '../../../../client/fixtures/mdapiResponse';
import { ProductBuilder } from '../../../../client/fixtures/productBuilder/productBuilder';
import { digitalPackPaidByDirectDebit } from '../../../../client/fixtures/productBuilder/testProducts';
import type { DiscountPreviewResponse } from '../../../../client/utilities/discountPreview';
import { signInAndAcceptCookies } from '../../../lib/signInAndAcceptCookies';

const monthlyDigitalPlus = () =>
	new ProductBuilder(digitalPackPaidByDirectDebit())
		.withBillingPeriod('month')
		.getProductDetailObject();

const yearlyDigitalPlus = () => digitalPackPaidByDirectDebit();

const cancelledDigitalPlus = () =>
	new ProductBuilder(digitalPackPaidByDirectDebit())
		.withBillingPeriod('month')
		.cancel()
		.getProductDetailObject();

const monthlyOffer: DiscountPreviewResponse = {
	discountedPrice: 9,
	discountPercentage: 25,
	upToPeriods: 3,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2026-12-01',
	nextNonDiscountedPaymentDate: '2027-03-01',
	nonDiscountedPayments: [{ date: '2027-03-01', amount: 12 }],
};

const yearlyOffer: DiscountPreviewResponse = {
	discountedPrice: 111.75,
	discountPercentage: 25,
	upToPeriods: 12,
	upToPeriodsType: 'month',
	firstDiscountedPaymentDate: '2026-12-01',
	nextNonDiscountedPaymentDate: '2027-12-01',
	nonDiscountedPayments: [{ date: '2027-12-01', amount: 149 }],
};

describe('Cancel Digital Plus self-serve', () => {
	const startCancellation = () => {
		cy.visit('/?withFeature=selfServeCancellation');

		cy.wait('@mma');
		cy.wait('@cancelled');
		cy.wait('@mobile_subscriptions');
		cy.wait('@single_contributions');

		cy.findByText('Manage subscription').click();
		cy.findByText('Cancel subscription').click();
		cy.wait('@preview_cancellation');
		cy.findByRole('radio', {
			name: 'I am unhappy with Guardian journalism',
		}).click();
		cy.findByRole('button', { name: 'Continue to cancel' }).click();
		cy.wait('@get_case');
	};

	const stubProduct = (product: ReturnType<typeof monthlyDigitalPlus>) => {
		cy.intercept('GET', '/api/me/mma?productType=Digipack', {
			statusCode: 200,
			body: toMembersDataApiResponse(product),
		});

		cy.intercept('GET', '/api/me/mma', {
			statusCode: 200,
			body: toMembersDataApiResponse(product),
		}).as('mma');

		cy.intercept('GET', '/api/me/mma/**', {
			statusCode: 200,
			body: toMembersDataApiResponse(product),
		}).as('new_product_detail');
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

		cy.intercept('GET', '/mpapi/user/mobile-subscriptions', {
			statusCode: 200,
			body: { subscriptions: [] },
		}).as('mobile_subscriptions');

		cy.intercept('GET', '/api/me/one-off-contributions', {
			statusCode: 200,
			body: [],
		}).as('single_contributions');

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
		}).as('cancel_digital_plus');

		cy.intercept('POST', 'api/cancel/**', {
			statusCode: 200,
		}).as('cancel_digital_plus_legacy');

		cy.intercept('POST', 'api/discounts/apply-discount', {
			statusCode: 200,
		}).as('apply_discount');

		stubProduct(monthlyDigitalPlus());
		cy.intercept('POST', 'api/discounts/preview-discount', {
			statusCode: 200,
			body: monthlyOffer,
		}).as('preview_discount');
	});

	it('shows the monthly offer and continues to cancel', () => {
		cy.intercept('GET', '/api/me/mma/**', {
			statusCode: 200,
			body: toMembersDataApiResponse(cancelledDigitalPlus()),
		}).as('get_cancelled_product');

		startCancellation();
		cy.wait('@preview_discount');

		cy.findByRole('heading', {
			name: "This doesn't have to be goodbye",
		}).should('exist');
		cy.findByRole('heading', { name: '25% off for 3 months' }).should(
			'exist',
		);
		cy.findByText(
			'Pay £9/month for the next 3 months, then £12/month',
		).should('exist');
		cy.findByRole('button', { name: 'Continue to cancel' }).click();

		cy.findByText('Your subscription will end immediately.').should(
			'exist',
		);
		cy.findByRole('button', { name: 'Confirm cancellation' }).click();

		cy.wait('@cancel_digital_plus')
			.its('request.body')
			.should('deep.equal', { reason: 'mma_editorial' });
		cy.wait('@create_case_in_salesforce');
		cy.wait('@get_cancelled_product');

		cy.findByText(
			'Your subscription to Digital plus has been cancelled.',
		).should('exist');
		cy.get('@get_cancellation_date.all').should('have.length', 0);
		cy.get('@apply_discount.all').should('have.length', 0);
		cy.get('@cancel_digital_plus_legacy.all').should('have.length', 0);
	});

	it('shows the yearly offer and claims it', () => {
		stubProduct(yearlyDigitalPlus());
		cy.intercept('POST', 'api/discounts/preview-discount', {
			statusCode: 200,
			body: yearlyOffer,
		}).as('preview_discount');

		startCancellation();
		cy.wait('@preview_discount');

		cy.findByRole('heading', { name: '25% off for 12 months' }).should(
			'exist',
		);
		cy.findByText(
			'Pay £111.75 for the next 12 months, then £149/year',
		).should('exist');
		cy.findByRole('button', { name: 'Claim your offer' }).click();
		cy.get('@apply_discount.all').should('have.length', 0);

		cy.findByRole('heading', { name: 'Your offer' }).should('exist');
		cy.findByText('For your Digital plus subscription').should('exist');
		cy.findByRole('button', { name: 'Confirm your offer' }).click();

		cy.wait('@apply_discount');
		cy.wait('@create_case_in_salesforce');
		cy.findByRole('heading', {
			name: 'Thank you for choosing to stay with us',
		}).should('exist');
		cy.findByText('25% discount for 12 months').should('exist');
		cy.findByText(
			'You will pay £111.75 for the next 12 months, then £149 per year',
		).should('exist');
		cy.findByText('What happens next?').should('not.exist');
		cy.get('@cancel_digital_plus.all').should('have.length', 0);
		cy.get('@cancel_digital_plus_legacy.all').should('have.length', 0);
	});

	it('uses the soft confirm copy when the preview schedules the cancellation', () => {
		cy.intercept('POST', '/api/subscriptions/*/preview-cancellation', {
			statusCode: 200,
			body: { type: 'scheduled', accessEndDate: '2026-06-01' },
		}).as('preview_cancellation');

		startCancellation();
		cy.wait('@preview_discount');

		cy.findByRole('button', { name: 'Continue to cancel' }).click();

		cy.findByText('Your subscription will end on 1 June 2026.').should(
			'exist',
		);
		cy.get('@get_cancellation_date.all').should('have.length', 0);
		cy.get('@cancel_digital_plus_legacy.all').should('have.length', 0);
	});
});
