import { getNextPaymentDetails } from '@/client/components/mma/shared/NextPaymentDetails';
import {
	getMainPlan,
	isPaidSubscriptionPlan,
	type ProductDetail,
	type ProductTier,
} from '@/shared/productResponse';
import type { SelfServeCancellationMode } from './selfServeCancellationTiming';

export type SelfServeCancellationCopyFamily =
	| 'guardianWeekly'
	| 'homeDelivery'
	| 'voucher'
	| 'subscriptionCard'
	| 'observerDelivery'
	| 'observerSubscriptionCard';

type SelfServeCancellationCopyClass =
	| SelfServeCancellationCopyFamily
	| 'allAccessDigital'
	| 'digitalPlus'
	| 'recurringContribution';

export type SelfServeCancellationContactRegion =
	| 'uk'
	| 'usCanada'
	| 'asiaPacific';

export type SelfServeCancellationReviewVariant =
	| SelfServeCancellationMode
	| 'hardWithCredit';

const homeDeliveryProductKeys: readonly ProductTier[] = [
	'Newspaper Delivery',
	'Newspaper Delivery + Digital',
	'Newspaper - National Delivery',
	'Newspaper - National Delivery + Digital',
];

const voucherProductKeys: readonly ProductTier[] = [
	'Newspaper Voucher',
	'Newspaper Voucher + Digital',
];

const subscriptionCardProductKeys: readonly ProductTier[] = [
	'Newspaper Digital Voucher',
	'Newspaper Digital Voucher + Digital',
];

const observerDeliveryProductKeys: readonly ProductTier[] = [
	'Newspaper Delivery - Observer',
	'Newspaper Voucher - Observer',
];

const observerSubscriptionCardProductKeys: readonly ProductTier[] = [
	'Newspaper Digital Voucher - Observer',
];

const guardianWeeklyProductKeys: readonly ProductTier[] = [
	'Guardian Weekly - Domestic',
	'Guardian Weekly - ROW',
	'Guardian Weekly Zone A',
	'Guardian Weekly Zone B',
	'Guardian Weekly Zone C',
];

const usAndCanadaCountries = new Set(['united states', 'canada', 'usa', 'us']);

const asiaPacificCountries = new Set([
	'australia',
	'new zealand',
	'bangladesh',
	'bhutan',
	'brunei',
	'brunei darussalam',
	'cambodia',
	'china',
	'east timor',
	'hong kong',
	'india',
	'indonesia',
	'japan',
	'laos',
	"lao people's democratic republic",
	'macau',
	'macao',
	'malaysia',
	'maldives',
	'mongolia',
	'myanmar',
	'nepal',
	'north korea',
	"korea, democratic people's republic of",
	'pakistan',
	'philippines',
	'singapore',
	'south korea',
	'korea, republic of',
	'sri lanka',
	'taiwan',
	'thailand',
	'timor-leste',
	'vietnam',
	'viet nam',
]);

const helpCentreContactHref =
	'https://manage.theguardian.com/help-centre/contact-us/';

export interface SelfServeCancellationReasonPickerCopy {
	pageTitle: string;
	previous: string;
	title: string;
	introBeforeEmphasis: string;
	introEmphasis: string;
	reasonHeading: string;
	feedbackPrompt: string;
	skipToCancel: string;
	continueToCancel: string;
}

export interface SelfServeCancellationAlternativesCopy {
	previous: string;
	pauseTitle: string;
	pauseHeading: string;
	pauseBody: string;
	pauseCta: string;
	advisorTitle: string;
	advisorIntro: string;
	advisorIntroBold?: boolean;
	advisorBody: string;
	emailCta?: string;
	emailHref: string;
	callUs?: string;
	callUsPhone?: string;
	chatHours?: string;
	chatCta?: string;
	chatHref?: string;
	continueToCancel: string;
	showPauseGraphic: boolean;
}

export interface SelfServeCancellationConfirmCopy {
	previous: string;
	title: (
		supporterName: string | undefined,
		supportSinceDate: string,
	) => string;
	supportParagraph: string;
	confirmCancellationBody: (subscriptionEndDate?: string) => string;
	subscriptionEndsOn: (subscriptionEndDate: string) => string;
	subscriptionEndsImmediately: string;
	detailParagraphs: (
		subscriptionEndDate?: string,
		refundAmount?: string,
	) => string[];
	confirmCta: string;
	endDatePosition: 'before' | 'after';
}

export interface SelfServeCancellationSuccessCopy {
	heading: string;
	effectiveLeadIn: string;
	effectiveImmediately: string;
	followOnParagraphs?: string[];
	confirmationEmailLeadIn: string;
	confirmationEmailTail: string;
	effectiveOnDate?: (cancellationDate: string) => string;
	thankYou: (supporterName: string) => string;
	thankYouBody: string;
	thankYouBodyLink?: {
		label: string;
		href: string;
	};
	continueReading: string;
	continueReadingHref: string;
	fallbackSupporterName: string;
	fallbackCancellationDate: string;
	fallbackEmail: string;
}

