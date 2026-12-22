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
// timing: cancellation-date, or the shared cancellation preview.
// All-access digital, Digital Plus, Guardian Ad-Lite, and recurring
// contributions are live: the self-serve journey, members-data ignored, and
// the cancellation preview. Print stays behind the feature flag and Guardian
// Weekly stays live outside the UK. Both use the cancellation preview too.
type JourneyRollout = 'flag' | 'live' | 'liveOutsideUk';
type MembersDataRollout = 'ignore' | 'ignoreOutsideUk';
type TimingRollout = 'effectiveDate' | 'cancellationPreview';

interface SelfServeCancellationRollout {
	journey: JourneyRollout;
	membersDataAllowed: MembersDataRollout;
	timing: TimingRollout;
}

export const isAllAccessDigitalProduct = (productType: ProductType): boolean =>
	productType.productType === 'supporterplus';

export const isDigitalPlusProduct = (productType: ProductType): boolean =>
	productType.productType === 'digipack';

export const isGuardianAdLiteProduct = (productType: ProductType): boolean =>
	productType.productType === 'guardianadlite';

export const isRecurringContributionProduct = (
	productType: ProductType,
): boolean => productType.productType === 'contributions';

const cancellationApiRollout: SelfServeCancellationRollout = {
	journey: 'live',
	membersDataAllowed: 'ignore',
	timing: 'cancellationPreview',
};

const printRollout: SelfServeCancellationRollout = {
	journey: 'flag',
	membersDataAllowed: 'ignore',
	timing: 'cancellationPreview',
};

const guardianWeeklyRollout: SelfServeCancellationRollout = {
	journey: 'liveOutsideUk',
	membersDataAllowed: 'ignoreOutsideUk',
	timing: 'cancellationPreview',
};

const hasSelfServeCancellationFlow = (productType: ProductType): boolean =>
	!!productType.cancellation?.usesSelfServeCancellationFlow;

const usesCancellationApi = (productType: ProductType): boolean =>
	isRecurringContributionProduct(productType) ||
	isAllAccessDigitalProduct(productType) ||
	isDigitalPlusProduct(productType) ||
	isGuardianAdLiteProduct(productType);

// All-access digital, Digital Plus, Guardian Ad-Lite, and recurring
// contributions are recognised from the product type alone. Callers ask about
// their timing before the cancellation config is present, so that
// classification cannot wait for the flow flag.
const rolloutFor = (
	productType: ProductType,
): SelfServeCancellationRollout | null => {
	if (usesCancellationApi(productType)) {
		return cancellationApiRollout;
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
	if (featureSwitches.selfServeCancellation || rollout.journey === 'live') {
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
