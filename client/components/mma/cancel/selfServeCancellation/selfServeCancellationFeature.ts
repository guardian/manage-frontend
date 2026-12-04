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
// timing: whether the loader calls the cancellation-date endpoint.
// These match for all-access digital, Digital Plus, and recurring
// contributions today, and stay separate so a later product can take one
// without the other.
type JourneyRollout = 'flag' | 'liveOutsideUk';
type MembersDataRollout = 'ignore' | 'untilFlag' | 'ignoreOutsideUk';
type TimingRollout = 'immediate' | 'effectiveDate';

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

const digitalRollout: SelfServeCancellationRollout = {
	journey: 'flag',
	membersDataAllowed: 'untilFlag',
	timing: 'immediate',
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
	if (
		isAllAccessDigitalProduct(productType) ||
		isDigitalPlusProduct(productType) ||
		isRecurringContributionProduct(productType)
	) {
		return digitalRollout;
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