export interface SelfServeCancellationProgressCopy {
	checkingStatus: (friendlyName: string) => string;
	checkingDetails: string;
	requestingCancellation: string;
	performingCancellation: string;
	finalisingCancellation: string;
	escalationBody: string;
	returnToAccount: string;
}

const goodbyeTitle = 'Is this really goodbye?';

const goodbyeTitleWithName = (supporterName?: string) =>
	supporterName ? `Is this really goodbye, ${supporterName}?` : goodbyeTitle;

const softGoodbyeTitle = (
	_supporterName: string | undefined,
	supportSinceDate: string,
) =>
	`Thank you for supporting the Guardian since ${supportSinceDate}. ${goodbyeTitle}`;

const softSupportParagraph =
	"Your continued support has ensured that our independent journalism remains open to all. We couldn't do what we do without you. We hope you'll consider staying with us.";

const hardSupportParagraph =
	"Your continued support will ensure that our independent journalism remains open to all. We couldn't do what we do without you. We hope you'll consider staying with us.";

const subscriptionEndsOn = (subscriptionEndDate: string) =>
	`Your subscription ends on ${subscriptionEndDate}.`;

const subscriptionEndsImmediately = 'Your subscription will end immediately.';

const accountCreditRefund =
	'Any credit on your account will be refunded. Please allow up to five working days for it to reach you.';

const coolingOffRefund =
	'Your last payment and any remaining credit will be fully refunded. Please allow up to five working days for your refund to reach you.';

const coolingOffIntro =
	'As you are cancelling within a cooling-off period, your subscription will end immediately.';

const unusedCreditIntro =
	'As you are cancelling within 14 days of a purchase, renewal, or the end of a discount period, you will not be charged for this subscription.';

const unusedCreditRefund =
	'If your first payment has already been processed, we will issue a refund for any unused credits. Please allow up to five working days for it to reach you.';

const retainBenefits =
	'Until then, you will retain all your current subscription benefits.';

const reasonPickerCopy: SelfServeCancellationReasonPickerCopy = {
	pageTitle: 'Manage subscription',
	previous: 'Previous',
	title: "We're sorry to see you go",
	introBeforeEmphasis:
		'As a reader-funded organisation, we rely on the generous support from those who are in a position to pay for news.',
	introEmphasis:
		"Would you mind taking a moment to tell us why you'd like to cancel?",
	reasonHeading: 'Please select a reason for cancelling',
	feedbackPrompt:
		'Help us improve by sharing more detail (please do not share any personal data)',
	skipToCancel: 'Skip to cancel',
	continueToCancel: 'Continue to cancel',
};

const sharedAlternatives = {
	previous: 'Previous',
	pauseTitle: 'Pause your subscription',
	pauseHeading: 'Do you need a break?',
	pauseCta: 'Pause subscription',
	advisorTitle: 'Speak with an advisor before you leave',
	advisorIntro: 'Review your subscription with one of our experts',
	advisorIntroBold: true,
	advisorBody:
		'Get in touch with our customer services team to explore pricing options, or to find a plan that better fits your needs.',
	emailHref: helpCentreContactHref,
	continueToCancel: 'Continue to cancel',
};

type SelfServeCancellationContact =
	| {
			kind: 'phone';
			callUs: string;
			callUsPhone: string;
	  }
	| {
			kind: 'chat';
			chatHours: string;
			chatCta: string;
			chatHref: string;
	  };

const contactFields = (
	contact: SelfServeCancellationContact,
): Pick<
	SelfServeCancellationAlternativesCopy,
	'callUs' | 'callUsPhone' | 'chatHours' | 'chatCta' | 'chatHref'
> =>
	contact.kind === 'phone'
		? {
				callUs: contact.callUs,
				callUsPhone: contact.callUsPhone,
		  }
		: {
				chatHours: contact.chatHours,
				chatCta: contact.chatCta,
				chatHref: contact.chatHref,
		  };

const contactByRegion: Record<
	SelfServeCancellationContactRegion,
	SelfServeCancellationContact
> = {
	uk: {
		kind: 'phone',
		callUs: 'Call us at +44 (0) 330 333 6765, 9am to 5pm, Monday to Sunday',
		callUsPhone: '+44 (0) 330 333 6765',
	},
	usCanada: {
		kind: 'phone',
		callUs: 'Call us at 1-844-632-2010, 9am to 5pm Monday to Friday, 9am to 1pm Saturday and Sunday',
		callUsPhone: '1-844-632-2010',
	},
	asiaPacific: {
		kind: 'chat',
		chatHours: 'Chat with us, 9am to 5pm, Monday to Friday',
		chatCta: 'Chat with us',
		chatHref: helpCentreContactHref,
	},
};

