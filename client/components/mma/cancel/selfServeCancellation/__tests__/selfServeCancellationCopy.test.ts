import type { ProductDetail, ProductTier } from '@/shared/productResponse';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import {
	getAdLiteCancellationCopy,
	getAlternativesCopy,
	getConfirmCopy,
	getProgressCopy,
	getReasonPickerCopy,
	getSelfServeCancellationCopyFamily,
	getSuccessCopy,
	pauseLinksToHolidayStop,
	reviewVariantFor,
} from '../selfServeCancellationCopy';
import {
	cancellationModeFromEffectiveDate,
	timingFromCancellationPreview,
} from '../selfServeCancellationTiming';

const product = (mmaProductKey: ProductTier, country?: string) =>
	({
		mmaProductKey,
		billingCountry: country,
		subscription: {
			deliveryAddress: country ? { country } : undefined,
		},
	} as ProductDetail);

const guardianWeekly = product('Guardian Weekly - Domestic');

describe('cancellationModeFromEffectiveDate', () => {
	it.each([undefined, null, '', '   ', 'now'])(
		'treats %p as a hard cancellation',
		(value) => {
			expect(cancellationModeFromEffectiveDate(value)).toBe('hard');
		},
	);

	it('treats a future date as a soft cancellation', () => {
		expect(cancellationModeFromEffectiveDate('2026-06-01')).toBe('soft');
	});
});

describe('timingFromCancellationPreview', () => {
	it('maps an immediate preview to a hard cancellation and keeps the refund flag', () => {
		expect(
			timingFromCancellationPreview({
				type: 'immediate',
				willRefund: true,
			}),
		).toEqual({
			cancellationMode: 'hard',
			cancellationEffectiveDate: 'now',
			willRefund: true,
		});
	});

	it('maps a scheduled preview to a soft cancellation on the access end date', () => {
		expect(
			timingFromCancellationPreview({
				type: 'scheduled',
				accessEndDate: '2026-06-01',
			}),
		).toEqual({
			cancellationMode: 'soft',
			cancellationEffectiveDate: '2026-06-01',
			willRefund: false,
		});
	});
});

describe('getSelfServeCancellationCopyFamily', () => {
	it.each<ProductTier>([
		'Newspaper Delivery',
		'Newspaper Delivery + Digital',
		'Newspaper - National Delivery',
		'Newspaper - National Delivery + Digital',
	])('maps %s to home delivery copy', (mmaProductKey) => {
		expect(getSelfServeCancellationCopyFamily(product(mmaProductKey))).toBe(
			'homeDelivery',
		);
	});

	it.each<ProductTier>(['Newspaper Voucher', 'Newspaper Voucher + Digital'])(
		'maps %s to voucher copy',
		(mmaProductKey) => {
			expect(
				getSelfServeCancellationCopyFamily(product(mmaProductKey)),
			).toBe('voucher');
		},
	);

	it.each<ProductTier>([
		'Newspaper Digital Voucher',
		'Newspaper Digital Voucher + Digital',
	])('maps %s to subscription card copy', (mmaProductKey) => {
		expect(getSelfServeCancellationCopyFamily(product(mmaProductKey))).toBe(
			'subscriptionCard',
		);
	});

	it.each<ProductTier>([
		'Guardian Weekly - Domestic',
		'Guardian Weekly - ROW',
		'Guardian Weekly Zone A',
		'Guardian Weekly Zone B',
		'Guardian Weekly Zone C',
	])('maps %s to Guardian Weekly copy', (mmaProductKey) => {
		expect(getSelfServeCancellationCopyFamily(product(mmaProductKey))).toBe(
			'guardianWeekly',
		);
	});

	it('maps Observer home delivery and newspaper voucher onto the same copy', () => {
		expect(
			getSelfServeCancellationCopyFamily(
				product('Newspaper Delivery - Observer'),
			),
		).toBe('observerDelivery');
		expect(
			getSelfServeCancellationCopyFamily(
				product('Newspaper Voucher - Observer'),
			),
		).toBe('observerDelivery');
	});

	it('maps the Observer subscription card onto its own copy', () => {
		expect(
			getSelfServeCancellationCopyFamily(
				product('Newspaper Digital Voucher - Observer'),
			),
		).toBe('observerSubscriptionCard');
	});

	it('uses Guardian Weekly copy when the product key is unknown', () => {
		expect(
			getSelfServeCancellationCopyFamily(
				product('Supporter Plus' as ProductTier),
			),
		).toBe('guardianWeekly');
	});
});

