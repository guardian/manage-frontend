import { featureSwitches } from '@/shared/featureSwitches';
import type { ProductDetail } from '@/shared/productResponse';
import type { ProductType } from '@/shared/productTypes';

// Home delivery, national delivery, and subscription card had no cancel link
// before this journey. Voucher already had one, so its entry stays open and
// the feature param only chooses the journey.
const gatedSelfServeCancellationUrlParts: ReadonlySet<ProductType['urlPart']> =
	new Set(['homedelivery', 'nationaldelivery', 'subscriptioncard']);

const unitedKingdomCountries = new Set(['united kingdom', 'uk']);

// journey: which screen set to render before the feature param is on.
// membersDataAllowed: when selfServiceCancellation.isAllowed stops blocking.
// timing: cancellation-date, the shared cancellation preview, or immediate.
// Journey and members-data handling match for all-access digital, Digital
// Plus, and recurring contributions. Contributions and all-access digital
// use the preview. Digital Plus stays immediate until that preview exists
// for it, and switching it is a change to its rollout field.
type JourneyRollout = 'flag' | 'liveOutsideUk';
type MembersDataRollout = 'ignore' | 'untilFlag' | 'ignoreOutsideUk';
type TimingRollout = 'immediate' | 'effectiveDate' | 'cancellationPreview';

interface SelfServeCancellationRollout {
	journey: JourneyRollout;
	membersDataAllowed: MembersDataRollout;
	timing: TimingRollout;
}

export const isAllAccessDigitalProduct = (productType: ProductType): boolean =>
	productType.productType === 'supporterplus';

export const isDigitalPlusProduct = (productType: ProductType): boolean =>
	productType.productType === 'digipack';

export const isRecurringContributionProduct = (
	productType: ProductType,
): boolean => productType.productType === 'contributions';

const allAccessDigitalRollout: SelfServeCancellationRollout = {
	journey: 'flag',
	membersDataAllowed: 'untilFlag',
	timing: 'cancellationPreview',
};

const digitalPlusRollout: SelfServeCancellationRollout = {
	journey: 'flag',
	membersDataAllowed: 'untilFlag',
	timing: 'immediate',
};

const contributionRollout: SelfServeCancellationRollout = {
	journey: 'flag',
	membersDataAllowed: 'untilFlag',
	timing: 'cancellationPreview',
};

const printRollout: SelfServeCancellationRollout = {
	journey: 'flag',
	membersDataAllowed: 'ignore',
	timing: 'effectiveDate',
};

const guardianWeeklyRollout: SelfServeCancellationRollout = {
	journey: 'liveOutsideUk',
	membersDataAllowed: 'ignoreOutsideUk',
	timing: 'effectiveDate',
};

const hasSelfServeCancellationFlow = (productType: ProductType): boolean =>
	!!productType.cancellation?.usesSelfServeCancellationFlow;

// All-access digital, Digital Plus, and recurring contributions are
// recognised from the product type alone. Callers ask about their timing
// before the cancellation config is present, so that classification cannot
// wait for the flow flag.
const rolloutFor = (
	productType: ProductType,
): SelfServeCancellationRollout | null => {
	if (isRecurringContributionProduct(productType)) {
		return contributionRollout;
	}
	if (isAllAccessDigitalProduct(productType)) {
		return allAccessDigitalRollout;
	}
	if (isDigitalPlusProduct(productType)) {
		return digitalPlusRollout;
	}
	if (!hasSelfServeCancellationFlow(productType)) {
		return null;
	}
	if (productType.urlPart === 'guardianweekly') {
		return guardianWeeklyRollout;
	}
	return printRollout;
};

export const isGatedSelfServeCancellationProduct = (
	productType: ProductType,
): boolean => gatedSelfServeCancellationUrlParts.has(productType.urlPart);

export const selfServeCancellationKeepsMembersDataFlag = (
	productType: ProductType,
): boolean => rolloutFor(productType)?.membersDataAllowed === 'untilFlag';

export const usesImmediateSelfServeCancellation = (
	productType: ProductType,
): boolean => rolloutFor(productType)?.timing === 'immediate';

export const usesCancellationPreview = (productType: ProductType): boolean =>
	rolloutFor(productType)?.timing === 'cancellationPreview';

export const isUnitedKingdomReader = (
	productDetail?: ProductDetail | null,
): boolean => {
	const country = (
		productDetail?.subscription.deliveryAddress?.country ||
		productDetail?.billingCountry ||
		''
	)
		.trim()
		.toLowerCase();
	return unitedKingdomCountries.has(country);
};

const isLiveOutsideUk = (productDetail?: ProductDetail | null): boolean =>
	!!productDetail && !isUnitedKingdomReader(productDetail);

export const isSelfServeCancellationJourneyEnabled = (
	productType: ProductType,
	productDetail?: ProductDetail | null,
): boolean => {
	if (!hasSelfServeCancellationFlow(productType)) {
		return false;
	}
	const rollout = rolloutFor(productType);
	if (!rollout) {
		return false;
	}
	if (featureSwitches.selfServeCancellation) {
		return true;
	}
	return (
		rollout.journey === 'liveOutsideUk' && isLiveOutsideUk(productDetail)
	);
};

export const cancelsWithoutSelfServeFlag = (
	productType: ProductType,
	productDetail?: ProductDetail | null,
): boolean => {
	if (!hasSelfServeCancellationFlow(productType)) {
		return false;
	}
	const rollout = rolloutFor(productType);
	if (!rollout) {
		return false;
	}
	if (rollout.membersDataAllowed === 'untilFlag') {
		return featureSwitches.selfServeCancellation;
	}
	if (rollout.membersDataAllowed === 'ignoreOutsideUk') {
		return (
			featureSwitches.selfServeCancellation ||
			isLiveOutsideUk(productDetail)
		);
	}
	return true;
};

export const isCancellationEntryOpen = (productType: ProductType): boolean => {
	if (!isGatedSelfServeCancellationProduct(productType)) {
		return true;
	}
	return featureSwitches.selfServeCancellation;
};