const pauseBodyByFamily: Record<SelfServeCancellationCopyFamily, string> = {
	homeDelivery:
		'Put your print deliveries on hold for up to 5 weeks and we will apply a credit for the suspended issues to your next bill date. If you have digital benefits you will still receive and be charged for those during this time.',
	voucher:
		'Put your voucher subscription on hold for up to 5 weeks and we will apply a credit for the suspended issues to your next bill date. If you have digital benefits you will still receive and be charged for those during this time.',
	subscriptionCard:
		'Put your subscription card on hold for up to 5 weeks and we will apply a credit for the suspended issues to your next bill date. If you have digital benefits you will still receive and be charged for those during this time.',
	guardianWeekly:
		'Put your Guardian Weekly deliveries on hold for up to 6 weeks and we will apply credit for the suspended issues to your next bill date. You will still receive and be charged for your digital benefits during this time.',
	observerDelivery:
		"You can pause your newspaper delivery on hold for up to five Sundays. We'll credit the issues you miss to your next bill. Any digital access continues as normal during the pause.",
	observerSubscriptionCard:
		"You can pause your newspaper delivery on hold for up to five Sundays. We'll credit the issues you miss to your next bill. Any digital access continues as normal during the pause.",
};

const observerContactIntro =
	'Our customer care team are ready to help and discuss other subscription options that might work for you.';

const observerPhoneParagraph =
	'Your print products are cancellable via the Guardian Customer Support team. Please get in touch via +44 (0) 330 333 6765, 9 am to 5 pm, Monday to Sunday, to hear about our latest offers and alternative subscription plans.';

const observerEmailParagraph = (withColon: boolean) =>
	`Please email${
		withColon ? ':' : ''
	} subscribers@observer.co.uk to hear about our latest offers and alternative subscription plans`;

const observerConfirmTitle = () =>
	'Are you sure you want to cancel your Observer subscription?';

const observerSupportParagraph =
	'Your subscription supports our original, independent newsroom.';

const observerKeepAccess =
	"You'll keep your newspaper and digital access and all subscription benefits until the end date.";

const observerLastNewspaper = (subscriptionEndDate?: string) =>
	`You will receive your last newspaper on ${
		subscriptionEndDate ?? 'your cancellation date'
	}.`;

const observerCoolingOffRefund = (amount?: string) =>
	amount
		? `You'll be getting a full refund of ${amount} to your original payment method within 14 days.`
		: "You'll be getting a full refund to your original payment method within 14 days.";

const formatNextPaymentPrice = (productDetail?: ProductDetail) => {
	const subscription = productDetail?.subscription;
	if (!subscription) {
		return undefined;
	}
	const subscriptionWithPlans = {
		...subscription,
		currentPlans: subscription.currentPlans ?? [],
		futurePlans: subscription.futurePlans ?? [],
	};
	const mainPlan =
		subscriptionWithPlans.currentPlans.length ||
		subscriptionWithPlans.futurePlans.length
			? getMainPlan(subscriptionWithPlans)
			: subscription.plan;
	if (!mainPlan) {
		return undefined;
	}
	return getNextPaymentDetails(mainPlan, subscriptionWithPlans, null, false)
		?.paymentValueShort;
};

const observerProcessedPaymentRefund =
	'If the payment for your next billing period has already been processed, we will issue a full refund. Please allow up to five working days for it to reach you.';

const renewalCancellation = (subscriptionNoun: string) =>
	`By confirming the cancellation of the renewal of your ${subscriptionNoun}, you will no longer be supporting the Guardian's reader-funded journalism.`;

const immediateCancellation = (subscriptionNoun: string) =>
	`By confirming the cancellation of your ${subscriptionNoun}, you will no longer be supporting the Guardian's reader-funded journalism.`;

const cardInactiveFrom = (subscriptionEndDate?: string) =>
	`From ${
		subscriptionEndDate ?? 'your cancellation date'
	}, your card will no longer be active. Please discontinue use after this date to avoid any issues with retailers.`;

const cardInactiveToday =
	'From today, your card will no longer be active. Please discontinue use immediately to avoid any issues with retailers.';

const discontinueVouchersAfterDate =
	'Please discontinue use of remaining vouchers after this date, and dispose of them responsibly.';

const discontinueVouchersNow =
	'Please discontinue use of any remaining vouchers, and dispose of them responsibly.';

const discontinueVouchersUnusedCredit =
	'Please discontinue use of any remaining vouchers and dispose of them responsibly.';

const confirmCopy = (
	subscriptionNoun: string,
	softDetails: (subscriptionEndDate?: string) => string[],
	hardDetails: string[],
	hardWithCreditDetails: string[],
): Record<
	SelfServeCancellationReviewVariant,
	SelfServeCancellationConfirmCopy
> => ({
	soft: {
		previous: 'Previous',
		title: softGoodbyeTitle,
		endDatePosition: 'after',
		supportParagraph: softSupportParagraph,
		confirmCancellationBody: () => renewalCancellation(subscriptionNoun),
		subscriptionEndsOn,
		subscriptionEndsImmediately:
			'Your subscription ends at the end of your current billing period.',
		detailParagraphs: softDetails,
		confirmCta: 'Confirm cancellation',
	},
	hard: {
		previous: 'Previous',
		title: () => goodbyeTitle,
		endDatePosition: 'after',
		supportParagraph: hardSupportParagraph,
		confirmCancellationBody: () => immediateCancellation(subscriptionNoun),
		subscriptionEndsOn: () => subscriptionEndsImmediately,
		subscriptionEndsImmediately,
		detailParagraphs: () => hardDetails,
		confirmCta: 'Confirm cancellation',
	},
	hardWithCredit: {
		previous: 'Previous',
		title: (supporterName) => goodbyeTitleWithName(supporterName),
		endDatePosition: 'after',
		supportParagraph: hardSupportParagraph,
		confirmCancellationBody: () => immediateCancellation(subscriptionNoun),
		subscriptionEndsOn: () => subscriptionEndsImmediately,
		subscriptionEndsImmediately,
		detailParagraphs: () => hardWithCreditDetails,
		confirmCta: 'Continue to cancel',
	},
});