describe('self-serve cancellation copy', () => {
	const homeDelivery = product('Newspaper Delivery');
	const voucher = product('Newspaper Voucher');
	const subscriptionCard = product('Newspaper Digital Voucher');

	it('uses one reason step for every family', () => {
		const copy = getReasonPickerCopy(guardianWeekly);
		expect(getReasonPickerCopy(homeDelivery)).toEqual(copy);
		expect(copy.pageTitle).toBe('Manage subscription');
		expect(copy.introEmphasis).toBe(
			"Would you mind taking a moment to tell us why you'd like to cancel?",
		);
		expect(copy.title).toBe("We're sorry to see you go");
		expect(copy.reasonHeading).toBe(
			'Please select a reason for cancelling',
		);
		expect(copy.feedbackPrompt).toBe(
			'Help us improve by sharing more detail (please do not share any personal data)',
		);
		expect(copy.skipToCancel).toBe('Skip to cancel');
		expect(copy.continueToCancel).toBe('Continue to cancel');
	});

	it('changes the pause sentence by product family', () => {
		expect(getAlternativesCopy(homeDelivery).pauseBody).toContain(
			'print deliveries on hold for up to 5 weeks',
		);
		expect(getAlternativesCopy(voucher).pauseBody).toContain(
			'voucher subscription on hold for up to 5 weeks',
		);
		expect(getAlternativesCopy(subscriptionCard).pauseBody).toContain(
			'subscription card on hold for up to 5 weeks',
		);
		expect(getAlternativesCopy(guardianWeekly).pauseBody).toContain(
			'Guardian Weekly deliveries on hold for up to 6 weeks',
		);
	});

	it('uses the UK phone number unless Guardian Weekly is in another region', () => {
		expect(getAlternativesCopy(homeDelivery).advisorIntro).toBe(
			'Review your subscription with one of our experts',
		);
		expect(getAlternativesCopy(homeDelivery).advisorIntroBold).toBe(true);
		expect(getAlternativesCopy(homeDelivery).callUsPhone).toBe(
			'+44 (0) 330 333 6765',
		);
		expect(getAlternativesCopy(homeDelivery).callUs).toContain(
			'+44 (0) 330 333 6765',
		);
		expect(
			getAlternativesCopy(product('Newspaper Delivery', 'Australia'))
				.callUs,
		).toContain('+44 (0) 330 333 6765');
		expect(
			getAlternativesCopy(
				product('Guardian Weekly - ROW', 'United States'),
			).callUs,
		).toContain('1-844-632-2010');
		expect(getAlternativesCopy(homeDelivery).emailHref).toBe(
			'https://manage.theguardian.com/help-centre/contact-us/',
		);
		expect(
			getAlternativesCopy(product('Guardian Weekly - ROW', 'Australia'))
				.chatCta,
		).toBe('Chat with us');
		expect(
			getAlternativesCopy(product('Guardian Weekly - ROW', 'Australia'))
				.chatHref,
		).toBe('https://manage.theguardian.com/help-centre/contact-us/');
	});

	it('uses the soft review sentences outside the cooling-off period', () => {
		expect(
			getConfirmCopy(guardianWeekly, 'soft').title(
				'test',
				'29 November 2021',
			),
		).toBe(
			'Thank you for supporting the Guardian since 29 November 2021. Is this really goodbye?',
		);
		expect(
			getConfirmCopy(homeDelivery, 'soft').subscriptionEndsOn(
				'1 June 2026',
			),
		).toBe('Your subscription ends on 1 June 2026.');
		expect(
			getConfirmCopy(homeDelivery, 'soft').detailParagraphs().join(' '),
		).toContain('newspaper deliveries');
		expect(
			getConfirmCopy(voucher, 'soft').detailParagraphs().join(' '),
		).toContain('discontinue use of remaining vouchers');
		expect(
			getConfirmCopy(subscriptionCard, 'soft')
				.detailParagraphs('1 June 2026')
				.join(' '),
		).toContain('From 1 June 2026, your card will no longer be active');
	});

	it('uses the immediate cooling-off sentences for a hard cancellation', () => {
		expect(getConfirmCopy(guardianWeekly, 'hard').title('test', '')).toBe(
			'Is this really goodbye?',
		);
		expect(
			getConfirmCopy(homeDelivery, 'hard').subscriptionEndsImmediately,
		).toBe('Your subscription will end immediately.');
		expect(
			getConfirmCopy(voucher, 'hard').detailParagraphs().join(' '),
		).toContain('cooling-off period');
		expect(getConfirmCopy(voucher, 'hard').confirmCta).toBe(
			'Confirm cancellation',
		);
	});

	it('uses the unused-credit sentences when a hard cancellation has credit', () => {
		expect(reviewVariantFor('hard', true)).toBe('hardWithCredit');
		expect(reviewVariantFor('hard', false)).toBe('hard');
		expect(reviewVariantFor('soft', true)).toBe('soft');
		expect(
			getConfirmCopy(homeDelivery, 'hardWithCredit')
				.detailParagraphs()
				.join(' '),
		).toContain('you will not be charged for this subscription');
		expect(
			getConfirmCopy(subscriptionCard, 'hardWithCredit').title(
				'test',
				'',
			),
		).toBe('Is this really goodbye, test?');
		expect(
			getConfirmCopy(subscriptionCard, 'hardWithCredit').confirmCta,
		).toBe('Continue to cancel');
	});

	it('omits the payment refund when an immediate print preview will not refund', () => {
		const home = getConfirmCopy(homeDelivery, 'hard', false)
			.detailParagraphs()
			.join(' ');
		expect(home).toContain('cooling-off period');
		expect(home).not.toContain('fully refunded');

		const voucherCopy = getConfirmCopy(voucher, 'hard', false)
			.detailParagraphs()
			.join(' ');
		expect(voucherCopy).toContain('cooling-off period');
		expect(voucherCopy).toContain(
			'discontinue use of any remaining vouchers',
		);
		expect(voucherCopy).not.toContain('fully refunded');

		const card = getConfirmCopy(subscriptionCard, 'hard', false)
			.detailParagraphs()
			.join(' ');
		expect(card).toContain(
			'From today, your card will no longer be active',
		);
		expect(card).not.toContain('fully refunded');

		const weekly = getConfirmCopy(guardianWeekly, 'hard', false)
			.detailParagraphs()
			.join(' ');
		expect(weekly).toContain('cooling-off period');
		expect(weekly).not.toContain('fully refunded');

		expect(
			getConfirmCopy(homeDelivery, 'soft', false)
				.detailParagraphs()
				.join(' '),
		).toContain('Any credit on your account will be refunded');
		expect(
			getConfirmCopy(homeDelivery, 'hardWithCredit', false)
				.detailParagraphs()
				.join(' '),
		).toContain('unused credits');
	});

	it('confirms a completed cancellation without naming the product', () => {
		expect(getSuccessCopy(homeDelivery, 'soft').heading).toBe(
			'Your subscription has been cancelled.',
		);
		expect(getSuccessCopy(guardianWeekly, 'soft').effectiveLeadIn).toBe(
			'Your cancellation will take effect on',
		);
		expect(getSuccessCopy(voucher, 'hard').effectiveImmediately).toBe(
			'Cancellation will take effect immediately.',
		);
		expect(getSuccessCopy(homeDelivery, 'soft').thankYou('test')).toBe(
			'Thank you, test.',
		);
		expect(pauseLinksToHolidayStop(homeDelivery)).toBe(false);
		expect(pauseLinksToHolidayStop(guardianWeekly)).toBe(false);
		expect(
			pauseLinksToHolidayStop(
				product('Guardian Weekly - ROW', 'United States'),
			),
		).toBe(true);
		expect(
			pauseLinksToHolidayStop(
				product('Guardian Weekly - ROW', 'Australia'),
			),
		).toBe(true);
		expect(
			pauseLinksToHolidayStop(product('Newspaper Delivery', 'Australia')),
		).toBe(false);
		expect(getProgressCopy(subscriptionCard)).toEqual(
			getProgressCopy(guardianWeekly),
		);
	});

	it('uses the Observer home delivery copy for newspaper delivery and vouchers', () => {
		const delivery = product('Newspaper Delivery - Observer');
		const voucherObserver = product('Newspaper Voucher - Observer');
		const deliveryCopy = getAlternativesCopy(delivery);

		expect(getAlternativesCopy(voucherObserver)).toEqual(deliveryCopy);
		expect(deliveryCopy.advisorTitle).toBe('Speak to us');
		expect(deliveryCopy.advisorBody).toBe(
			'Please email subscribers@observer.co.uk to hear about our latest offers and alternative subscription plans',
		);
		expect(deliveryCopy.callUs).toContain('9 am to 5 pm, Monday to Sunday');
		expect(deliveryCopy.pauseHeading).toBe('Need a break?');
		expect(deliveryCopy.pauseBody).toContain('five Sundays');
		expect(deliveryCopy.emailCta).toBe('');

		const soft = getConfirmCopy(delivery, 'soft');
		expect(soft.title('test', '29 November 2021')).toBe(
			'Are you sure you want to cancel your Observer subscription?',
		);
		expect(soft.confirmCancellationBody('1 June 2026')).toContain(
			'end on 1 June 2026',
		);
		expect(soft.detailParagraphs('7 June 2026').join(' ')).toContain(
			'last newspaper on 7 June 2026',
		);
		const deliveryWithPrice = {
			...delivery,
			subscription: {
				...delivery.subscription,
				nextPaymentPrice: 2099,
				currentPlans: [{ price: 2099, currency: '£' }],
			},
		} as ProductDetail;
		expect(
			getConfirmCopy(deliveryWithPrice, 'hard').detailParagraphs(
				'1 June 2026',
			)[0],
		).toBe(
			"You'll be getting a full refund of £20.99 to your original payment method within 14 days.",
		);
		expect(getConfirmCopy(voucherObserver, 'soft')).toEqual(soft);

		const success = getSuccessCopy(delivery, 'soft');
		expect(success.heading).toContain('The Observer');
		expect(success.thankYou('test')).toBe(
			'Thank you for reading The Observer and for your support.',
		);
		expect(success.continueReadingHref).toBe('https://observer.co.uk/');
		expect(
			getSuccessCopy(voucherObserver, 'hard').followOnParagraphs,
		).toEqual([
			'You should receive your full refund within 14 days to your original payment method depending on your bank.',
		]);
		const withoutRefund = getConfirmCopy(
			deliveryWithPrice,
			'hard',
			false,
		).detailParagraphs('1 June 2026');
		expect(withoutRefund.join(' ')).not.toContain('full refund');
		expect(withoutRefund.join(' ')).toContain(
			"You'll keep your newspaper and digital access",
		);
		expect(withoutRefund.join(' ')).toContain(
			'last newspaper on 1 June 2026',
		);
		const creditWithoutRefund = getConfirmCopy(
			deliveryWithPrice,
			'hardWithCredit',
			false,
		);
		expect(
			creditWithoutRefund.detailParagraphs('1 June 2026').join(' '),
		).not.toContain('full refund');
		expect(
			creditWithoutRefund.detailParagraphs('1 June 2026').join(' '),
		).toContain('last newspaper on 1 June 2026');
		expect(creditWithoutRefund.confirmCta).toBe('Continue to cancel');
		expect(
			getConfirmCopy(deliveryWithPrice, 'hardWithCredit')
				.detailParagraphs('1 June 2026')
				.join(' '),
		).toContain('full refund of £20.99');
		expect(
			getSuccessCopy(voucherObserver, 'hard', false).followOnParagraphs,
		).toBeUndefined();
		expect(
			getSuccessCopy(delivery, 'hard', false).effectiveImmediately,
		).toContain("won't be charged again");
	});

	it('uses the Observer subscription card copy', () => {
		const card = product('Newspaper Digital Voucher - Observer');
		expect(getAlternativesCopy(card).advisorBody).toBe(
			'Please email: subscribers@observer.co.uk to hear about our latest offers and alternative subscription plans',
		);
		expect(
			getConfirmCopy(card, 'soft').detailParagraphs().join(' '),
		).toContain('five working days');
		expect(
			getConfirmCopy(card, 'hard').detailParagraphs().join(' '),
		).not.toContain('last newspaper');
		const withoutRefund = getConfirmCopy(card, 'hard', false)
			.detailParagraphs()
			.join(' ');
		expect(withoutRefund).not.toContain('full refund');
		expect(withoutRefund).toContain(
			"You'll keep your newspaper and digital access",
		);
		const creditWithoutRefund = getConfirmCopy(
			card,
			'hardWithCredit',
			false,
		);
		expect(creditWithoutRefund.detailParagraphs().join(' ')).not.toContain(
			'full refund',
		);
		expect(creditWithoutRefund.detailParagraphs().join(' ')).toContain(
			"You'll keep your newspaper and digital access",
		);
		expect(creditWithoutRefund.confirmCta).toBe('Continue to cancel');
	});
});