const confirmCopyByFamily: Record<
	SelfServeCancellationCopyFamily,
	Record<SelfServeCancellationReviewVariant, SelfServeCancellationConfirmCopy>
> = {
	homeDelivery: confirmCopy(
		'print subscription',
		() => [
			'Until then, you will retain all your current subscription benefits, and will continue to receive newspaper deliveries.',
			accountCreditRefund,
		],
		[coolingOffIntro, coolingOffRefund],
		[unusedCreditIntro, unusedCreditRefund],
	),
	voucher: confirmCopy(
		'voucher subscription',
		() => [
			retainBenefits,
			accountCreditRefund,
			discontinueVouchersAfterDate,
		],
		[coolingOffIntro, coolingOffRefund, discontinueVouchersNow],
		[
			unusedCreditIntro,
			unusedCreditRefund,
			discontinueVouchersUnusedCredit,
		],
	),
	subscriptionCard: confirmCopy(
		'subscription card',
		(subscriptionEndDate) => [
			retainBenefits,
			accountCreditRefund,
			cardInactiveFrom(subscriptionEndDate),
		],
		[coolingOffIntro, coolingOffRefund, cardInactiveToday],
		[unusedCreditIntro, unusedCreditRefund, cardInactiveToday],
	),
	guardianWeekly: confirmCopy(
		'Guardian Weekly subscription',
		() => [
			'Until then, you will retain all your current subscription benefits, and will continue to receive Guardian Weekly deliveries.',
			accountCreditRefund,
		],
		[coolingOffIntro, coolingOffRefund],
		[unusedCreditIntro, unusedCreditRefund],
	),
	observerDelivery: {
		soft: {
			previous: 'Previous',
			title: observerConfirmTitle,
			endDatePosition: 'before',
			supportParagraph: observerSupportParagraph,
			confirmCancellationBody: (subscriptionEndDate) =>
				`If you confirm, your subscription will end on ${
					subscriptionEndDate ?? 'the end date'
				}, and you won't be charged again.`,
			subscriptionEndsOn,
			subscriptionEndsImmediately,
			detailParagraphs: (subscriptionEndDate) => [
				observerKeepAccess,
				observerLastNewspaper(subscriptionEndDate),
			],
			confirmCta: 'Confirm cancellation',
		},
		hard: {
			previous: 'Previous',
			title: observerConfirmTitle,
			endDatePosition: 'before',
			supportParagraph: observerSupportParagraph,
			confirmCancellationBody: (subscriptionEndDate) =>
				`You are within your cooling-off period; If you confirm, your subscription will end on ${
					subscriptionEndDate ?? 'the end date'
				}, and you won't be charged again.`,
			subscriptionEndsOn: () => subscriptionEndsImmediately,
			subscriptionEndsImmediately,
			detailParagraphs: (subscriptionEndDate, refundAmount) => [
				observerCoolingOffRefund(refundAmount),
				observerKeepAccess,
				observerLastNewspaper(subscriptionEndDate),
			],
			confirmCta: 'Confirm cancellation',
		},
		hardWithCredit: {
			previous: 'Previous',
			title: observerConfirmTitle,
			endDatePosition: 'before',
			supportParagraph: observerSupportParagraph,
			confirmCancellationBody: (subscriptionEndDate) =>
				`You are within your cooling-off period; If you confirm, your subscription will end on ${
					subscriptionEndDate ?? 'the end date'
				}, and you won't be charged again.`,
			subscriptionEndsOn: () => subscriptionEndsImmediately,
			subscriptionEndsImmediately,
			detailParagraphs: (subscriptionEndDate, refundAmount) => [
				observerCoolingOffRefund(refundAmount),
				observerKeepAccess,
				observerLastNewspaper(subscriptionEndDate),
			],
			confirmCta: 'Continue to cancel',
		},
	},
	observerSubscriptionCard: {
		soft: {
			previous: 'Previous',
			title: observerConfirmTitle,
			endDatePosition: 'before',
			supportParagraph: observerSupportParagraph,
			confirmCancellationBody: (subscriptionEndDate) =>
				`If you confirm, your subscription will end on ${
					subscriptionEndDate ?? 'the end date'
				}, and you won't be charged again.`,
			subscriptionEndsOn,
			subscriptionEndsImmediately,
			detailParagraphs: () => [
				observerKeepAccess,
				observerProcessedPaymentRefund,
			],
			confirmCta: 'Confirm cancellation',
		},
		hard: {
			previous: 'Previous',
			title: observerConfirmTitle,
			endDatePosition: 'before',
			supportParagraph: observerSupportParagraph,
			confirmCancellationBody: (subscriptionEndDate) =>
				`You are within your cooling-off period; If you confirm, your subscription will end on ${
					subscriptionEndDate ?? 'the end date'
				}, and you won't be charged again.`,
			subscriptionEndsOn: () => subscriptionEndsImmediately,
			subscriptionEndsImmediately,
			detailParagraphs: (_subscriptionEndDate, refundAmount) => [
				observerCoolingOffRefund(refundAmount),
				observerKeepAccess,
			],
			confirmCta: 'Confirm cancellation',
		},
		hardWithCredit: {
			previous: 'Previous',
			title: observerConfirmTitle,
			endDatePosition: 'before',
			supportParagraph: observerSupportParagraph,
			confirmCancellationBody: (subscriptionEndDate) =>
				`You are within your cooling-off period; If you confirm, your subscription will end on ${
					subscriptionEndDate ?? 'the end date'
				}, and you won't be charged again.`,
			subscriptionEndsOn: () => subscriptionEndsImmediately,
			subscriptionEndsImmediately,
			detailParagraphs: (_subscriptionEndDate, refundAmount) => [
				observerCoolingOffRefund(refundAmount),
				observerKeepAccess,
			],
			confirmCta: 'Continue to cancel',
		},
	},
};

const successCopy: SelfServeCancellationSuccessCopy = {
	heading: 'Your subscription has been cancelled.',
	effectiveLeadIn: 'Your cancellation will take effect on',
	effectiveImmediately: 'Cancellation will take effect immediately.',
	confirmationEmailLeadIn: 'A confirmation email will be sent to',
	confirmationEmailTail: ' in the next 24 hours.',
	thankYou: (supporterName) => `Thank you, ${supporterName}.`,
	thankYouBody:
		'Your support has played a vital role in keeping independent journalism open to all.',
	continueReading: 'Continue reading the Guardian',
	continueReadingHref: 'https://theguardian.com',
	fallbackSupporterName: 'supporter',
	fallbackCancellationDate: 'the end of your current billing period',
	fallbackEmail: 'your registered email address',
};

const observerSuccessHeading =
	"We're sorry to see you go. Your subscription to The Observer has now been cancelled.";

const observerSuccessCopy = (
	mode?: SelfServeCancellationMode,
): SelfServeCancellationSuccessCopy => ({
	heading: observerSuccessHeading,
	effectiveLeadIn: 'Your subscription ends on',
	effectiveImmediately:
		"Your subscription will end immediately. You won't be charged again.",
	followOnParagraphs:
		mode === 'hard'
			? [
					'You should receive your full refund within 14 days to your original payment method depending on your bank.',
			  ]
			: ["You won't be charged again."],
	confirmationEmailLeadIn: "We've sent you a confirmation email to",
	confirmationEmailTail: '. Please keep it as your record of cancellation.',
	thankYou: () => 'Thank you for reading The Observer and for your support.',
	thankYouBody: 'You can resubscribe at any time at observer.co.uk/subscribe',
	thankYouBodyLink: {
		label: 'observer.co.uk/subscribe',
		href: 'https://observer.co.uk/subscribe',
	},
	continueReading: 'Keep reading The Observer',
	continueReadingHref: 'https://observer.co.uk/',
	fallbackSupporterName: 'supporter',
	fallbackCancellationDate: 'the end of your current billing period',
	fallbackEmail: 'your registered email address',
});

const progressCopy: SelfServeCancellationProgressCopy = {
	checkingStatus: (friendlyName) =>
		`Checking the status of your ${friendlyName}...`,
	checkingDetails: 'Checking details',
	requestingCancellation: 'Requesting your cancellation...',
	performingCancellation: 'Performing your cancellation...',
	finalisingCancellation: 'Finalising your cancellation...',
	escalationBody:
		'Your cancellation request has been successfully submitted. Our customer service team will try their best to contact you as soon as possible to confirm the cancellation and refund any credit you are owed.',
	returnToAccount: 'Return to your account',
};

const includesProductKey = (
	keys: readonly ProductTier[],
	productKey: ProductTier,
) => keys.includes(productKey);

export const getSelfServeCancellationCopyFamily = (
	productDetail: ProductDetail,
): SelfServeCancellationCopyFamily => {
	const productKey = productDetail.mmaProductKey;
	if (includesProductKey(observerDeliveryProductKeys, productKey)) {
		return 'observerDelivery';
	}
	if (includesProductKey(observerSubscriptionCardProductKeys, productKey)) {
		return 'observerSubscriptionCard';
	}
	if (includesProductKey(homeDeliveryProductKeys, productKey)) {
		return 'homeDelivery';
	}
	if (includesProductKey(voucherProductKeys, productKey)) {
		return 'voucher';
	}
	if (includesProductKey(subscriptionCardProductKeys, productKey)) {
		return 'subscriptionCard';
	}
	if (includesProductKey(guardianWeeklyProductKeys, productKey)) {
		return 'guardianWeekly';
	}
	// Unknown print keys stay on Guardian Weekly. All-access digital and
	// recurring contributions are classified in copyClassFor, not here.
	return 'guardianWeekly';
};

const contactCountry = (productDetail?: ProductDetail | null) =>
	productDetail?.subscription.deliveryAddress?.country ||
	productDetail?.billingCountry;