describe('self-serve cancellation product config', () => {
	it('opens the self-serve cancellation journey for newspaper products', () => {
		const printProducts = [
			PRODUCT_TYPES.homedelivery,
			PRODUCT_TYPES.homedeliveryplusdigital,
			PRODUCT_TYPES.nationaldelivery,
			PRODUCT_TYPES.nationaldeliveryplusdigital,
			PRODUCT_TYPES.observer,
			PRODUCT_TYPES.voucher,
			PRODUCT_TYPES.voucherplusdigital,
			PRODUCT_TYPES.voucherobserver,
			PRODUCT_TYPES.digitalvoucher,
			PRODUCT_TYPES.digitalvoucherplusdigital,
			PRODUCT_TYPES.digitalvoucherobserver,
			PRODUCT_TYPES.guardianweekly,
		];

		for (const productType of printProducts) {
			expect(
				productType.cancellation?.usesSelfServeCancellationFlow,
			).toBe(true);
			expect(productType.cancellation?.reasons?.length).toBeGreaterThan(
				0,
			);
		}
	});

	it('keeps Salesforce case products on the right family', () => {
		expect(PRODUCT_TYPES.guardianweekly.cancellation?.sfCaseProduct).toBe(
			'Guardian Weekly',
		);
		expect(PRODUCT_TYPES.homedelivery.cancellation?.sfCaseProduct).toBe(
			'Newspaper - Home Delivery',
		);
		expect(PRODUCT_TYPES.nationaldelivery.cancellation?.sfCaseProduct).toBe(
			'Newspaper - Home Delivery',
		);
		expect(PRODUCT_TYPES.observer.cancellation?.sfCaseProduct).toBe(
			'Newspaper - Home Delivery',
		);
		expect(PRODUCT_TYPES.voucher.cancellation?.sfCaseProduct).toBe(
			'Voucher Subscriptions',
		);
		expect(PRODUCT_TYPES.voucherobserver.cancellation?.sfCaseProduct).toBe(
			'Voucher Subscriptions',
		);
		expect(PRODUCT_TYPES.digitalvoucher.cancellation?.sfCaseProduct).toBe(
			'Newspaper Subscription Card',
		);
		expect(
			PRODUCT_TYPES.digitalvoucherobserver.cancellation?.sfCaseProduct,
		).toBe('Newspaper Subscription Card');
	});

	it('leaves Digital + Print and deprecated paper on their current flows', () => {
		expect(
			PRODUCT_TYPES.tierthree.cancellation?.usesSelfServeCancellationFlow,
		).toBeUndefined();
		expect(PRODUCT_TYPES.newspaper.cancellation).toBeUndefined();
	});

	it('opens Digital Plus on the self-serve flow with digital confirm copy', () => {
		expect(
			PRODUCT_TYPES.digipack.cancellation?.usesSelfServeCancellationFlow,
		).toBe(true);
		const digitalPlus = product('Digital Pack');
		const confirmCopy = getConfirmCopy(digitalPlus, 'hard');
		const successCopy = getSuccessCopy(digitalPlus, 'hard');

		expect(confirmCopy.confirmCancellationBody()).toContain(
			'Digital plus subscription',
		);
		expect(confirmCopy.subscriptionEndsImmediately).toBe(
			'Your subscription will end immediately.',
		);
		expect(successCopy.heading).toBe(
			'Your subscription to Digital plus has been cancelled.',
		);
		expect(confirmCopy.detailParagraphs().join(' ')).toContain(
			'cooling-off period',
		);
		expect(successCopy.effectiveImmediately).toContain('fully refunded');
		expect(
			getConfirmCopy(digitalPlus, 'hard', false).detailParagraphs(),
		).toEqual([]);
		expect(
			getSuccessCopy(digitalPlus, 'hard', false).effectiveImmediately,
		).toBe('This cancellation will take effect immediately.');
		expect(getConfirmCopy(digitalPlus, 'soft').detailParagraphs()).toEqual(
			getConfirmCopy(
				product('Supporter Plus'),
				'soft',
			).detailParagraphs(),
		);
	});

	it('keeps a soft recurring contribution confirm for a future cancellation date', () => {
		const contribution = product('Contributor');
		const softCopy = getConfirmCopy(contribution, 'soft');
		const hardCopy = getConfirmCopy(contribution, 'hard');

		expect(softCopy).not.toBe(hardCopy);
		expect(softCopy.subscriptionEndsOn('1 June 2026')).toBe(
			'Your support will end on 1 June 2026.',
		);
		expect(softCopy.detailParagraphs()).toEqual([
			'Until then, you will not be charged again.',
		]);
		expect(hardCopy.subscriptionEndsImmediately).toBe(
			'This is immediate and you will not be charged again.',
		);
		expect(hardCopy.confirmCancellationBody()).toContain(
			'recurring contribution',
		);
		expect(hardCopy.detailParagraphs()).toEqual([]);
	});

	it('uses the end-of-billing-period copy for a soft all-access cancellation', () => {
		const allAccess = product('Supporter Plus');
		const confirmCopy = getConfirmCopy(allAccess, 'soft');
		const successCopy = getSuccessCopy(allAccess, 'soft');

		expect(confirmCopy).not.toBe(getConfirmCopy(allAccess, 'hard'));
		expect(confirmCopy.title(undefined, '2 December 2026')).toBe(
			'Thank you for supporting the Guardian since 2 December 2026. Is this really goodbye?',
		);
		expect(confirmCopy.confirmCancellationBody()).toBe(
			"By confirming the cancellation of your all-access digital subscription, you will no longer be supporting the Guardian's reader-funded journalism.",
		);
		expect(confirmCopy.subscriptionEndsOn('1 June 2026')).toBe(
			'Your subscription will end on 1 June 2026.',
		);
		expect(confirmCopy.detailParagraphs().join(' ')).toBe(
			'Until then, you will retain all your current subscription benefits.',
		);
		expect(successCopy.heading).toBe(
			'Your subscription to all-access digital has been cancelled',
		);
		expect(successCopy.effectiveOnDate?.('1 June 2026')).toBe(
			'This cancellation will take effect at the end of your current billing period, on 1 June 2026. Until then, you will retain all your current subscription benefits.',
		);
		expect(
			`${successCopy.confirmationEmailLeadIn} test@test.com${successCopy.confirmationEmailTail}`,
		).toBe(
			'You will receive a confirmation email to test@test.com in the next 24 hours.',
		);
		expect(successCopy.thankYou('test')).toBe('Thank you');
	});

	it('uses the immediate all-access confirm copy', () => {
		const allAccess = product('Supporter Plus');
		const confirmCopy = getConfirmCopy(allAccess, 'hard');
		const successCopy = getSuccessCopy(allAccess, 'hard');

		expect(confirmCopy.title(undefined, '2 December 2026')).toBe(
			'Thank you for supporting the Guardian since 2 December 2026. Is this really goodbye?',
		);
		expect(confirmCopy.subscriptionEndsImmediately).toBe(
			'Your subscription will end immediately.',
		);
		expect(confirmCopy.detailParagraphs().join(' ')).toBe(
			'As you are cancelling within a cooling-off period, your last payment will be fully refunded. Please allow up to five working days for it to reach you.',
		);
		expect(confirmCopy.confirmCancellationBody()).toContain(
			'all-access digital subscription',
		);
		expect(successCopy.heading).toBe(
			'Your subscription to all-access digital has been cancelled.',
		);
		expect(successCopy.effectiveImmediately).toBe(
			'This cancellation will take effect immediately. Your last payment will be fully refunded. Please allow up to five working days for it to reach you.',
		);
		expect(successCopy.thankYou('test')).toBe('Thank you');
	});

	it('uses the Ad-Lite confirm and confirmation copy', () => {
		const copy = getAdLiteCancellationCopy();

		expect(copy.confirmHeading).toBe(
			'Cancel your Guardian Ad-Lite subscription',
		);
		expect(copy.confirmBody).toBe(
			'If you confirm your cancellation, you will start to see personalised advertising on the Guardian from now on.',
		);
		expect(copy.confirmCta).toBe('Confirm cancellation');
		expect(copy.keepSubscription).toBe('Keep my subscription');
		expect(copy.successHeading).toBe(
			'Your subscription has been cancelled',
		);
		expect(copy.softEffective('1 June 2026')).toBe(
			'This cancellation will take effect at the end of your current billing period, on 1 June 2026. Until then, you will retain your current subscription benefits.',
		);
		expect(copy.hardEffectiveWithRefund).toBe(
			'This cancellation will take effect immediately. Your last payment will be fully refunded. Please allow up to five working days for it to reach you.',
		);
		expect(copy.hardEffective).toBe(
			'This cancellation will take effect immediately.',
		);
		expect(
			`${copy.confirmationEmailLeadIn} test@test.com${copy.confirmationEmailTail}`,
		).toBe(
			'You will receive a confirmation email to test@test.com in the next 24 hours.',
		);
		expect(copy.fallbackEmail).toBe('your registered email address');
		expect(copy.fallbackCancellationDate).toBe(
			'the end of your current billing period',
		);
		expect(copy.returnToAccount).toBe('Return to your account');
		expect(
			PRODUCT_TYPES.guardianadlite.cancellation?.reasons,
		).toBeUndefined();
	});

	it('drops the all-access refund sentence when the preview will not refund', () => {
		const allAccess = product('Supporter Plus');
		const confirmCopy = getConfirmCopy(allAccess, 'hard', false);
		const successCopy = getSuccessCopy(allAccess, 'hard', false);

		expect(confirmCopy.subscriptionEndsImmediately).toBe(
			'Your subscription will end immediately.',
		);
		expect(confirmCopy.detailParagraphs()).toEqual([]);
		expect(successCopy.effectiveImmediately).toBe(
			'This cancellation will take effect immediately.',
		);
		expect(successCopy.heading).toBe(
			'Your subscription to all-access digital has been cancelled.',
		);
	});
});