export const contactRegionFor = (
	productDetail?: ProductDetail | null,
): SelfServeCancellationContactRegion => {
	const country = contactCountry(productDetail)?.trim().toLowerCase() ?? '';
	if (usAndCanadaCountries.has(country)) {
		return 'usCanada';
	}
	if (asiaPacificCountries.has(country)) {
		return 'asiaPacific';
	}
	return 'uk';
};

export const pauseLinksToHolidayStop = (
	productDetail?: ProductDetail | null,
): boolean => {
	if (
		!productDetail ||
		getSelfServeCancellationCopyFamily(productDetail) !== 'guardianWeekly'
	) {
		return false;
	}
	const region = contactRegionFor(productDetail);
	return region === 'usCanada' || region === 'asiaPacific';
};

export const reviewVariantFor = (
	mode: SelfServeCancellationMode,
	hasOutstandingCredit: boolean,
): SelfServeCancellationReviewVariant => {
	if (mode === 'hard' && hasOutstandingCredit) {
		return 'hardWithCredit';
	}
	return mode;
};

export const getReasonPickerCopy = (
	_productDetail?: ProductDetail | null,
): SelfServeCancellationReasonPickerCopy => reasonPickerCopy;

const observerPhoneContact: SelfServeCancellationContact = {
	kind: 'phone',
	callUs: observerPhoneParagraph,
	callUsPhone: '+44 (0) 330 333 6765',
};

const observerAlternativesOverlay = {
	advisorTitle: 'Speak to us',
	advisorIntro: observerContactIntro,
	advisorIntroBold: false as const,
	emailCta: '',
	pauseHeading: 'Need a break?',
	...contactFields(observerPhoneContact),
};

const alternativesOverlayByFamily: Record<
	SelfServeCancellationCopyFamily,
	Partial<SelfServeCancellationAlternativesCopy>
> = {
	homeDelivery: {},
	voucher: {},
	subscriptionCard: {},
	guardianWeekly: {},
	observerDelivery: {
		...observerAlternativesOverlay,
		advisorBody: observerEmailParagraph(false),
	},
	observerSubscriptionCard: {
		...observerAlternativesOverlay,
		advisorBody: observerEmailParagraph(true),
	},
};

const isObserverCopyFamily = (
	family: SelfServeCancellationCopyClass,
): boolean =>
	family === 'observerDelivery' || family === 'observerSubscriptionCard';

export const getAlternativesCopy = (
	productDetail?: ProductDetail | null,
): SelfServeCancellationAlternativesCopy => {
	const family = productDetail
		? getSelfServeCancellationCopyFamily(productDetail)
		: 'guardianWeekly';
	const overlay = alternativesOverlayByFamily[family];
	if (isObserverCopyFamily(family)) {
		return {
			...sharedAlternatives,
			...overlay,
			pauseBody: pauseBodyByFamily[family],
			showPauseGraphic: false,
		};
	}
	const region =
		family === 'guardianWeekly' ? contactRegionFor(productDetail) : 'uk';

	return {
		...sharedAlternatives,
		...contactFields(contactByRegion[region]),
		...overlay,
		pauseBody: pauseBodyByFamily[family],
		showPauseGraphic: true,
	};
};

const allAccessProductName = 'all-access digital';
const digitalPlusProductName = 'Digital plus';

const digitalSoftConfirmCopy = (
	productName: string,
): SelfServeCancellationConfirmCopy => ({
	previous: 'Previous',
	title: softGoodbyeTitle,
	endDatePosition: 'after',
	supportParagraph:
		"Your continued support has ensured our independent journalism remains open to all. We couldn't do what we do without you. We hope you'll consider staying with us.",
	confirmCancellationBody: () =>
		immediateCancellation(`${productName} subscription`),
	subscriptionEndsOn: (subscriptionEndDate) =>
		`Your subscription will end on ${subscriptionEndDate}.`,
	subscriptionEndsImmediately: 'Your subscription will end immediately.',
	detailParagraphs: () => [retainBenefits],
	confirmCta: 'Confirm cancellation',
});

const digitalConfirmCopy = (
	productName: string,
): Record<
	SelfServeCancellationReviewVariant,
	SelfServeCancellationConfirmCopy
> => {
	const hard: SelfServeCancellationConfirmCopy = {
		...digitalSoftConfirmCopy(productName),
		detailParagraphs: () => [
			'As you are cancelling within a cooling-off period, your last payment will be fully refunded. Please allow up to five working days for it to reach you.',
		],
	};
	return {
		soft: digitalSoftConfirmCopy(productName),
		hard,
		hardWithCredit: hard,
	};
};

const digitalSoftSuccessCopy = (
	productName: string,
): SelfServeCancellationSuccessCopy => ({
	heading: `Your subscription to ${productName} has been cancelled`,
	effectiveLeadIn:
		'This cancellation will take effect at the end of your current billing period, on',
	effectiveImmediately: 'Cancellation will take effect immediately.',
	effectiveOnDate: (cancellationDate) =>
		`This cancellation will take effect at the end of your current billing period, on ${cancellationDate}. Until then, you will retain all your current subscription benefits.`,
	confirmationEmailLeadIn: 'You will receive a confirmation email to',
	confirmationEmailTail: ' in the next 24 hours.',
	thankYou: () => 'Thank you',
	thankYouBody:
		'Your support has played a vital role in keeping our journalism open to all.',
	continueReading: 'Continue reading the Guardian',
	continueReadingHref: 'https://theguardian.com',
	fallbackSupporterName: 'supporter',
	fallbackCancellationDate: 'the end of your current billing period',
	fallbackEmail: 'your registered email address',
});

const digitalSuccessCopy =
	(productName: string) =>
	(
		_productDetail: ProductDetail | null | undefined,
		mode?: SelfServeCancellationMode,
	): SelfServeCancellationSuccessCopy => {
		if (mode === 'soft') {
			return digitalSoftSuccessCopy(productName);
		}
		return {
			...digitalSoftSuccessCopy(productName),
			heading: `Your subscription to ${productName} has been cancelled.`,
			effectiveImmediately:
				'This cancellation will take effect immediately. Your last payment will be fully refunded. Please allow up to five working days for it to reach you.',
		};
	};

const contributionConfirmCopy: SelfServeCancellationConfirmCopy = {
	previous: 'Previous',
	title: () => goodbyeTitle,
	endDatePosition: 'after',
	supportParagraph: hardSupportParagraph,
	confirmCancellationBody: () =>
		immediateCancellation('recurring contribution'),
	subscriptionEndsOn: (subscriptionEndDate) =>
		`Your support will end on ${subscriptionEndDate}.`,
	subscriptionEndsImmediately:
		'This is immediate and you will not be charged again.',
	detailParagraphs: () => ['Until then, you will not be charged again.'],
	confirmCta: 'Confirm cancellation',
};

const contributionHardConfirmCopy: SelfServeCancellationConfirmCopy = {
	...contributionConfirmCopy,
	detailParagraphs: () => [],
};

export const isAllAccessDigitalCopy = (
	productDetail?: ProductDetail | null,
): boolean => productDetail?.mmaProductKey === 'Supporter Plus';

export const isDigitalPlusCopy = (
	productDetail?: ProductDetail | null,
): boolean => productDetail?.mmaProductKey === 'Digital Pack';

export const isRecurringContributionCopy = (
	productDetail?: ProductDetail | null,
): boolean => productDetail?.mmaProductKey === 'Contributor';

const copyClassFor = (
	productDetail?: ProductDetail | null,
): SelfServeCancellationCopyClass => {
	if (isAllAccessDigitalCopy(productDetail)) {
		return 'allAccessDigital';
	}
	if (isDigitalPlusCopy(productDetail)) {
		return 'digitalPlus';
	}
	if (isRecurringContributionCopy(productDetail)) {
		return 'recurringContribution';
	}
	if (!productDetail) {
		return 'guardianWeekly';
	}
	return getSelfServeCancellationCopyFamily(productDetail);
};

const confirmCopyByClass: Record<
	SelfServeCancellationCopyClass,
	Record<SelfServeCancellationReviewVariant, SelfServeCancellationConfirmCopy>
> = {
	...confirmCopyByFamily,
	allAccessDigital: digitalConfirmCopy(allAccessProductName),
	digitalPlus: digitalConfirmCopy(digitalPlusProductName),
	recurringContribution: {
		soft: contributionConfirmCopy,
		hard: contributionHardConfirmCopy,
		hardWithCredit: contributionHardConfirmCopy,
	},
};

const immediateDigitalWithoutRefund = (
	copy: SelfServeCancellationConfirmCopy,
): SelfServeCancellationConfirmCopy => ({
	...copy,
	detailParagraphs: () => [],
});

const dropsDigitalRefundCopy = (
	copyClass: SelfServeCancellationCopyClass,
): boolean => copyClass === 'allAccessDigital' || copyClass === 'digitalPlus';

const dropsPrintPaymentRefund = (
	copyClass: SelfServeCancellationCopyClass,
): boolean =>
	copyClass === 'homeDelivery' ||
	copyClass === 'voucher' ||
	copyClass === 'subscriptionCard' ||
	copyClass === 'guardianWeekly';

const withoutCoolingOffRefund = (
	copy: SelfServeCancellationConfirmCopy,
): SelfServeCancellationConfirmCopy => ({
	...copy,
	detailParagraphs: (subscriptionEndDate, refundAmount) =>
		copy
			.detailParagraphs(subscriptionEndDate, refundAmount)
			.filter((paragraph) => paragraph !== coolingOffRefund),
});

const withoutObserverCoolingOffRefund = (
	copy: SelfServeCancellationConfirmCopy,
): SelfServeCancellationConfirmCopy => ({
	...copy,
	detailParagraphs: (subscriptionEndDate, refundAmount) =>
		copy
			.detailParagraphs(subscriptionEndDate, refundAmount)
			.filter(
				(paragraph) =>
					paragraph !== observerCoolingOffRefund(refundAmount),
			),
});

const confirmCopyForPreview = (
	copyClass: SelfServeCancellationCopyClass,
	variant: SelfServeCancellationReviewVariant,
	willRefund: boolean,
): SelfServeCancellationConfirmCopy => {
	const copy = confirmCopyByClass[copyClass][variant];
	if (willRefund || variant === 'soft') {
		return copy;
	}
	if (dropsDigitalRefundCopy(copyClass)) {
		return immediateDigitalWithoutRefund(copy);
	}
	if (dropsPrintPaymentRefund(copyClass) && variant === 'hard') {
		return withoutCoolingOffRefund(copy);
	}
	if (
		isObserverCopyFamily(copyClass) &&
		(variant === 'hard' || variant === 'hardWithCredit')
	) {
		return withoutObserverCoolingOffRefund(copy);
	}
	return copy;
};

export const getConfirmCopy = (
	productDetail: ProductDetail | undefined,
	variant: SelfServeCancellationReviewVariant,
	willRefund = true,
): SelfServeCancellationConfirmCopy => {
	const copyClass = copyClassFor(productDetail);
	const copy = confirmCopyForPreview(copyClass, variant, willRefund);
	const refundAmount = formatNextPaymentPrice(productDetail);
	if (
		!refundAmount ||
		!isObserverCopyFamily(copyClass) ||
		variant === 'soft'
	) {
		return copy;
	}
	return {
		...copy,
		detailParagraphs: (subscriptionEndDate) =>
			copy.detailParagraphs(subscriptionEndDate, refundAmount),
	};
};

const contributionSuccessHeading = (productDetail: ProductDetail): string => {
	const mainPlan = getMainPlan(productDetail.subscription);
	const period = isPaidSubscriptionPlan(mainPlan)
		? `${mainPlan.billingPeriod}ly `
		: '';
	return `Your ${period}support has been cancelled.`;
};

const defaultSuccessCopy = (): SelfServeCancellationSuccessCopy => successCopy;

const successCopyFor: Record<
	SelfServeCancellationCopyClass,
	(
		productDetail: ProductDetail | null | undefined,
		mode?: SelfServeCancellationMode,
	) => SelfServeCancellationSuccessCopy
> = {
	homeDelivery: defaultSuccessCopy,
	voucher: defaultSuccessCopy,
	subscriptionCard: defaultSuccessCopy,
	guardianWeekly: defaultSuccessCopy,
	allAccessDigital: digitalSuccessCopy(allAccessProductName),
	digitalPlus: digitalSuccessCopy(digitalPlusProductName),
	recurringContribution: (productDetail) =>
		productDetail
			? {
					...successCopy,
					heading: contributionSuccessHeading(productDetail),
			  }
			: successCopy,
	observerDelivery: (_productDetail, mode) => observerSuccessCopy(mode),
	observerSubscriptionCard: (_productDetail, mode) =>
		observerSuccessCopy(mode),
};

const immediateDigitalSuccess =
	'This cancellation will take effect immediately.';

export const getSuccessCopy = (
	productDetail?: ProductDetail | null,
	mode?: SelfServeCancellationMode,
	willRefund = true,
): SelfServeCancellationSuccessCopy => {
	const copyClass = copyClassFor(productDetail);
	const copy = successCopyFor[copyClass](productDetail, mode);
	if (dropsDigitalRefundCopy(copyClass) && mode !== 'soft' && !willRefund) {
		return {
			...copy,
			effectiveImmediately: immediateDigitalSuccess,
		};
	}
	if (isObserverCopyFamily(copyClass) && mode === 'hard' && !willRefund) {
		return {
			...copy,
			followOnParagraphs: undefined,
		};
	}
	return copy;
};

export const getProgressCopy = (
	_productDetail?: ProductDetail | null,
): SelfServeCancellationProgressCopy => progressCopy;

export interface AdLiteCancellationCopy {
	confirmHeading: string;
	confirmBody: string;
	confirmCta: string;
	keepSubscription: string;
	successHeading: string;
	softEffective: (cancellationDate: string) => string;
	hardEffectiveWithRefund: string;
	hardEffective: string;
	confirmationEmailLeadIn: string;
	confirmationEmailTail: string;
	fallbackEmail: string;
	fallbackCancellationDate: string;
	returnToAccount: string;
}

export const getAdLiteCancellationCopy = (): AdLiteCancellationCopy => ({
	confirmHeading: 'Cancel your Guardian Ad-Lite subscription',
	confirmBody:
		'If you confirm your cancellation, you will start to see personalised advertising on the Guardian from now on.',
	confirmCta: 'Confirm cancellation',
	keepSubscription: 'Keep my subscription',
	successHeading: 'Your subscription has been cancelled',
	softEffective: (cancellationDate) =>
		`This cancellation will take effect at the end of your current billing period, on ${cancellationDate}. Until then, you will retain your current subscription benefits.`,
	hardEffectiveWithRefund:
		'This cancellation will take effect immediately. Your last payment will be fully refunded. Please allow up to five working days for it to reach you.',
	hardEffective: 'This cancellation will take effect immediately.',
	confirmationEmailLeadIn: 'You will receive a confirmation email to',
	confirmationEmailTail: ' in the next 24 hours.',
	fallbackEmail: 'your registered email address',
	fallbackCancellationDate: 'the end of your current billing period',
	returnToAccount: 'Return to your account',
});
